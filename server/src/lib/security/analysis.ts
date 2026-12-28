import { RequestHandler } from "express";

// rpi5-selfhost: ALTCHA disabled. Analysis endpoints are open on this private
// (Tailscale-only) single-user deployment, so no analysis session is required.
const analysisAuthenticator: RequestHandler = (req, res, next) => next();

export default analysisAuthenticator;
