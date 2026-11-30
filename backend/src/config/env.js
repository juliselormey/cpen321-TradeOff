"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
exports.requireEnv = requireEnv;
require("dotenv/config");
const path_1 = __importDefault(require("path"));
const rawPort = process.env.PORT;
const port = rawPort === undefined || rawPort === ''
    ? 3000
    : Number.parseInt(rawPort, 10);
if (Number.isNaN(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: ${rawPort}`);
}
function requireEnv(name) {
    const configured = Object.getOwnPropertyDescriptor(process.env, name)?.value;
    const value = typeof configured === 'string' ? configured.trim() : undefined;
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}
exports.env = {
    port,
    sslKeyPath: process.env.SSL_KEY_PATH ?? path_1.default.join(__dirname, '../../certs/key.pem'),
    sslCertPath: process.env.SSL_CERT_PATH ?? path_1.default.join(__dirname, '../../certs/cert.pem'),
    serverPublicIp: process.env.SERVER_PUBLIC_IP ?? 'unknown',
};
