"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.tradesRouter = void 0;
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const settlement_1 = require("../trading/settlement");
const trading = __importStar(require("../trading/service"));
const dbErrors_1 = require("../util/dbErrors");
exports.tradesRouter = (0, express_1.Router)();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function tradingAction(action, fallback) {
    return (0, auth_1.authenticatedHandler)(async (req, res) => {
        try {
            res.json(await action(req.userId, req));
        }
        catch (error) {
            if (error instanceof settlement_1.OrderError) {
                res.status(error.status).json({ error: error.message });
                return;
            }
            if ((0, dbErrors_1.hasErrorCode)(error, "P2034")) {
                res.status(503).json({ error: "The server is busy. Please try again." });
                return;
            }
            console.error(error);
            res.status(500).json({ error: fallback });
        }
    });
}
exports.tradesRouter.get("/position/:ticker", tradingAction((userId, req) => trading.getPosition(userId, String(req.params.ticker).toUpperCase()), "Failed to fetch position"));
exports.tradesRouter.get("/orders/pending", tradingAction(userId => trading.getPendingOrders(userId), "Failed to fetch pending orders"));
exports.tradesRouter.post("/orders/:id/cancel", tradingAction(async (userId, req) => {
    const orderId = String(req.params.id);
    if (!uuid.test(orderId))
        throw new settlement_1.OrderError(400, "Invalid order id");
    const releasedCash = await trading.cancelOrder(userId, orderId);
    return { success: true, message: "Order cancelled successfully", orderId, status: "CANCELLED", releasedCash };
}, "Failed to cancel order"));
const execute = (type) => tradingAction(async (userId, req) => ({ success: true, ...await trading.placeOrder(userId, type, req.body) }), `Failed to execute ${type.toLowerCase()} order`);
exports.tradesRouter.post("/execute/market", execute("MARKET"));
exports.tradesRouter.post("/execute/limit", execute("LIMIT"));
