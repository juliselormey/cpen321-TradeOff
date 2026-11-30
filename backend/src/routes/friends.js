"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.friendsRouter = void 0;
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const db_1 = require("../prisma/db");
const asyncHandler_1 = require("../util/asyncHandler");
const dbErrors_1 = require("../util/dbErrors");
const notifier_1 = require("../firebase/notifier");
const valuation_1 = require("../market/valuation");
const friendEvents_1 = require("../realtime/friendEvents");
exports.friendsRouter = (0, express_1.Router)();
exports.friendsRouter.use(auth_1.requireAuth);
const publicProfile = { id: true, username: true, displayName: true, avatarUrl: true };
const profiles = { sender: { select: publicProfile }, recipient: { select: publicProfile } };
const orderedByNewest = [{ createdAt: "desc" }, { id: "asc" }];
const involving = (userId) => ({ OR: [{ senderId: userId }, { recipientId: userId }] });
/** Same valuation rule as GET /api/portfolio; null when a held price is unavailable. */
function tryValuePortfolio(...args) {
    try {
        return (0, valuation_1.valuePortfolio)(...args);
    }
    catch {
        return null; // entry shows "Unavailable" when a held price is missing
    }
}
exports.friendsRouter.get("/leaderboard", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = (0, auth_1.authenticatedUserId)(req);
    // Query relationships in the same statement as profiles, so only currently
    // accepted friends (in either direction) and the caller are returned.
    const users = await db_1.db.user.findMany({
        where: { isBanned: false, OR: [
                { id: userId },
                { sentFriendships: { some: { recipientId: userId, status: "ACCEPTED" } } },
                { receivedFriendships: { some: { senderId: userId, status: "ACCEPTED" } } },
            ] },
        select: { ...publicProfile, account: { select: { cashBalance: true, startingBalance: true } },
            positions: { select: { ticker: true, quantity: true } },
            orders: { where: { status: "PENDING", side: "BUY", type: "LIMIT" },
                select: { quantity: true, limitPrice: true } },
        },
        orderBy: { id: "asc" },
    });
    // One market-cache lookup per distinct symbol.
    const prices = await (0, valuation_1.loadPrices)(users.flatMap(user => user.positions.filter(p => p.quantity.greaterThan(0)).map(p => p.ticker)));
    const entries = users.map(user => {
        const valuation = user.account
            ? tryValuePortfolio({ account: user.account, positions: user.positions, pendingBuyOrders: user.orders }, prices)
            : null;
        return {
            user: { id: user.id, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl },
            isYou: user.id === userId,
            cashBalance: user.account?.cashBalance.toString() ?? null,
            totalPortfolioValue: valuation?.totalValue.toString() ?? null,
            returnPercent: valuation?.returnPercent?.toNumber() ?? null,
        };
    });
    entries.sort((a, b) => {
        const va = a.totalPortfolioValue != null ? Number(a.totalPortfolioValue) : null;
        const vb = b.totalPortfolioValue != null ? Number(b.totalPortfolioValue) : null;
        if (va !== null && vb !== null) {
            if (vb !== va)
                return vb - va;
        }
        else if (va !== null) {
            return -1;
        }
        else if (vb !== null) {
            return 1;
        }
        if (a.isYou)
            return -1;
        if (b.isYou)
            return 1;
        return a.user.id.localeCompare(b.user.id);
    });
    res.setHeader("Cache-Control", "no-store");
    res.json({ entries });
}));
exports.friendsRouter.get("/", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = (0, auth_1.authenticatedUserId)(req);
    const rows = await db_1.db.friendship.findMany({
        where: { status: "ACCEPTED", ...involving(userId) },
        include: profiles,
        orderBy: orderedByNewest,
    });
    res.json({ friends: rows.map(row => ({
            friendshipId: row.id,
            user: row.senderId === userId ? row.recipient : row.sender,
        })) });
}));
exports.friendsRouter.get("/requests", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = (0, auth_1.authenticatedUserId)(req);
    const rows = await db_1.db.friendship.findMany({
        where: { status: "PENDING", ...involving(userId) },
        include: profiles,
        orderBy: orderedByNewest,
    });
    res.json({ incoming: rows.filter(row => row.recipientId === userId),
        outgoing: rows.filter(row => row.senderId === userId) });
}));
exports.friendsRouter.post("/requests", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = (0, auth_1.authenticatedUserId)(req);
    const target = req.body?.username;
    const username = typeof target === "string" ? target.trim().toLowerCase() : "";
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        res.status(400).json({ error: "Username must be 3–24 letters, numbers or underscores" });
        return;
    }
    const recipient = await db_1.db.user.findUnique({ where: { username },
        select: { id: true, isBanned: true } });
    if (!recipient || recipient.isBanned) {
        res.status(404).json({ error: "Username not found" });
        return;
    }
    if (recipient.id === userId) {
        res.status(400).json({ error: "You cannot add yourself" });
        return;
    }
    try {
        const friendship = await db_1.db.friendship.create({ data: {
                senderId: userId, recipientId: recipient.id,
                pairKey: [userId.toLowerCase(), recipient.id.toLowerCase()].sort().join(":"),
            }, include: profiles });
        (0, friendEvents_1.publishFriendsChanged)([userId, recipient.id]);
        res.status(201).json({ request: friendship });
        (0, notifier_1.notifyUser)(recipient.id, "New friend request", `${friendship.sender.displayName} sent you a friend request.`).catch((error) => { console.error("Friend request notification failed", error); });
    }
    catch (error) {
        // The database constraint also protects simultaneous reciprocal requests.
        if ((0, dbErrors_1.hasErrorCode)(error, "P2002")) {
            res.status(409).json({ error: "Already friends or a request is pending" });
            return;
        }
        throw error;
    }
}));
/**
 * Shared flow for accept / decline / unfriend. `write` is a conditional write scoped to the
 * caller, so outsiders, senders and stale requests change nothing and get a 404.
 * Returns the friendship id on success, or null after responding 404.
 */
