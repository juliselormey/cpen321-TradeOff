"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
require("dotenv/config");
const adapter_mariadb_1 = require("@prisma/adapter-mariadb");
const client_1 = require("../generated/prisma/client");
const env_1 = require("../config/env");
const url = new URL((0, env_1.requireEnv)("DATABASE_URL"));
const adapter = new adapter_mariadb_1.PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    // Local MySQL development uses RSA authentication without a provisioned key.
    // Never retrieve an untrusted server key for remote or production databases.
    allowPublicKeyRetrieval: process.env.NODE_ENV === "development" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
});
exports.db = new client_1.PrismaClient({ adapter });
