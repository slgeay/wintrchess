import { RequestHandler, CookieOptions } from "express";

export const secureCookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: true,
    secure: (process.env.ORIGIN || "").startsWith("https://")
};

// rpi5-selfhost: single-user build. Accounts, sign-in and sessions are
// bypassed: every request is handled as the one local user below
// (username from configuration: SELFHOST_USERNAME).
const localUsername = process.env.SELFHOST_USERNAME || "player";
const localUserId = "000000000000000000000001";
const localCreatedAt = new Date("2026-01-01T00:00:00.000Z");

const localUser = {
    id: localUserId,
    name: localUsername,
    email: `${localUsername}@localhost`,
    emailVerified: true,
    username: localUsername,
    displayUsername: localUsername,
    roles: [] as string[],
    image: null,
    createdAt: localCreatedAt,
    updatedAt: localCreatedAt
};

/**
 * @description Adds `req.session` and `req.user` for the local user. No
 * authentication is performed (rpi5-selfhost patch).
 */
export function accountAuthenticator(redirect = false): RequestHandler {
    return async (req, res, next) => {
        req.user = localUser as unknown as typeof req.user;
        req.session = {
            id: "rpi5-selfhost-session",
            token: "rpi5-selfhost-session",
            userId: localUserId,
            expiresAt: new Date(Date.now() + 3_155_760_000_000),
            createdAt: localCreatedAt,
            updatedAt: localCreatedAt,
            ipAddress: "",
            userAgent: req.get("user-agent") || ""
        } as unknown as typeof req.session;

        next();
    };
}
