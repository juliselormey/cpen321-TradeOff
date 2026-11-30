"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.findOrCreateUser = findOrCreateUser;
exports.verifyGoogleToken = verifyGoogleToken;
exports.issueAccessToken = issueAccessToken;
const google_auth_library_1 = require("google-auth-library");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../prisma/db");
const trading_1 = require("../config/trading");
const env_1 = require("../config/env");
const GOOGLE_CLIENT_ID = (0, env_1.requireEnv)("GOOGLE_CLIENT_ID");
const JWT_SECRET = (0, env_1.requireEnv)("JWT_SECRET");
const client = new google_auth_library_1.OAuth2Client(GOOGLE_CLIENT_ID);
async function findOrCreateUser(google) {
    const existing = await db_1.db.user.findUnique({
        where: { googleSub: google.googleSub },
    });
    if (existing) {
        return db_1.db.user.update({
            where: { id: existing.id },
            data: { email: google.email },
        });
    }
    return db_1.db.user.create({
        data: {
            googleSub: google.googleSub,
            email: google.email,
            displayName: google.name ?? null,
            account: {
                create: {
                    cashBalance: trading_1.STARTING_BALANCE.toString(),
                    startingBalance: trading_1.STARTING_BALANCE.toString(),
                },
            },
        },
    });
}
async function verifyGoogleToken(idToken) {
    const ticket = await client.verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email)
        throw new Error("Invalid Google Token");
    return { googleSub: payload.sub, email: payload.email, name: payload.name };
}
function issueAccessToken(userId) {
    return jsonwebtoken_1.default.sign({ sub: userId }, JWT_SECRET, { expiresIn: "15m" });
}
