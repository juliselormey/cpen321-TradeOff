"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticatedHandler = exports.requireAuth = exports.AuthenticationError = void 0;
exports.authenticateBearer = authenticateBearer;
exports.authenticatedUserId = authenticatedUserId;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../prisma/db");
const env_1 = require("../config/env");
class AuthenticationError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
exports.AuthenticationError = AuthenticationError;
/** Shared authentication for HTTP requests and WebSocket upgrades. */
async function authenticateBearer(header) {
    if (!header?.startsWith("Bearer "))
        throw new AuthenticationError(401, "Unauthorized");
    let decoded;
    let userId;
    try {
        const payload = jsonwebtoken_1.default.verify(header.slice(7), (0, env_1.requireEnv)("JWT_SECRET"), { algorithms: ["HS256"] });
        if (typeof payload === "string" || typeof payload.sub !== "string")
            throw new Error("Bad payload");
        decoded = payload;
        userId = payload.sub;
    }
    catch {
        throw new AuthenticationError(401, "Invalid or expired token");
    }
    const user = await db_1.db.user.findUnique({ where: { id: userId } });
    if (!user)
        throw new AuthenticationError(401, "User not found");
    if (user.isBanned)
        throw new AuthenticationError(403, "Account is banned");
    return { userId: user.id, ...(decoded.exp === undefined ? {} : { expiresAt: decoded.exp * 1000 }) };
}
async function authenticate(req, res, next) {
    try {
        req.userId = (await authenticateBearer(req.headers.authorization)).userId;
    }
    catch (error) {
        if (!(error instanceof AuthenticationError))
            throw error;
        res.status(error.status).json({ error: error.message });
        return;
    }
    next();
}
const requireAuth = (req, res, next) => {
    authenticate(req, res, next).catch((error) => { next(error ?? new Error("Authentication rejected without an error value")); });
};
exports.requireAuth = requireAuth;
/** Require the identity already established by authentication middleware. */
function authenticatedUserId(req) {
    if (!req.userId)
        throw new Error("Authenticated request has no user ID");
    return req.userId;
}
/** Authenticate once, then give route handlers a required user ID. */
const authenticatedHandler = (handler) => (req, res, next) => {
    authenticate(req, res, () => {
        const userId = req.userId;
        if (!userId) {
            next(new Error("Authenticated request has no user ID"));
            return;
        }
        handler(Object.assign(req, { userId }), res).catch((error) => { next(error ?? new Error("Authenticated handler rejected without an error value")); });
    }).catch((error) => { next(error ?? new Error("Authentication rejected without an error value")); });
};
exports.authenticatedHandler = authenticatedHandler;
