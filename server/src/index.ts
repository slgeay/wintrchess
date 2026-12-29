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

// rpi5-selfhost: CLUSTER_WORKERS overrides the fleet size (default: one
// worker per CPU core, upstream behavior). Single-user selfhosts pin it
// to 1 so the web server stays off the analysis engine's core.
const coreCount = Math.max(1, parseInt(process.env.CLUSTER_WORKERS || "", 10) || os.cpus().length);

// Worker restart throttling: at most this many reforks per worker
// per window, so a persistent fault (e.g. a database outage) cannot
// fork bomb
const maxRestartsPerWindow = 5;
const restartWindowMs = 60_000;

async function main() {
    if (cluster.isPrimary) {
        console.log("starting server...");

        interface RestartHistory {
            timestamps: number[];
            forkedAt: number;
        }

        // Per-worker restart accounting. Cluster worker ids are never
        // reused, so a worker's history is handed over to its
        // replacement on refork: the cap applies per worker slot
        // (one crash-looping worker cannot wing the whole fleet),
        // and the fleet bound is coreCount * maxRestartsPerWindow
        // per window, which still prevents fork bombs.
        const restartHistories = new Map<number, RestartHistory>();

        function forkWorker(
            history: RestartHistory = { timestamps: [], forkedAt: 0 }
        ) {
            const worker = cluster.fork();

            history.forkedAt = Date.now();
            restartHistories.set(worker.id, history);
        }

        for (let i = 0; i < coreCount; i++) forkWorker();

        cluster.on("exit", (worker, code, signal) => {
            // Intentionally disconnected workers are not reforged
            if (worker.exitedAfterDisconnect) {
                restartHistories.delete(worker.id);
                return;
            }

            const now = Date.now();
            const history: RestartHistory = restartHistories.get(worker.id)
                || { timestamps: [], forkedAt: now };

            restartHistories.delete(worker.id);

            // A worker that stayed up for a full window since its
            // last fork is considered stable: its past faults stop
            // counting against it
            if (now - history.forkedAt >= restartWindowMs)
                history.timestamps = [];

            history.timestamps = history.timestamps.filter(
                timestamp => now - timestamp < restartWindowMs
            );
            history.timestamps.push(now);

            const restartCount = history.timestamps.length;

            console.error(
                `worker ${worker.process.pid} (id ${worker.id}) exited `
                + `(code ${code}, signal ${signal}); restart `
                + `${restartCount} for this worker within the last `
                + `${restartWindowMs / 1000}s`
            );

            if (restartCount > maxRestartsPerWindow) {
                console.error(
                    `worker (id ${worker.id}) restart cap exceeded; `
                    + "not reforking. manual intervention required."
                );
                return;
            }

            // Exponential backoff from this worker's own consecutive
            // restart count, with ±20% jitter so a fleet-wide fault
            // does not refork every worker in lockstep
            const backoffMs = Math.round(
                Math.min(1000 * 2 ** (restartCount - 1), 30_000)
                * (0.8 + Math.random() * 0.4)
            );

            setTimeout(() => forkWorker(history), backoffMs);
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
    app.use((
        err: Error & { status?: number; statusCode?: number },
        req: Request,
        res: Response,
        next: NextFunction
    ) => {
        if (res.headersSent) return next(err);

        console.error(err);

        // Honor status codes carried by errors (e.g. body-parser's
        // 400/413) instead of flattening everything to 500
        const status = err.status || err.statusCode
            || StatusCodes.INTERNAL_SERVER_ERROR;

        res.status(status).json({
            error: status < 500 ? err.message : "internal server error"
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