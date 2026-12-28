import express, { Router } from "express";
import { JSON_BODY_LIMIT_KIB } from "../config/http.js";
import { getIdeaDetail, getIdeas, postIdea } from "../controllers/idea.controller.js";
import { requireJsonContentType } from "../middlewares/error.middleware.js";

export const ideaRouter = Router();

const jsonParser = express.json({
  limit: JSON_BODY_LIMIT_KIB * 1024,
  type: "application/json",
  strict: true,
});

ideaRouter.post("/ideas", requireJsonContentType, jsonParser, postIdea);
ideaRouter.get("/ideas", getIdeas);
ideaRouter.get("/ideas/:id", getIdeaDetail);
