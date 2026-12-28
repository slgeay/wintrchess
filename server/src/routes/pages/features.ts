import { Router } from "express";

import appRouter from "@/lib/appRouter";
import { accountAuthenticator } from "@/lib/security/account";
import asyncHandler from "@/lib/asyncHandler";

const router = Router();

router.get("/analysis", appRouter("features/analysis.html"));

router.get("/archive",
    asyncHandler(accountAuthenticator(true)),
    appRouter("features/archive.html")
);

router.get("/news*", appRouter("features/news.html"));

export default router;