"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const service_1 = require("../auth/service");
const asyncHandler_1 = require("../util/asyncHandler");
exports.authRouter = (0, express_1.Router)();
exports.authRouter.post("/google", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const idToken = req.body?.idToken;
    if (typeof idToken !== "string" || idToken.length === 0) {
        res.status(400).json({ error: "idToken required" });
        return;
    }
    let google;
    try {
        google = await (0, service_1.verifyGoogleToken)(idToken);
    }
    catch {
        res.status(401).json({ error: "Invalid Google Token" });
        return;
    }
    const user = await (0, service_1.findOrCreateUser)(google);
    if (user.isBanned) {
        res.status(403).json({ error: "Account is banned" });
        return;
    }
    res.json({ accessToken: (0, service_1.issueAccessToken)(user.id) });
}));
