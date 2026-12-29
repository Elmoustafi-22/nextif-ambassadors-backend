import { createHash, randomBytes } from "crypto";
import { Request, Response } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import Admin from "./admin.model";
import Ambassador from "../ambassador/ambassador.model";
import { hashPassword } from "../../utils/password";
import { EmailService } from "../../utils/email.service";

const inviteSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
  title: z.string().trim().min(1).max(100),
});
const acceptSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(8).refine(value => Buffer.byteLength(value, "utf8") <= 72),
});
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
export const makeInvite = () => {
  const token = randomBytes(32).toString("hex");
  return { token, fields: { inviteRequired: true, inviteTokenHash: tokenHash(token), inviteExpires: new Date(Date.now() + 24 * 60 * 60 * 1000) } };
};

export const inviteAdmin = async (req: Request, res: Response) => {
  const parsed = inviteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Enter a valid name, email and title." });
  const { email } = parsed.data;
  const [existingAdmin, existingAmbassador] = await Promise.all([Admin.findOne({ email }), Ambassador.findOne({ email })]);
  if (existingAdmin || existingAmbassador) return res.status(409).json({ message: "This email is already in use." });
  const { token, fields } = makeInvite();
  const password = await hashPassword(randomBytes(32).toString("hex"));
  try {
    await Admin.create({ ...parsed.data, ...fields, password, passwordSet: false, role: "ADMIN", accountStatus: "PRELOADED" });
  } catch (error: any) {
    if (error?.code === 11000) return res.status(409).json({ message: "This email is already in use." });
    throw error;
  }
  let emailSent = true;
  try { await EmailService.sendAdminInvitation(email, token); } catch { emailSent = false; }
  return res.status(201).json({ emailSent });
};

export const resendAdminInvite = async (req: Request, res: Response) => {
  if (!req.params.id || !Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid admin ID." });
  const { token, fields } = makeInvite();
  const admin = await Admin.findOneAndUpdate(
    { _id: req.params.id, inviteRequired: true, passwordSet: false, accountStatus: "PRELOADED" },
    { $set: fields }, { new: true }
  );
  if (!admin) return res.status(404).json({ message: "Pending invitation not found." });
  try { await EmailService.sendAdminInvitation(admin.email, token); }
  catch { return res.status(502).json({ message: "Email could not be sent. Please try again." }); }
  return res.json({ message: "Invitation sent." });
};

export const acceptAdminInvite = async (req: Request, res: Response) => {
  const parsed = acceptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid invitation or password. Use at least 8 characters." });
  const password = await hashPassword(parsed.data.password);
  const admin = await Admin.findOneAndUpdate({
    inviteTokenHash: tokenHash(parsed.data.token), inviteExpires: { $gt: new Date() },
    inviteRequired: true, passwordSet: false, accountStatus: "PRELOADED",
  }, { $set: { password, passwordSet: true, accountStatus: "ACTIVE", inviteRequired: false },
    $unset: { inviteTokenHash: 1, inviteExpires: 1 } }, { new: true });
  if (!admin) return res.status(400).json({ message: "This invitation is invalid or expired. Ask an administrator to resend it." });
  return res.json({ message: "Password set. You can now sign in." });
};

export const acceptAmbassadorInvite = async (req: Request, res: Response) => {
  const parsed = acceptSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid invitation or password. Use at least 8 characters." });
  const password = await hashPassword(parsed.data.password);
  const ambassador = await Ambassador.findOneAndUpdate({
    inviteTokenHash: tokenHash(parsed.data.token),
    inviteExpires: { $gt: new Date() },
    passwordSet: false,
    accountStatus: { $in: ["PRELOADED", "PASSWORD_PENDING"] },
  }, {
    $set: { password, passwordSet: true, accountStatus: "ACTIVE" },
    $unset: { inviteTokenHash: 1, inviteExpires: 1 },
  }, { new: true });
  if (!ambassador) return res.status(400).json({ message: "This invitation is invalid or expired. Ask an administrator to resend it." });
  return res.json({ message: "Password set. You can now sign in." });
};
