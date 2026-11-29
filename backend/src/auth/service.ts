import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { db } from "../prisma/db";
import { STARTING_BALANCE } from "../config/trading";
import { requireEnv } from "../config/env";

const GOOGLE_CLIENT_ID = requireEnv("GOOGLE_CLIENT_ID");
const JWT_SECRET = requireEnv("JWT_SECRET");

const client = new OAuth2Client(GOOGLE_CLIENT_ID);

export async function findOrCreateUser(google: {
    googleSub: string;
    email: string;
    name?: string | undefined;
}) {
    const existing = await db.user.findUnique({
        where: { googleSub: google.googleSub },
    });

    if (existing) {
        return db.user.update({
            where: { id: existing.id },
            data: { email: google.email },
        });
    }
    return db.user.create({
        data: {
            googleSub: google.googleSub,
            email: google.email,
            displayName: google.name ?? null,
            account: {
                create: {
                    cashBalance: STARTING_BALANCE.toString(),
                    startingBalance: STARTING_BALANCE.toString(),
                },
            },
        },
    });
}

export async function verifyGoogleToken(idToken: string) {
    const parts = idToken.split(".");
    const encodedClaims = parts[1];
    if (parts.length !== 3 || !encodedClaims) throw new Error("Malformed Google ID token");

    const claims = JSON.parse(Buffer.from(encodedClaims, "base64url").toString("utf8")) as {
        aud?: unknown;
        iss?: unknown;
        iat?: unknown;
        exp?: unknown;
    };
    const tokenAudience = typeof claims.aud === "string" ? claims.aud : null;
    console.log("[Google Auth] Token diagnostics:", {
        tokenAudience,
        expectedAudience: GOOGLE_CLIENT_ID,
        audienceMatches: tokenAudience === GOOGLE_CLIENT_ID,
        issuer: typeof claims.iss === "string" ? claims.iss : null,
        issuedAt: typeof claims.iat === "number" ? claims.iat : null,
        expiresAt: typeof claims.exp === "number" ? claims.exp : null,
    });

    const ticket = await client.verifyIdToken({
        idToken,
        audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) throw new Error("Invalid Google Token");
    return {
        googleSub: payload.sub,
        email: payload.email,
        name: payload.name,
    };
}

export function issueAccessToken(userId: string) {
    return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "15m" });
}