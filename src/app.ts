import express from "express";
import type { Application } from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";

const app: Application = express();

// Enable trust proxy for rate limiting behind reverse proxies (e.g., Render, Heroku)
app.set("trust proxy", 1);

import routes from "./routes";
import { errorHandler } from "./middlewares/error.middleware";
import { handleOutboxWebhook } from "./modules/email/outboxWebhook";

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  skip: req => req.path === "/health/live" || req.path === "/health/ready",
});

app.use(limiter);
app.use(cors());
// Signature verification requires the original request bytes.
app.post("/api/v1/webhooks/outbox", express.raw({ type: "application/json", limit: "256kb" }), handleOutboxWebhook);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Mount API Routes
app.use("/api/v1", routes);

app.get("/", (_req, res) => {
  res.json({
    message: "NEXTIF Ambassador API is running!",
  });
});

app.get("/health/live", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/health/ready", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not ready" });
});

// Error handling
app.use(errorHandler);

export default app;
