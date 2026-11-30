"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notifRouter = void 0;
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const db_1 = require("../prisma/db");
exports.notifRouter = (0, express_1.Router)();
function isValidInstallationId(value) {
    return typeof value === "string" && /^[cdef][A-Za-z0-9_-]{21}$/.test(value);
}
// Both /device routes (PUT, DELETE) need a valid installation ID.
exports.notifRouter.use("/device", (req, res, next) => {
    if (!isValidInstallationId(req.body?.installationId)) {
        res.status(400).json({ error: "Invalid installation ID" });
        return;
    }
    next();
});
exports.notifRouter.put("/device", (0, auth_1.authenticatedHandler)(async (req, res) => {
    const userId = req.userId;
    const installationId = req.body.installationId;
    const device = await db_1.db.notificationDevice.upsert({
        where: { installationId },
        update: {},
        create: { installationId, userId },
    });
    if (device.userId !== userId) {
        res.status(409).json({ error: "Installation belongs to another user" });
        return;
    }
    res.status(204).end();
}));
exports.notifRouter.delete("/device", (0, auth_1.authenticatedHandler)(async (req, res) => {
    await db_1.db.notificationDevice.deleteMany({
        where: { installationId: req.body.installationId, userId: req.userId },
    });
    res.status(204).end();
}));
