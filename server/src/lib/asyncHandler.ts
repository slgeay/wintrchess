import { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * @description Wraps an async route handler so that rejections are
 * forwarded to Express error middleware via `next(err)`. Express 4
 * does not do this natively: an async handler throw otherwise
 * surfaces as an unhandledRejection and kills the worker.
 */
export default function asyncHandler(
    handler: (
        req: Request,
        res: Response,
        next: NextFunction
    ) => Promise<unknown>
): RequestHandler {
    return (req, res, next) => {
        handler(req, res, next).catch(next);
    };
}
