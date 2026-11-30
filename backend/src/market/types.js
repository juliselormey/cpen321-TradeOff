"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarketProviderError = void 0;
class MarketProviderError extends Error {
    code;
    retryAfterMs;
    constructor(code, message, retryAfterMs = 8_000) {
        super(message);
        this.code = code;
        this.retryAfterMs = retryAfterMs;
        this.name = 'MarketProviderError';
    }
}
exports.MarketProviderError = MarketProviderError;
