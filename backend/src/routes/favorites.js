"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.favoritesRouter = void 0;
const express_1 = require("express");
const catalog_1 = require("../market/catalog");
const auth_1 = require("../middleware/auth");
const db_1 = require("../prisma/db");
exports.favoritesRouter = (0, express_1.Router)();
exports.favoritesRouter.get("/", (0, auth_1.authenticatedHandler)(async (req, res) => {
    const favorites = await db_1.db.stockFavorite.findMany({
        where: { userId: req.userId },
        select: { ticker: true },
        orderBy: { ticker: "asc" },
    });
    res.set("Cache-Control", "no-store").json({ tickers: favorites.map(({ ticker }) => ticker) });
}));
exports.favoritesRouter.put("/:ticker", (0, auth_1.authenticatedHandler)(async (req, res) => {
    const ticker = String(req.params.ticker).toUpperCase();
    if (!catalog_1.LIVE_SYMBOLS.includes(ticker)) {
        res.status(404).json({ error: "Unsupported market symbol" });
        return;
    }
    await db_1.db.stockFavorite.createMany({ data: [{ userId: req.userId, ticker }], skipDuplicates: true });
    res.sendStatus(204);
}));
exports.favoritesRouter.delete("/:ticker", (0, auth_1.authenticatedHandler)(async (req, res) => {
    const ticker = String(req.params.ticker).toUpperCase();
    await db_1.db.stockFavorite.deleteMany({ where: { userId: req.userId, ticker } });
    res.sendStatus(204);
}));
