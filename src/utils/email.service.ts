import { env } from "../config/env";
import { Outbox } from "@getoutbox/sdk";
import { randomUUID } from "node:crypto";

export class EmailService {
  static async sendAdminInvitation(to: string, token: string) {
    const link = new URL("/accept-invite", env.ADMIN_FRONTEND_URL);
    link.hash = new URLSearchParams({ token }).toString();
    return this.sendViaApi({
      to,
      kind: "admin_invitation",
      subject: "Your NextIF administrator invitation",
      html: `<p>You have been invited to the NextIF Admin Portal.</p><p><a href="${link.toString()}">Set your password</a></p><p>This link expires in 24 hours. If you did not expect this invitation, you can ignore it.</p>`,
    });
  }

  /**
   * Queue a transactional email with Outbox Stack.
   */
  private static async sendViaApi(options: {
    to: string;
    subject: string;
    html: string;
    kind: string;
    senderName?: string;
  }) {
    if (!env.OUTBOX_API_KEY) {
      throw new Error("OUTBOX_API_KEY is missing.");
    }

    try {
      const outbox = new Outbox({ apiKey: env.OUTBOX_API_KEY });
      const result = await outbox.send({
        from: env.FROM_EMAIL,
        fromName: options.senderName || "NextIF",
        to: options.to,
        ...(env.EMAIL_REPLY_TO ? { replyTo: env.EMAIL_REPLY_TO } : {}),
        subject: options.subject,
        html: options.html,
        metadata: { app: "nextif-ambassador", kind: options.kind },
      }, { idempotencyKey: `nextif:${randomUUID()}` });
      console.log("Email queued via Outbox Stack:", result.id);
      return result;
    } catch (error) {
      console.error("Failed to queue email via Outbox Stack:", error);
      throw error;
    }
  }

  /**
   * Send Welcome Email to New Admin
   */
  static async sendAdminWelcomeEmail(
    to: string,
    firstName: string,
    lastName: string
  ) {
    const loginUrl = env.ADMIN_FRONTEND_URL; // Using the same base URL, usually /admin is the path

    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #2563eb;">Welcome, ${firstName}!</h2>
          <p>You have been added as an <strong>Administrator</strong> to the <strong>NextIF Ambassador Portal</strong>.</p>
          
          <p>Please log in to the admin dashboard to manage ambassadors, tasks, and system settings.</p>
          
          <div style="background: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; font-weight: bold;">Login Instructions:</p>
            <ul style="margin: 10px 0;">
              <li><strong>URL:</strong> <a href="${loginUrl}">${loginUrl}</a></li>
              <li>Click on <strong>First time logging in</strong> (Admin section), then sign in with:</li>
              <li><strong>Username:</strong> ${to}</li>
              <li><strong>Initial Password:</strong> Use your <strong>Last Name</strong> (case-sensitive)</li>
            </ul>
          </div>

          <p>If you encounter any errors, please send your complaints to <a href="mailto:mustapha.it@nextif.org">mustapha.it@nextif.org</a>.</p>
         
          <p style="color: #6b7280; font-size: 0.9em;">Important: You will be required to set a new password immediately after your first successful login.</p>
          
          <p>Best regards,<br/>The NextIF Technical Team</p>
        </div>
      `;

    return this.sendViaApi({
      to,
      kind: "admin_welcome",
      subject: "Admin Access Granted: NextIF Ambassador Portal",
      html,
    });
  }

  /**
   * Send Welcome Email to New Ambassador
   */
  static async sendAmbassadorWelcomeEmail(
    to: string,
    firstName: string,
    lastName: string
  ) {
    const loginUrl = env.FRONTEND_URL;

    const html = `
  <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
    
    <p>Dear NextIF Ambassador,</p>

    <p>Your NextIF Ambassadors Portal is now active. Kindly log in to update your profile, access onboarding resources, and stay updated on upcoming activities.</p>

    <h3 style="color: #2563eb;">Login Instructions</h3>

    <div style="background: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0;">
      <ul style="margin: 10px 0;">
        <li><strong>URL:</strong> <a href="${loginUrl}">${loginUrl}</a></li>
        <li>Click on <strong>First time logging in</strong>, then sign in with:</li>
        <li><strong>Username:</strong> ${to}</li>
        <li><strong>Initial Password:</strong> Use your <strong>Last Name</strong> (case-sensitive)</li>
      </ul>
    </div>

    <p>If you encounter any errors, please send your complaints to 
      <a href="mailto:mustapha.it@nextif.org">mustapha.it@nextif.org</a>.
    </p>

    <p style="color: #6b7280; font-size: 0.9em;">
      Important: You will be required to set a new password immediately after your first successful login.
    </p>

    <p>Further updates and guidance will be shared through the portal. Please ensure you check it regularly.</p>

    <p>Warm regards,<br/>NextIF Team</p>
  </div>
`;

    return this.sendViaApi({
      to,
      kind: "ambassador_welcome",
      subject: "Welcome to the NextIF Ambassador Portal!",
      html,
    });
  }

  /**
   * Send Task Assigned Email
   */
  static async sendTaskAssignedEmail(
    to: string,
    firstName: string,
    taskTitle: string,
    dueDate: Date
  ) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #2563eb;">Hello ${firstName},</h2>
          <p>A new task has been assigned to you on the <strong>NextIF Ambassador Portal</strong>.</p>
          
          <div style="background: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; font-weight: bold;">Task Details:</p>
            <ul style="margin: 10px 0;">
              <li><strong>Title:</strong> ${taskTitle}</li>
              <li><strong>Due Date:</strong> ${dueDate.toLocaleDateString()} ${dueDate.toLocaleTimeString()}</li>
            </ul>
          </div>
          
          <p>Please log in to your dashboard to view the full details and start working on it.</p>
          
          <p>Best regards,<br/>The NextIF Team</p>
        </div>
      `;

    try {
      await this.sendViaApi({
        to,
        kind: "task_assigned",
        subject: `New Task Assigned: ${taskTitle}`,
        html,
      });
    } catch (error) {
      console.error("Failed to send task assignment email:", error);
    }
  }

