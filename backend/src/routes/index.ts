import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { ideaRouter } from "./idea.routes.js";

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use(ideaRouter);
