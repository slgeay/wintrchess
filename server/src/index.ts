import express, { NextFunction, Request, Response } from "express";
import cluster from "cluster";
import os from "os";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import { StatusCodes } from "http-status-codes";
import { toNodeHandler } from "better-auth/node";

import connectDatabase from "@/database/connect";
import hostnameWhitelist from "@/lib/security/whitelist";
import getAuth from "@/lib/auth";
import mainRouter from "./routes";

dotenv.config();

const port = process.env.PORT || 8080;
const nodeEnv = process.env.NODE_ENV || "production";

const coreCount = os.cpus().length;

// Worker restart throttling: at most this many reforks per window,
// so a persistent fault (e.g. a database outage) cannot fork bomb
const maxRestartsPerWindow = 5;
const restartWindowMs = 60_000;

async function main() {
    if (cluster.isPrimary) {
        console.log("starting server...");
        for (let i = 0; i < coreCount; i++) cluster.fork();

        // Refork exited workers with exponential backoff, throttled
        // to maxRestartsPerWindow per restartWindowMs window
        const restartTimestamps: number[] = [];

        cluster.on("exit", (worker, code, signal) => {
            const now = Date.now();

            while (restartTimestamps.length > 0
                && now - restartTimestamps[0] >= restartWindowMs)
                restartTimestamps.shift();

            restartTimestamps.push(now);

            console.error(
                `worker ${worker.process.pid} exited `
                + `(code ${code}, signal ${signal}); restart `
                + `${restartTimestamps.length} within the last `
                + `${restartWindowMs / 1000}s`
            );

            if (restartTimestamps.length > maxRestartsPerWindow) {
                console.error(
                    "worker restart cap exceeded; staying down. "
                    + "manual intervention required."
                );
                return;
            }

            const backoffMs = Math.min(
                1000 * 2 ** (restartTimestamps.length - 1),
                30_000
            );

            setTimeout(() => cluster.fork(), backoffMs);
        });

        return;
    }

    // Express 4 does not forward async handler throws to error
    // middleware; log any rejection that slips through and exit so
    // the primary reforks a clean worker (throttled by the primary's
    // exit handler above)
    process.on("unhandledRejection", err => {
        console.error("unhandled rejection:", err);
        process.exit(1);
    });

    await connectDatabase();

    const app = express();

    app.use(cookieParser());
    app.use(hostnameWhitelist);

    // Static assets
    app.use("/",
        express.static("client/dist"),
        express.static("client/public")
    );

    // Normal endpoints
    app.all("/auth/account/*", toNodeHandler(getAuth()));
    app.use("/", mainRouter);

    // Catch-all error middleware: errors forwarded via next(err)
    // (e.g. by asyncHandler) land here instead of killing the worker
    app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
        if (res.headersSent) return next(err);

        console.error(err);

        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
            error: "internal server error"
        });
    });

    // Start listening for requests
    app.listen(port, () => {
        if (cluster.worker?.id != 1) return;

        console.log(
            `server running on port ${port} `
            + `(${nodeEnv} mode, ${coreCount} thread`
            + (coreCount > 1 ? "s)" : ")")
        );
    });
}

main();