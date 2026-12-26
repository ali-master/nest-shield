import { identity } from "./window.js";
export function controlEvidence(
  controls: string[],
  events: { control: string; at: number; artifact: string; passed: boolean }[],
  from: number,
  to: number,
) {
  if (
    ![from, to].every(Number.isSafeInteger) ||
    from >= to ||
    new Set(controls).size !== controls.length
  )
    throw new Error("Invalid review");
  return JSON.stringify({
    from,
    to,
    controls: controls.map((id) => {
      const evidence = events
        .filter((e) => e.control === id && e.at >= from && e.at < to)
        .map((e) => ({ at: e.at, artifact: identity(e.artifact), passed: e.passed === true }))
        .sort((a, b) => a.at - b.at);
      return {
        id: identity(id),
        status: !evidence.length ? "missing" : evidence.every((e) => e.passed) ? "pass" : "fail",
        evidence,
      };
    }),
  });
}
