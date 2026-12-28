import { env } from "./src/config/env";
import { EmailService } from "./src/utils/email.service";

async function diagnoseEmail() {
  const recipient = process.argv[2];
  if (!recipient) {
    console.error("Usage: npx ts-node email-test.ts <recipient-email>");
    process.exitCode = 1;
    return;
  }
  console.log("Outbox API key configured:", Boolean(env.OUTBOX_API_KEY));
  console.log("From email:", env.FROM_EMAIL);
  try {
    await EmailService.sendAmbassadorWelcomeEmail(recipient, "Test", "User");
    console.log("Outbox Stack accepted the test email for queueing.");
  } catch (error) {
    console.error("Could not queue test email:", error);
    process.exitCode = 1;
  }
}

void diagnoseEmail();
