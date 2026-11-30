"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMarketRouter = createMarketRouter;
const express_1 = require("express");
const asyncHandler_1 = require("../util/asyncHandler");
const catalog_1 = require("./catalog");
const service_1 = require("./service");
const UNKNOWN_SYMBOL = { error: 'Unsupported market symbol.', code: 'UNKNOWN_SYMBOL' };
function createMarketRouter(service = service_1.marketService) {
    const router = (0, express_1.Router)();
    router.use((_req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        next();
    });
    router.get('/stocks', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
        const stocks = await service.getStocks();
        res.json({ liveSymbols: catalog_1.LIVE_SYMBOLS, refreshIntervalMs: catalog_1.REFRESH_INTERVAL_MS, stocks });
    }));
    router.get('/stocks/:symbol', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const symbol = String(req.params.symbol).toUpperCase();
        if (!catalog_1.STOCK_CATALOG.some(stock => stock.ticker === symbol)) {
            res.status(404).json(UNKNOWN_SYMBOL);
            return;
        }
        const stock = await service.getStock(symbol);
        res.status(stock.currentPrice == null ? 503 : 200).json(stock);
    }));
    router.get('/stocks/:symbol/history', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const symbol = String(req.params.symbol).toUpperCase();
        if (!catalog_1.LIVE_SYMBOLS.includes(symbol)) {
            res.status(404).json(UNKNOWN_SYMBOL);
            return;
        }
        const history = await service.getHistory(symbol);
        res.status(history.error != null && history.points.length === 0 ? 503 : 200).json(history);
    }));
    return router;
}
