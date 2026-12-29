import { RequestHandler } from "express";
import { StatusCodes } from "http-status-codes";
import dotenv from "dotenv";

dotenv.config();

const whitelistedHostnames = [
    /^(.+\.)?wintrchess\.com$/,
    // rpi5-selfhost: tailnet MagicDNS, the Tailscale CGNAT range and loopback
    // (health checks) are always allowed on a private deployment.
    /^(.+\.)?ts\.net$/,
    /^100\.\d+\.\d+\.\d+$/,
    /^127\.0\.0\.1$/,
    // rpi5-selfhost: additional exact hostnames (e.g. the LAN IP) come from
    // configuration — SELFHOST_HOSTNAMES, comma-separated.
    ...(process.env.SELFHOST_HOSTNAMES || "")
        .split(",")
        .map(hostname => hostname.trim())
        .filter(hostname => hostname.length > 0)
        .map(hostname => new RegExp(
            "^" + hostname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"
        )),
    ...(process.env.NODE_ENV == "development"
        ? [/localhost/] : []
    )
];

const hostnameWhitelist: RequestHandler = (req, res, next) => {
    const hostWhitelisted = whitelistedHostnames.some(
        hostnameRegex => hostnameRegex.test(req.hostname)
    );

    if (!hostWhitelisted) {
        return res.sendStatus(StatusCodes.UNAUTHORIZED);
    }

    next();
};

export default hostnameWhitelist;