import { env } from "../config/env";
import { Outbox } from "@getoutbox/sdk";
import { randomUUID } from "node:crypto";

export class EmailService {
  private static wrapEmailLayout(title: string, bodyHtml: string) {
    return `
      <!DOCTYPE html>
      <html>
        <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#334155;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
                  <tr>
                    <td style="background:linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%);padding:28px 32px;">
                      <div style="font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#93c5fd;margin-bottom:6px;">NextIF Ambassadors Portal</div>
                      <h1 style="margin:0;font-size:22px;font-weight:700;color:#ffffff;line-height:1.3;">${title}</h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:32px;font-size:15px;line-height:1.65;color:#334155;">
                      ${bodyHtml}
                    </td>
                  </tr>
                  <tr>
                    <td style="background-color:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:center;">
                      Need help? Contact <a href="mailto:mustapha.it@nextif.org" style="color:#2563eb;text-decoration:none;font-weight:600;">mustapha.it@nextif.org</a><br/>
                      <span style="color:#94a3b8;">© ${new Date().getFullYear()} NextIF. All rights reserved.</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;
  }

  static async sendAdminInvitation(to: string, token: string) {
    const link = new URL("/accept-invite", env.ADMIN_FRONTEND_URL);
    link.hash = new URLSearchParams({ token }).toString();
    return this.sendViaApi({
      to,
      kind: "admin_invitation",
      subject: "Your NextIF administrator invitation",
      html: this.wrapEmailLayout(
        "Administrator Invitation",
        `
          <p style="margin-top:0;">You have been invited as an <strong>Administrator</strong> on the <strong>NextIF Ambassadors Portal</strong>.</p>
          <p>Click the button below to set your password and activate your account:</p>
          <div style="margin:28px 0;">
            <a href="${link.toString()}" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:10px;font-weight:600;font-size:15px;">Set your password</a>
          </div>
          <p style="font-size:13px;color:#64748b;margin-bottom:0;">This link expires in 24 hours. If you did not expect this invitation, you can safely ignore this email.</p>
        `
      ),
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
    token: string
  ) {
    const link = new URL("/accept-invite", env.FRONTEND_URL);
    link.hash = new URLSearchParams({ token, role: "ambassador" }).toString();

    const html = this.wrapEmailLayout(
      "Welcome to NextIF!",
      `
        <p style="margin-top:0;">Dear <strong>${firstName}</strong>,</p>
        <p>Your <strong>NextIF Ambassadors Portal</strong> account is now active. Set your password to log in, update your profile, access onboarding resources, and stay updated on upcoming activities.</p>
        <div style="margin:28px 0;">
          <a href="${link.toString()}" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:10px;font-weight:600;font-size:15px;">Set your password</a>
        </div>
        <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#475569;margin-bottom:16px;">
          This link expires in <strong>24 hours</strong>. If it expires, please contact an administrator to resend your invitation.
        </div>
        <p style="margin-bottom:0;">Warm regards,<br/><strong>The NextIF Team</strong></p>
      `
    );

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
    const html = this.wrapEmailLayout(
      "New Task Assigned",
      `
        <p style="margin-top:0;">Hello <strong>${firstName}</strong>,</p>
        <p>A new task has been assigned to you on the <strong>NextIF Ambassadors Portal</strong>.</p>
        <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #2563eb;border-radius:10px;padding:16px 20px;margin:22px 0;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#64748b;margin-bottom:8px;">Task Details</div>
          <p style="margin:0 0 6px 0;"><strong>Title:</strong> ${taskTitle}</p>
          <p style="margin:0;"><strong>Due Date:</strong> ${dueDate.toLocaleDateString()} ${dueDate.toLocaleTimeString()}</p>
        </div>
        <div style="margin:24px 0;">
          <a href="${env.FRONTEND_URL}" style="display:inline-block;background-color:#2563eb;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:600;font-size:14px;">Open Portal</a>
        </div>
        <p style="margin-bottom:0;">Best regards,<br/><strong>The NextIF Team</strong></p>
      `
    );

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
    const html = this.wrapEmailLayout(
      `Redo Requested: ${taskTitle}`,
      `
        <p style="margin-top:0;">Hello <strong>${firstName}</strong>,</p>
        <p>An administrator has reviewed your submission for <strong>${taskTitle}</strong> and requested updates.</p>
        <div style="background-color:#fef2f2;border:1px solid #fecaca;border-left:4px solid #dc2626;border-radius:10px;padding:16px 20px;margin:22px 0;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#991b1b;margin-bottom:6px;">Admin Feedback</div>
          <p style="margin:0 0 12px 0;color:#b91c1c;">"${remark}"</p>
          <p style="margin:0;color:#991b1b;"><strong>New Due Date:</strong> ${newDueDate.toLocaleDateString()} ${newDueDate.toLocaleTimeString()}</p>
        </div>
        <p>Please address the feedback and resubmit your task before the new deadline.</p>
        <p style="margin-bottom:0;">Best regards,<br/><strong>The NextIF Team</strong></p>
      `
    );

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
    const html = this.wrapEmailLayout(
      "Password Reset Request",
      `
        <p style="margin-top:0;">Hello <strong>${firstName}</strong>,</p>
        <p>We received a request to reset your password for the <strong>NextIF Ambassadors Portal</strong>. Use the One-Time Password (OTP) below—it is valid for <strong>10 minutes</strong>.</p>
        <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px;margin:24px 0;text-align:center;">
          <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#1e3a8a;font-family:monospace;">${otp}</span>
        </div>
        <p style="font-size:13px;color:#64748b;">If you did not request a password reset, you can safely ignore this email.</p>
        <p style="margin-bottom:0;">Best regards,<br/><strong>The NextIF Technical Team</strong></p>
      `
    );

    return this.sendViaApi({
      to,
      kind: "password_reset_otp",
      subject: "Password Reset OTP - NextIF Ambassador Portal",
      html,
    });
  }
}
