"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.asyncHandler = void 0;
const asyncHandler = (fn) => (req, res, next) => {
    fn(req, res, next).catch((err) => {
        // Express treats next(null) as a normal continuation, which turns a
        // rejected null value into a misleading 404 instead of an error.
        next(err ?? new Error("Async handler rejected without an error value"));
    });
};
exports.asyncHandler = asyncHandler;
