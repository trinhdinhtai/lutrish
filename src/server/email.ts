import "server-only";

type Email = { to: string; subject: string; html: string; text: string };

const DEFAULT_FROM = "Lutrish <no-reply@lutrish.test>";

/**
 * Sends through Resend when RESEND_API_KEY is set, else through a local
 * Mailpit when MAILPIT_URL is set (see compose.yaml). With neither, in
 * development the email is printed to the server console.
 */
export async function sendEmail(email: Email) {
  const from = process.env.EMAIL_FROM || DEFAULT_FROM;

  if (process.env.RESEND_API_KEY) {
    return sendWithResend(process.env.RESEND_API_KEY, from, email);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("RESEND_API_KEY is not set");
  }
  if (process.env.MAILPIT_URL) {
    return sendWithMailpit(process.env.MAILPIT_URL, from, email);
  }
  console.info(`[email] to ${email.to}: ${email.subject}\n${email.text}`);
}

async function sendWithResend(apiKey: string, from: string, email: Email) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend failed: ${response.status} ${await response.text()}`);
  }
}

async function sendWithMailpit(baseUrl: string, from: string, email: Email) {
  const sender = /^(.*?)\s*<([^>]+)>$/.exec(from);
  const response = await fetch(new URL("/api/v1/send", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: sender ? { Name: sender[1], Email: sender[2] } : { Email: from },
      To: [{ Email: email.to }],
      Subject: email.subject,
      Text: email.text,
      HTML: email.html,
    }),
  });
  if (!response.ok) {
    throw new Error(`Mailpit failed: ${response.status} ${await response.text()}`);
  }
}
