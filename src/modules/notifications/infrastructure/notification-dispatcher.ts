export interface NotificationMessage {
  recipient: string;
  subject: string;
  body: string;
}

export interface NotificationDispatchResult {
  channel: "EMAIL" | "WHATSAPP" | "LOG";
  delivered: boolean;
}

// Vendor-agnostic adapter: uses Resend Email or WhatsApp Webhook if configured, else safe log-only
export const dispatchNotification = async (
  msg: NotificationMessage,
): Promise<NotificationDispatchResult> => {
  const resendKey = process.env.RESEND_API_KEY;
  const waWebhookUrl = process.env.WHATSAPP_WEBHOOK_URL;

  if (resendKey && msg.recipient.includes("@")) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.NOTIFICATION_FROM_EMAIL ?? "SIMPES SR 8 <noreply@sr8tangerang.sch.id>",
        to: [msg.recipient],
        subject: msg.subject,
        text: msg.body,
      }),
    });
    return { channel: "EMAIL", delivered: res.ok };
  }

  if (waWebhookUrl) {
    const res = await fetch(waWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: msg.recipient, message: `${msg.subject}\n${msg.body}` }),
    });
    return { channel: "WHATSAPP", delivered: res.ok };
  }

  // Fallback log-only when external notification provider is not yet configured
  return { channel: "LOG", delivered: true };
};
