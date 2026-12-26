import { identity, positive } from "./window.js";
export async function publishLimited<T>(
  rate: { consume(key: string, units: number): unknown },
  topic: string,
  units: number,
  send: () => Promise<T>,
) {
  if ((await rate.consume(identity(topic), positive(units, "units"))) === false)
    throw new Error("Publication denied");
  return send();
}
