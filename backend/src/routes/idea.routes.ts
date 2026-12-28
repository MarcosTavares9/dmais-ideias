import express, { Router } from "express";
import { JSON_BODY_LIMIT_KIB } from "../config/http.js";
import {
  changeIdeaStatus,
  deleteIdea,
  getIdeaDetail,
  getIdeas,
  getIdeaSummary,
  postIdea,
  putIdea,
} from "../controllers/idea.controller.js";
import { requireJsonContentType } from "../middlewares/error.middleware.js";

export const ideaRouter = Router();

const jsonParser = express.json({
  limit: JSON_BODY_LIMIT_KIB * 1024,
  type: "application/json",
  strict: true,
});

ideaRouter.post("/ideas", requireJsonContentType, jsonParser, postIdea);
ideaRouter.get("/ideas", getIdeas);
// "summary" precisa vir antes de :uid, senão seria lido como um UID.
ideaRouter.get("/ideas/summary", getIdeaSummary);
ideaRouter.get("/ideas/:uid", getIdeaDetail);
ideaRouter.put("/ideas/:uid", requireJsonContentType, jsonParser, putIdea);
ideaRouter.patch("/ideas/:uid", requireJsonContentType, jsonParser, changeIdeaStatus);
ideaRouter.delete("/ideas/:uid", requireJsonContentType, jsonParser, deleteIdea);
