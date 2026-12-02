type ReminderChannel = "EMAIL" | "SMS";

export async function deliverReminder(channel: ReminderChannel, recipient: string) {
  if (channel === "EMAIL") {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) return { sent: false, error: "Email provider is not configured." };

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: "MediAssist reminder",
        text: "You have a medication or health reminder due. Sign in to MediAssist to view it. This message does not contain medication details.",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { sent: false, error: `Email provider returned status ${response.status}.` };
    return { sent: true, error: null };
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!accountSid || !authToken || (!from && !messagingServiceSid)) {
    return { sent: false, error: "SMS provider is not configured." };
  }
  const form = new URLSearchParams({
    To: recipient,
    Body: "MediAssist reminder: you have a medication or health reminder due. Sign in to view it.",
  });
  if (messagingServiceSid) form.set("MessagingServiceSid", messagingServiceSid);
  else if (from) form.set("From", from);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return { sent: false, error: `SMS provider returned status ${response.status}.` };
  return { sent: true, error: null };
}
