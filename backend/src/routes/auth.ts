import { Router } from "express";
import { verifyGoogleToken, issueAccessToken, findOrCreateUser } from "../auth/service";
import { asyncHandler } from "../util/asyncHandler";

export const authRouter = Router();

authRouter.post("/google", asyncHandler(async (req, res) => {
    const idToken: unknown = req.body?.idToken;
    if (typeof idToken !== "string" || idToken.length === 0) {
        res.status(400).json({ error: "idToken required" });
        return;
    }

    let google: Awaited<ReturnType<typeof verifyGoogleToken>>;
    try {
        google = await verifyGoogleToken(idToken);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("[Google Auth] Verification failed:", {
            name: error instanceof Error ? error.name : "Unknown",
            message: message
                .replaceAll(idToken, "[redacted]")
                .replace(/\b[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted token]"),
        });
        res.status(401).json({ error: "Invalid Google Token" });
        return;
    }

    const user = await findOrCreateUser(google);
    if (user.isBanned) {
        res.status(403).json({ error: "Account is banned" });
        return;
    }

    res.json({ accessToken: issueAccessToken(user.id) });
}));