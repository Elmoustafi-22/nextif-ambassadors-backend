# Administrator invitations

In the Admin Portal, open Team and select **Invite administrator**. Enter the recipient's name, email and job title. The recipient receives a link to set their password and then signs in normally. Invitations expire after 24 hours and can be resent from Team while pending. Resending invalidates the previous link.

Set `ADMIN_FRONTEND_URL` to the public URL of the admin portal. The invitation links to `/accept-invite` on that origin, so the portal must serve its SPA for that route. Configure `OUTBOX_API_KEY` and set `FROM_EMAIL` to a sender on your verified Outbox Stack domain. The backend creates the pending account even if email delivery fails. Use **Resend invitation** after correcting the email configuration.

Any signed-in administrator can invite another administrator. The current application has one admin role. Existing seeded administrators retain their original first-login flow. Test invitation delivery and acceptance in staging before deployment.