  /**
   * Send Task Redo Email
   */
  static async sendTaskRedoEmail(
    to: string,
    firstName: string,
    taskTitle: string,
    remark: string,
    newDueDate: Date
  ) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #dc2626;">Redo Requested: ${taskTitle}</h2>
          <p>Hello ${firstName},</p>
          <p>The admin has reviewed your submission for <strong>${taskTitle}</strong> and requested some changes.</p>
          
          <div style="background: #fef2f2; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #fee2e2;">
            <p style="margin: 0; font-weight: bold; color: #991b1b;">Admin Remark:</p>
            <p style="margin: 10px 0; color: #b91c1c;">"${remark}"</p>
            <p style="margin: 10px 0 0 0; font-weight: bold; color: #991b1b;">New Due Date:</p>
            <p style="margin: 5px 0 0 0; color: #b91c1c;">${newDueDate.toLocaleDateString()} ${newDueDate.toLocaleTimeString()}</p>
          </div>
          
          <p>Please address the feedback and resubmit the task by the new deadline.</p>
          
          <p>Best regards,<br/>The NextIF Team</p>
        </div>
      `;

    try {
      await this.sendViaApi({
        to,
        kind: "task_redo",
        subject: `Action Required: Redo for ${taskTitle}`,
        html,
      });
    } catch (error) {
      console.error("Failed to send task redo email:", error);
    }
  }

  /**
   * Send Password Reset OTP Email
   */
  static async sendPasswordResetOtpEmail(
    to: string,
    firstName: string,
    otp: string
  ) {
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #2563eb;">Password Reset Request</h2>
          <p>Hello ${firstName},</p>
          <p>We received a request to reset your password for the <strong>NextIF Ambassador Portal</strong>.</p>
          <p>Please use the following One-Time Password (OTP) to complete your password reset. This code is valid for 10 minutes.</p>
          
          <div style="background: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #1e3a8a;">${otp}</span>
          </div>
          
          <p>If you did not request a password reset, please ignore this email or contact support if you have concerns.</p>
          
          <p>Best regards,<br/>The NextIF Technical Team</p>
        </div>
      `;

    return this.sendViaApi({
      to,
      kind: "password_reset_otp",
      subject: "Password Reset OTP - NextIF Ambassador Portal",
      html,
    });
  }
}
