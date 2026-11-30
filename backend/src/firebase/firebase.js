"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getFirebaseMessaging = getFirebaseMessaging;
const app_1 = require("firebase-admin/app");
const messaging_1 = require("firebase-admin/messaging");
function getFirebaseMessaging() {
    if ((0, app_1.getApps)().length === 0) {
        (0, app_1.initializeApp)({
            credential: (0, app_1.applicationDefault)()
        });
    }
    return (0, messaging_1.getMessaging)();
}
