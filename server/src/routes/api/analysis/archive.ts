import express, { Router } from "express";
import z from "zod";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { omit } from "lodash-es";

import {
    SerializedAnalysedGame,
    analysedGameSchema
} from "shared/types/game/AnalysedGame";
import ArchivedGame from "@/database/models/ArchivedGame";
import { GameArchive } from "shared/types/game/ArchivedGame";
import { accountAuthenticator } from "@/lib/security/account";
import * as Archive from "@/lib/gameArchive";
import asyncHandler from "@/lib/asyncHandler";

const router = Router();

// rpi5-selfhost: no archive cap on this single-user tailnet deployment
// (upstream default of 50 filled up; archive/add returned HTTP 507 and
// blocked the auto-analyse cron). MAXIMUM_ARCHIVE_SIZE env still overrides.
const maximumArchiveSize = Number(process.env.MAXIMUM_ARCHIVE_SIZE) || Infinity;

router.use("/analysis/archive",
    asyncHandler(accountAuthenticator()),
    express.json({ limit: "500kb" })
);

router.get("/analysis/archive", asyncHandler(async (req, res) => {
    if (!req.user?.id)
        return res.sendStatus(StatusCodes.UNAUTHORIZED);

    const rawArchive = await ArchivedGame.find({
        userId: new Types.ObjectId(req.user.id)
    }).lean();

    const archive: GameArchive = Object.fromEntries(
        rawArchive.map(archivedGame => [
            archivedGame._id.toString(),
            Archive.getArchivedGameMetadata(archivedGame)
        ])
    );

    res.json(archive);
}));

router.post("/analysis/archive/add", asyncHandler(async (req, res) => {
    if (!req.user?.id)
        return res.sendStatus(StatusCodes.UNAUTHORIZED);

    const analysedGame: SerializedAnalysedGame = req.body;

    if (!analysedGameSchema.safeParse(analysedGame).success)
        return res.sendStatus(StatusCodes.BAD_REQUEST);

    const gameId = req.query.id?.toString();

    // Reject malformed ids before they reach Mongo, where an
    // invalid id would raise a CastError inside this async handler
    if (gameId && !Types.ObjectId.isValid(gameId))
        return res.sendStatus(StatusCodes.BAD_REQUEST);

    const existingGame = gameId
        ? await ArchivedGame.findById(gameId)
        : null;

    // Compress the provided analysed game
    const archivedGame = await Archive.archiveAnalysedGame(
        analysedGame, req.user.id
    );

    if (existingGame?.userId.toString() == req.user.id) {
        // Update existing archived game
        await existingGame.updateOne(
            omit(archivedGame, ["userId"])
        );

        return res.send(existingGame._id.toString());
    }

    // Check for maximum archive size
    const userArchiveSize = await ArchivedGame.countDocuments({
        userId: new Types.ObjectId(req.user.id)
    });

    if (userArchiveSize >= maximumArchiveSize)
        return res.sendStatus(StatusCodes.INSUFFICIENT_STORAGE);

    // Create new archived game
    const archiveEntry = await ArchivedGame.create({
        ...archivedGame,
        userId: new Types.ObjectId(req.user.id)
    });

    res.send(archiveEntry._id.toString());
}));

router.post("/analysis/archive/delete", asyncHandler(async (req, res) => {
    if (!req.user?.id)
        return res.sendStatus(StatusCodes.UNAUTHORIZED);

    const gameIds: string[] = req.body;

    if (!z.string().array().safeParse(gameIds).success)
        return res.sendStatus(StatusCodes.BAD_REQUEST);

    // Reject malformed ids before they reach Mongo, where an
    // invalid id would raise a CastError inside this async handler
    if (!gameIds.every(gameId => Types.ObjectId.isValid(gameId)))
        return res.sendStatus(StatusCodes.BAD_REQUEST);

    const deletion = await ArchivedGame.deleteMany({
        _id: { $in: gameIds.map(gameId => new Types.ObjectId(gameId)) },
        userId: new Types.ObjectId(req.user.id)
    });

    if (deletion.deletedCount == 0)
        return res.sendStatus(StatusCodes.NOT_FOUND);

    res.sendStatus(StatusCodes.OK);
}));

export default router;