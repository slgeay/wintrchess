import { Router } from "express";

import appRouter from "@/lib/appRouter";
import asyncHandler from "@/lib/asyncHandler";
import featuresRouter from "./features";
import accountRouter from "./account";
import footerRouter from "./footer";

const router = Router();

router.use("/",
    accountRouter,
    featuresRouter,
    footerRouter
);

router.get("/settings*", appRouter("settings.html"));

router.get("/", asyncHandler(async (req, res) => {
    res.redirect("/analysis");
}));

router.get("/*", appRouter("unfound.html"));

export default router;