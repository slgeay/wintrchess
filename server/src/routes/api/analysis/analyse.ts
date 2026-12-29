import express, { Router } from "express";
import { StatusCodes } from "http-status-codes";

import {
    SerializedStateTreeNode,
    serializeNode,
    deserializeNode,
    stateTreeNodeSchema
} from "shared/types/game/position/StateTreeNode";
import { getGameAnalysis } from "shared/lib/reporter/report";
import analysisAuthenticator from "@/lib/security/analysis";
import asyncHandler from "@/lib/asyncHandler";

const path = "/analysis/analyse";

const router = Router();

router.use(path,
    asyncHandler(analysisAuthenticator),
    express.json({ limit: "1mb" })
);

router.post(path, asyncHandler(async (req, res) => {
    const serializedStateTree: SerializedStateTreeNode = req.body;

    if (!stateTreeNodeSchema.safeParse(serializedStateTree).success)
        return res.sendStatus(StatusCodes.BAD_REQUEST);

    const stateTree = deserializeNode(serializedStateTree);

    // rpi5-selfhost: special classifications default ON when the query param
    // is absent or exactly "true"; any other PRESENT value keeps the previous
    // OFF behavior — including the literal "undefined" the client's realtime
    // path (useRealtimeAnalyser) can send, which a plain opt-out (!= "false")
    // would wrongly turn ON. Explicit opt-out: ?brilliant=false etc. The web
    // client always sends explicit params (user settings), so its behavior is
    // unchanged; bare POSTs (e.g. the auto-analyse pipeline) get the full set.
    const enabled = (v: unknown) => v === undefined || v === "true";
    const gameAnalysis = getGameAnalysis(stateTree, {
        includeBrilliant: enabled(req.query.brilliant),
        includeCritical: enabled(req.query.critical),
        includeTheory: enabled(req.query.theory)
    });

    res.json({
        ...gameAnalysis,
        stateTree: serializeNode(gameAnalysis.stateTree)
    });
}));

export default router;