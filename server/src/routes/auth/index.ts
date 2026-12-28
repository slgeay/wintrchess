import { Router } from "express";

import changeUsernameRouter from "./changeUsername";

// rpi5-selfhost: the CAPTCHA (/auth/captcha) and session
// (/auth/analysis-session) routes are no longer served.
const router = Router();

router.use("/auth",
    changeUsernameRouter
);

export default router;
