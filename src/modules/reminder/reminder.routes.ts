import { Router } from "express";
import { timingSafeEqual } from "crypto";
import { processTaskReminders } from "./taskReminders";

const router = Router();
router.post("/tasks", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const supplied = req.get("authorization") || "";
  const expected = secret ? `Bearer ${secret}` : "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const result = await processTaskReminders();
  return res.json(result);
});

export default router;
