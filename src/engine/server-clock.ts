import type { AtomicState } from "./reservation.js";
export async function serverClock(state: AtomicState, clock = () => performance.now()) {
  const start = clock();
  const server = await state.update("clock", ["time"], (_, now) => ({ result: now }));
  const end = clock(),
    uncertainty = (end - start) / 2;
  if (!Number.isFinite(uncertainty) || uncertainty < 0) throw new Error("Invalid time sample");
  return { uncertainty, now: () => Math.floor(server + uncertainty + clock() - end) };
}
