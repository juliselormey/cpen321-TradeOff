"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasErrorCode = hasErrorCode;
/** True when a thrown value carries the given Prisma error code (e.g. P2002, P2034). */
function hasErrorCode(error, code) {
    return typeof error === "object" && error !== null && "code" in error && error.code === code;
}
