"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendNotification = sendNotification;
exports.notifyUser = notifyUser;
const firebase_1 = require("./firebase");
const db_1 = require("../prisma/db");
function sendNotification(installationId, title, body, userId) {
    return Promise.resolve().then(() => (0, firebase_1.getFirebaseMessaging)().send({
        fid: installationId,
        data: {
            title,
            body,
            userId,
        },
        android: {
            priority: "high",
        },
    }));
}
async function notifyUser(userId, title, body) {
    try {
        const devices = await db_1.db.notificationDevice.findMany({
            where: { userId },
        });
        await Promise.all(devices.map(async (device) => {
            try {
                await sendNotification(device.installationId, title, body, userId);
            }
            catch (error) {
                if (error instanceof Error &&
                    "code" in error &&
                    error.code === "messaging/installation-id-not-registered") {
                    await db_1.db.notificationDevice.deleteMany({
                        where: {
                            installationId: device.installationId,
                            userId,
                            updatedAt: device.updatedAt,
                        },
                    });
                }
                else {
                    console.error("Notification delivery failed", error);
                }
            }
        }));
    }
    catch (error) {
        console.error("User notification failed", error);
    }
}
