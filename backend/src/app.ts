import path from "node:path";
import express from "express";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import { apiRouter } from "./routes/index.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.vary("Accept");
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });
  // No Compose o Express atende também o build React na mesma origem.
  const site = process.env.STATIC_DIR;
  if (site) {
    app.use(express.static(site, { index: false }));
    app.get(/.*/, (req, res, next) => {
      if (/^\/health\/?$/.test(req.path) || !req.get("Accept")?.includes("text/html")) return next();
      res.sendFile(path.resolve(site, "index.html"));
    });
  }
  app.use(apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
