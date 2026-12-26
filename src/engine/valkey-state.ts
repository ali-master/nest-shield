import { RedisState } from "../distributed/state.js";
import type { ScriptClient } from "../distributed/state.js";
export async function valkeyState(
  client: ScriptClient & { info(section: string): Promise<string> },
  namespace: string,
) {
  if (!/^valkey_version:/m.test(await client.info("server"))) throw new Error("Expected Valkey");
  const state = new RedisState(client, namespace);
  await state.update("probe", [crypto.randomUUID()], () => ({ result: true, writes: [null] }));
  return state;
}
