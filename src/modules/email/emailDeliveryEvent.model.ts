import { Schema, model } from "mongoose";

const emailDeliveryEventSchema = new Schema({
  _id: { type: String, required: true },
  messageId: { type: String, required: true },
  recipient: { type: String, required: true },
  kind: { type: String, required: true },
  type: { type: String, required: true },
  occurredAt: { type: Date, required: true },
  reason: String,
  test: { type: Boolean, default: false },
}, { timestamps: true });

emailDeliveryEventSchema.index({ messageId: 1, occurredAt: 1 });

export const EmailDeliveryEvent = model("EmailDeliveryEvent", emailDeliveryEventSchema);
