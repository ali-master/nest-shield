import { createTransport } from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import { NotificationChannel } from "../interfaces/alert.interface.js";
import type { IAnomalyAlert } from "../interfaces/alert.interface.js";

/** Reports a redacted delivery failure without exposing destination secrets. */
export class NotificationDeliveryError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

/** Reads only small provider acknowledgements, bounded by the attempt's abort signal. */
async function readAcknowledgement(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) throw new NotificationDeliveryError("Provider acknowledgement too large");
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString("utf8");
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** Sends to an operator-configured HTTP destination without forwarding secrets through redirects. */
async function post(
  destination: string,
  body: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<Response> {
  let url: URL;
  try {
    url = new URL(destination);
  } catch {
    throw new NotificationDeliveryError("Invalid notification URL");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new NotificationDeliveryError(
      "Notification URL must use HTTP(S) without embedded credentials",
    );
  }
  const response = await fetch(url, { method: "POST", body, headers, signal, redirect: "error" });
  if (!response.ok) {
    await response.body?.cancel();
    throw new NotificationDeliveryError(
      `Notification HTTP ${response.status}`,
      response.status === 429 || response.status >= 500,
    );
  }
  return response;
}

/** Delivers one recipient's notification and returns provider acceptance metadata, not a delivery receipt. */
export async function deliverNotification(
  channel: NotificationChannel,
  config: Record<string, any>,
  recipient: string,
  alert: IAnomalyAlert,
  message: string,
  notificationId: string,
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  signal.throwIfAborted();
  if (channel === NotificationChannel.WEBHOOK || channel === NotificationChannel.SLACK) {
    const destination = channel === NotificationChannel.WEBHOOK ? config.url : config.webhook;
    if (typeof destination !== "string" || !destination)
      throw new NotificationDeliveryError("Notification destination is required");
    const payload =
      channel === NotificationChannel.SLACK
        ? { text: message }
        : // Never serialize the entire alert/rule: its metadata may contain application secrets.
          {
            id: notificationId,
            alertId: alert.id,
            createdAt: alert.createdAt,
            anomaly: alert.anomaly,
          };
    const response = await post(
      destination,
      JSON.stringify(payload),
      {
        ...config.headers,
        "Content-Type": "application/json",
        "Idempotency-Key": notificationId,
      },
      signal,
    );
    if (channel === NotificationChannel.SLACK) {
      if ((await readAcknowledgement(response)).trim() !== "ok")
        throw new NotificationDeliveryError("Slack did not acknowledge notification");
    } else await response.body?.cancel();
    return { accepted: true, httpStatus: response.status };
  }
  if (channel === NotificationChannel.EMAIL) {
    if (!config.smtp?.host || !config.from || !recipient)
      throw new NotificationDeliveryError("SMTP host, sender and recipient are required");
    const smtp: SMTPTransport.Options = {
      ...config.smtp,
      pool: false,
      connectionTimeout: config.timeoutMs ?? 5000,
      greetingTimeout: config.timeoutMs ?? 5000,
      socketTimeout: config.timeoutMs ?? 5000,
    };
    const transport = createTransport(smtp);
    let abort: () => void = () => {};
    try {
      const result = await Promise.race([
        transport.sendMail({
          from: config.from,
          to: recipient,
          subject: config.subject || "Anomaly Alert",
          text: message,
          messageId: `<${notificationId}@nest-shield>`,
          disableFileAccess: true,
          disableUrlAccess: true,
        }),
        new Promise<never>((_, reject) => {
          abort = () => {
            transport.close();
            reject(new NotificationDeliveryError("Notification cancelled or timed out", true));
          };
          signal.addEventListener("abort", abort, { once: true });
          if (signal.aborted) abort();
        }),
      ]);
      if (!result.accepted.length || result.rejected.length)
        throw new NotificationDeliveryError("SMTP recipient rejected");
      return { accepted: true, messageId: result.messageId };
    } catch (error) {
      if (error instanceof NotificationDeliveryError) throw error;
      const code = (error as { responseCode?: number }).responseCode;
      throw new NotificationDeliveryError(
        "SMTP delivery failed",
        code !== undefined && code >= 400 && code < 500,
      );
    } finally {
      signal.removeEventListener("abort", abort);
      transport.close();
    }
  }
  if (channel === NotificationChannel.SMS) {
    if (
      !/^AC[0-9a-f]{32}$/i.test(config.accountSid || "") ||
      !config.authToken ||
      !config.from ||
      !recipient
    ) {
      throw new NotificationDeliveryError(
        "Twilio account, token, sender and recipient are required",
      );
    }
    const endpoint = `${(config.baseUrl || "https://api.twilio.com").replace(/\/$/, "")}/2010-04-01/Accounts/${config.accountSid}/Messages.json`;
    const response = await post(
      endpoint,
      new URLSearchParams({ From: config.from, To: recipient, Body: message }).toString(),
      {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`,
      },
      signal,
    );
    let result: { sid?: string; status?: string; error_code?: number };
    try {
      result = JSON.parse(await readAcknowledgement(response));
    } catch {
      throw new NotificationDeliveryError("Invalid SMS acknowledgement");
    }
    if (
      !result.sid ||
      result.error_code ||
      !["accepted", "queued", "sending", "sent", "delivered"].includes(result.status || "")
    ) {
      throw new NotificationDeliveryError("SMS provider rejected notification");
    }
    return { accepted: true, messageId: result.sid, providerStatus: result.status };
  }
  throw new NotificationDeliveryError("Unsupported notification channel");
}
