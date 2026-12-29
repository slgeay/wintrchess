import { RequestHandler, Response } from "express";
import { StatusCodes } from "http-status-codes";

import Cookie from "shared/constants/Cookie";
import InternalSession from "@/database/models/InternalSession";
import asyncHandler from "@/lib/asyncHandler";

function internalAuthenticator(redirect = false): RequestHandler {
    function reject(res: Response) {
        if (redirect) return res.redirect("/internal/login");

        // Always end the response: merely setting the status left
        // unauthenticated API calls hanging forever
        res.sendStatus(StatusCodes.UNAUTHORIZED);
    }

    return asyncHandler(async (req, res, next) => {
        if (req.originalUrl.startsWith("/internal/login"))
            return next();

        const internalToken = req.cookies[Cookie.INTERNAL_SESSION_TOKEN];
        if (typeof internalToken != "string") return reject(res);

        const session = await InternalSession.findOne({
            token: internalToken
        });

        if (!session) return reject(res);

        next();
    });
}

export default internalAuthenticator;