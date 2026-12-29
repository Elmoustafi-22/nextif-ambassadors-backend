import { Schema, model, Types } from "mongoose";

export interface INotification {
    recipientId: Types.ObjectId;
    recipientRole: "AMBASSADOR" | "ADMIN";
    type: "MESSAGE" | "ANNOUNCEMENT";
    title: string;
    body: string;
    referenceId?: Types.ObjectId;
    channel?: "IN_APP" | "EMAIL" | "BOTH";
    read: boolean;
}

const notificationSchema = new Schema<INotification>({
    recipientId: { type: Schema.Types.ObjectId, required: true },
    recipientRole: { type: String, enum: ["AMBASSADOR", "ADMIN"], required: true },
    type: { type: String, enum: ["MESSAGE", "ANNOUNCEMENT"], required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    referenceId: { type: Schema.Types.ObjectId },
    channel: { type: String, enum: ["IN_APP", "EMAIL", "BOTH"], default: "IN_APP" },
    read: { type: Boolean, default: false },
}, {
    timestamps: true,
})

const Notification = model<INotification>("Notification", notificationSchema);

export default Notification;