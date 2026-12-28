import { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * @description Wraps a route handler or middleware so that rejections
 * are forwarded to Express error middleware via `next(err)`. Express 4
 * does not do this natively: an async handler throw otherwise surfaces
 * as an unhandledRejection and kills the worker. Synchronous throws
 * keep propagating to Express's own catch, as before. Accepts both
 * async handlers and plain (sync) RequestHandlers.
 */
export default function asyncHandler(
    handler: (
        req: Request,
        res: Response,
        next: NextFunction
    ) => unknown
): RequestHandler {
    return (req, res, next) => {
        Promise.resolve(handler(req, res, next)).catch(next);
    };
}
