import { positive, identity } from "./window.js";
export async function consumeOrIsolate<T>(
  message: { id: string; delivery: number; payload: T },
  attempts: number,
  handle: (payload: T) => Promise<void>,
  quarantine: (entry: typeof message, error: unknown) => Promise<void>,
) {
  positive(attempts, "attempts");
  positive(message.delivery, "delivery");
  identity(message.id);
  try {
    await handle(message.payload);
    return "processed";
  } catch (error) {
    if (message.delivery < attempts) throw error;
    await quarantine(message, error);
    return "isolated";
  }
}
