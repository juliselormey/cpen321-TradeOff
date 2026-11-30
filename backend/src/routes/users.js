"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRouter = void 0;
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const db_1 = require("../prisma/db");
const asyncHandler_1 = require("../util/asyncHandler");
const dbErrors_1 = require("../util/dbErrors");
exports.usersRouter = (0, express_1.Router)();
exports.usersRouter.use(auth_1.requireAuth);
const editableProfile = { id: true, email: true, displayName: true, username: true };
// TODO: the app should read the profile with GET /me; remove this POST once nothing else calls it.
exports.usersRouter.post("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = (0, auth_1.authenticatedUserId)(req);
    const [user, account] = await Promise.all([
        db_1.db.user.findUnique({ where: { id: userId } }),
        db_1.db.account.findUnique({ where: { userId } }),
    ]);
    res.json({ user, account });
}));
exports.usersRouter.get("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await db_1.db.user.findUnique({ where: { id: (0, auth_1.authenticatedUserId)(req) }, select: editableProfile });
    res.json({ user });
}));
exports.usersRouter.patch("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        res.status(400).json({ error: "Invalid profile" });
        return;
    }
    const input = body;
    const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
    const username = typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
    if (!displayName || displayName.length > 60 || !/^[a-z0-9_]{3,24}$/.test(username) ||
        Object.keys(input).some(key => !["displayName", "username"].includes(key))) {
        res.status(400).json({ error: "Invalid name or username" });
        return;
    }
    try {
        const user = await db_1.db.user.update({ where: { id: (0, auth_1.authenticatedUserId)(req) },
            data: { displayName, username }, select: editableProfile });
        res.json({ user });
    }
    catch (error) {
        if ((0, dbErrors_1.hasErrorCode)(error, "P2002")) {
            res.status(409).json({ error: "Username is already taken" });
            return;
        }
        throw error;
    }
}));
// UC-05 Delete Account. Account, positions, orders, trades, tokens and friendships are removed by the schema's cascades.
exports.usersRouter.delete("/me", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await db_1.db.user.delete({ where: { id: (0, auth_1.authenticatedUserId)(req) } });
    res.status(204).send();
}));