async function changeFriendship(req, res, notFound, write) {
    const userId = (0, auth_1.authenticatedUserId)(req);
    const id = String(req.params.id);
    const participants = await db_1.db.friendship.findFirst({
        where: { id, ...involving(userId) }, select: { senderId: true, recipientId: true },
    });
    const { count } = await write(id, userId);
    if (!count) {
        res.status(404).json({ error: notFound });
        return null;
    }
    if (participants)
        (0, friendEvents_1.publishFriendsChanged)([participants.senderId, participants.recipientId]);
    res.status(204).send();
    return id;
}
async function notifyAccepted(id) {
    try {
        if (!db_1.db?.friendship?.findUnique)
            return;
        const friendship = await db_1.db.friendship.findUnique({ where: { id }, include: profiles });
        if (friendship) {
            await (0, notifier_1.notifyUser)(friendship.senderId, "Friend request accepted", `${friendship.recipient.displayName} accepted your friend request.`);
        }
    }
    catch (error) {
        console.error("Friend request notification failed", error);
    }
}
exports.friendsRouter.post("/requests/:id/accept", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const id = await changeFriendship(req, res, "Incoming request not found", (friendshipId, userId) => db_1.db.friendship.updateMany({
        where: { id: friendshipId, recipientId: userId, status: "PENDING" },
        data: { status: "ACCEPTED" },
    }));
    if (id)
        notifyAccepted(id).catch((error) => { console.error("Friend acceptance notification failed", error); });
}));
exports.friendsRouter.delete("/requests/:id", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await changeFriendship(req, res, "Request not found", (id, userId) => db_1.db.friendship.deleteMany({ where: { id, status: "PENDING", ...involving(userId) } }));
}));
exports.friendsRouter.delete("/:id", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await changeFriendship(req, res, "Friendship not found", (id, userId) => db_1.db.friendship.deleteMany({ where: { id, status: "ACCEPTED", ...involving(userId) } }));
}));
