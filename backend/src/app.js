"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const users_1 = require("./routes/users");
const auth_1 = require("./routes/auth");
const friends_1 = require("./routes/friends");
const favorites_1 = require("./routes/favorites");
const routes_1 = require("./market/routes");
const trades_1 = require("./routes/trades");
const portfolio_1 = require("./routes/portfolio");
const e2e_1 = require("./routes/e2e");
const notif_1 = require("./routes/notif");
function createApp() {
    const app = (0, express_1.default)();
    app.set('trust proxy', 1);
    app.use((0, cors_1.default)());
    app.use(express_1.default.json());
    app.get('/health', (_req, res) => {
        res.json({ status: 'ok' });
    });
    app.use('/api/market', (0, routes_1.createMarketRouter)());
    app.use("/api/auth", auth_1.authRouter);
    app.use("/api/auth", users_1.usersRouter);
    app.use("/api/auth/me/favorites", favorites_1.favoritesRouter);
    app.use("/api/friends", friends_1.friendsRouter);
    app.use("/api/trades", trades_1.tradesRouter);
    app.use("/api/portfolio", portfolio_1.portfolioRouter);
    app.use('/__e2e', (0, e2e_1.createE2ERouter)());
    app.use("/api/notif", notif_1.notifRouter);
    app.use((_req, res) => {
        res.status(404).json({ error: 'Not Found' });
    });
    app.use((err, _req, res, next) => {
        if (res.headersSent) {
            next(err);
            return;
        }
        // Client errors raised by body-parser (malformed JSON, payload too large) are 4xx, not server faults.
        const status = typeof err === 'object' && err !== null && 'status' in err ? Number(err.status) : 0;
        if (status >= 400 && status < 500) {
            res.status(status).json({ error: status === 413 ? 'Request body too large' : 'Invalid request body' });
            return;
        }
        console.error(err);
        res.status(500).json({ error: "Server error" });
    });
    return app;
}
exports.default = createApp;
