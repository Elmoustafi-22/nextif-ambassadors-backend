import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import { verifyWebhook, WebhookVerificationError } from "@getoutbox/sdk";
import { env } from "../../config/env";
import { EmailDeliveryEvent } from "./emailDeliveryEvent.model";

const deliveryTypes = new Set([
  "message.sent", "message.delivered", "message.deferred", "message.bounced",
  "message.suppressed", "message.failed", "message.complained",
]);

export const handleOutboxWebhook = async (req: Request, res: Response) => {
  if (!env.OUTBOX_WEBHOOK_SECRET) {
    res.status(503).json({ message: "Outbox webhook is not configured." });
    return;
  }
  const webhookId = req.header("webhook-id");
  if (!webhookId || !Buffer.isBuffer(req.body)) {
    res.sendStatus(400);
    return;
  }
  try {
    const event = await verifyWebhook(req.body, req.headers, env.OUTBOX_WEBHOOK_SECRET);
    if (!event.type.startsWith("message.") || !("message_id" in event.data) ||
      !("metadata" in event.data) || !("to" in event.data) ||
      !deliveryTypes.has(event.type) || event.data.metadata?.app !== "nextif-ambassador" ||
      !event.data.metadata.kind) {
      res.sendStatus(200);
      return;
    }
    // A stable ID makes repeated deliveries of the same webhook safe.
    const id = createHash("sha256").update(`outbox:${webhookId}`).digest("hex");
    await EmailDeliveryEvent.updateOne({ _id: id }, { $setOnInsert: {
      messageId: event.data.message_id,
      recipient: event.data.to,
      kind: event.data.metadata.kind,
      type: event.type,
      occurredAt: new Date(event.data.occurred_at || event.created_at),
      ...(event.data.reason ? { reason: event.data.reason } : {}),
      test: event.data.test || false,
    } }, { upsert: true });
    res.sendStatus(200);
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      res.sendStatus(400);
      return;
    }
    console.error("Could not record Outbox delivery event:", error);
    res.sendStatus(500);
  }
};
