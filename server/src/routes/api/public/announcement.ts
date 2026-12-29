import { Router } from "express";
import { StatusCodes } from "http-status-codes";

import Announcement from "@/database/models/Announcement";
import asyncHandler from "@/lib/asyncHandler";

const router = Router();

router.get("/announcement", asyncHandler(async (req, res) => {
    const announcement = await Announcement.findOne();
    if (!announcement) return res.sendStatus(StatusCodes.NOT_FOUND);

    res.json(announcement);
}));

export default router;