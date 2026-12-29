import { Router } from "express";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { omit } from "lodash-es";

import ArchivedGame from "@/database/models/ArchivedGame";
import * as Archive from "@/lib/gameArchive";
import asyncHandler from "@/lib/asyncHandler";

const router = Router();

router.get("/archived-game", asyncHandler(async (req, res) => {
    const gameId = req.query.id?.toString();
    if (!gameId) return res.sendStatus(StatusCodes.NOT_FOUND);

    // Reject malformed ids before they reach Mongo, where an
    // invalid id would raise a CastError inside this async handler
    if (!Types.ObjectId.isValid(gameId))
        return res.sendStatus(StatusCodes.BAD_REQUEST);

    const archivedGame = await ArchivedGame.findById(gameId).lean();
    if (!archivedGame) return res.sendStatus(StatusCodes.NOT_FOUND);

    const game = await Archive.unarchiveAnalysedGame({
        ...omit(archivedGame, ["_id", "__v"]),
        userId: archivedGame.userId.toString(),
        gzippedStateTree: Buffer.copyBytesFrom(
            archivedGame.gzippedStateTree.buffer
        )
    });

    return res.json(game);
}));

export default router;