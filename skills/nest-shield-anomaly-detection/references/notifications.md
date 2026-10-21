# Notification delivery

## Setup and supported transports

Import AnomalyDetectionModule in the host module, then inject `AlertingService` as a runtime class from `@usex/nest-shield/anomaly-detection`. Configure it once after module initialization and add an enabled matching alert rule. The advanced detector invokes processAnomaly for detected anomalies; direct callers can await it too. No destinations are enabled by default.

```typescript
import { AlertingService, NotificationChannel, AlertPriority } from "@usex/nest-shield/anomaly-detection";

export function configureAlerts(alerts: AlertingService, webhookUrl: string): void {
  alerts.configure({
    channels: [{
      type: NotificationChannel.WEBHOOK,
      enabled: true,
      config: { url: webhookUrl, timeoutMs: 5000, maxRetries: 0 },
    }],
  });
  alerts.addAlertRule({
    id: "latency-critical", name: "Critical latency", description: "Notify on high latency anomalies",
    enabled: true, conditions: [], severity: "critical", priority: AlertPriority.P1,
    notificationChannels: [NotificationChannel.WEBHOOK], suppressionRules: [],
    autoResolve: false, autoResolveTimeout: 0,
    metadata: { metricPatterns: ["^api\\.latency_ms$"], severityThreshold: "high" },
  });
}
```

Alert rule matching uses metadata filters, not the conditions time-window aggregation array. Match metric patterns to the anomaly's actual `context.metric`. Unmatched anomalies do not consume alert rate budget. The first matching enabled rule wins; this is not a rule fan-out engine.

Each channel has `{ type, enabled: true, config }`:

| Channel | Config | Transport and acceptance |
| --- | --- | --- |
| LOG | No destination | Local warning log |
| WEBHOOK | `url`, optional `headers` | HTTP POST JSON, requires 2xx |
| SLACK | `webhook`, optional `headers` | HTTP POST `{ text }`, requires 2xx and body `ok` |
| EMAIL | `smtp: { host, port?, secure?, auth?, ...SMTPOptions }`, `from`, `recipients: string[]`, optional `subject` | SMTP through Nodemailer; each recipient sent separately, requires SMTP acceptance |
| SMS | `accountSid`, `authToken`, `from`, `phoneNumbers: string[]`, optional `baseUrl` | Twilio form POST to `/2010-04-01/Accounts/{accountSid}/Messages.json`; requires successful JSON acknowledgement with message SID and a non-failure status |

SMS defaults to `https://api.twilio.com`. `baseUrl` is an operator-controlled Twilio-compatible endpoint (also useful for local testing); it is not a generic SMS gateway adapter. SMTP credentials belong in the host's secret/config provider. Use TLS appropriate to the SMTP server; disabling TLS is only appropriate for an isolated local fixture. No SMTP or Twilio SDK singleton is required from the host; Nodemailer is a package dependency.

TEAMS, DISCORD, PAGERDUTY, OPSGENIE and JIRA enum values have no built-in transport. Enabling one produces a FAILED record, never a false SENT record. Use an application-owned integration or an appropriate generic webhook contract instead of assuming enum membership means delivery support.

## Payload and destination safety

Webhook JSON contains `{ id, alertId, createdAt, anomaly }`; id is the notification ID. It intentionally excludes the alert rule, configured channels and notification history. Anomaly data/context can contain application metadata: sanitize it before detection if it must not leave the system.

HTTP destinations must be HTTP(S), without URL-embedded credentials. Redirects are rejected, so authorization headers are not forwarded to a redirected host. Addresses and headers are trusted **operator configuration**, not request parameters or publicly writable admin data. Restrict administration and outbound egress; the transport does not implement a private-network allowlist. HTTP is supported for local/internal receivers; use HTTPS for external services.

Provider error bodies, SMTP errors and destination URLs are not copied into failure logs/metadata. Slack/SMS acknowledgement bodies are limited to 16 KiB. Webhook response bodies are discarded after checking status.

## Timeout, retries and state

Common channel config:

- `timeoutMs`: 5000 default; integer 1–60000. One attempt's total HTTP/SMTP timeout. SMTP connection/greeting/socket limits are also set.
- `maxRetries`: 0 default; integer 0–5. This is retries **after** the first attempt.
- `retryDelayMs`: 250 default; integer 0–60000. Linear backoff multiplied by retry number.

HTTP 429/5xx and network/timeout errors can retry when enabled. HTTP 4xx other than 429, invalid/missing config, unsupported channels, invalid Slack/SMS acknowledgements and SMTP permanent rejection fail without retry. SMTP 4xx responses can retry. No durable retry queue or automatic retry after restart is provided; long Retry-After scheduling is not implemented.

Retries may duplicate messages when a provider accepted the request but its response was lost. Webhooks receive a stable `Idempotency-Key` and SMTP uses a stable Message-ID across retries; receivers still need deduplication. Neither Slack nor SMS is promised exactly-once delivery. Keep retries off unless the application's duplicate-message policy accepts the tradeoff.

A notification starts PENDING, may become RETRYING, and ends SENT or FAILED. `sentAt` remains 0 on failure. `retryCount` counts actual additional attempts. Metadata records accepted/messageId/providerStatus/httpStatus where available, or a redacted error. SENT means provider/SMTP acceptance; DELIVERED is not fabricated. Inbox, spam filtering, carrier delivery and Twilio status callbacks require independent downstream verification.

## Recipients, escalation and cancellation

Initial channel selection uses rule.notificationChannels when nonempty, otherwise the first escalation level. Email/SMS recipient contacts from an escalation level override that channel's configured recipients; empty levels use recipients/phoneNumbers. Each distinct recipient gets a separate record so partial acceptance stays visible. Disabled/unconfigured channels do not send; an enabled channel with missing required configuration produces a failure record.

Additional escalation levels run only for an enabled policy. Delays are in minutes **from the previous level**, and stopEscalation prevents later levels. Acknowledgement/resolution cancels scheduled escalation and in-flight attempts. Module destruction does the same and refuses new anomalies. Cancelled network activity may already have been accepted remotely; cancellation is not a recall mechanism.

Alert history and pending work are process-local. There is no durable outbox, cross-replica deduplication, repeat-policy engine, automatic acknowledgement or provider delivery callback handler. Do not represent these configuration fields as implemented.

## Verification and authoritative protocol references

`test/anomaly-detection/alerting.spec.ts` uses real local HTTP and SMTP receivers to verify payloads, transient retries, permanent failures, redirects, timeouts, partial recipients and shutdown. `test/e2e/anomaly.spec.ts` boots each HTTP adapter, trains a detector, detects a spike and observes its webhook at a local receiver. Packed consumers verify module startup on Nest 10/11/12 alongside Shield and Monitoring.

These tests use test credentials and local endpoints; they do not prove a production SMTP account, Slack workspace or Twilio account is configured. Verify those destinations in a separately authorized delivery check.

Protocols: [Nodemailer SMTP](https://nodemailer.com/smtp), [Slack incoming webhooks](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/), [Twilio Messages resource](https://www.twilio.com/docs/messaging/api/message-resource). Provider acceptance and final delivery are separate states; report the state actually observed.
