import { positive, identity } from "./window.js";
export function trafficHeatmap(
  samples: Iterable<{ route: string; at: number }>,
  end: number,
  widthMs = 60000,
  columns = 12,
) {
  if (
    !Number.isSafeInteger(end) ||
    positive(columns, "columns") > 256 ||
    !Number.isSafeInteger(end - positive(widthMs, "widthMs") * columns)
  )
    throw new RangeError("Invalid heatmap range");
  const start = end - widthMs * columns;
  const rows = new Map<string, number[]>();
  let peak = 0;
  for (const { route, at } of samples) {
    if (!Number.isSafeInteger(at)) throw new TypeError("Invalid timestamp");
    if (at < start || at >= end) continue;
    let row = rows.get(identity(route));
    if (!row) {
      if (rows.size >= 500) throw new RangeError("Too many routes");
      row = Array<number>(columns).fill(0);
      rows.set(route, row);
    }
    const count = ++row[Math.floor((at - start) / widthMs)];
    peak = Math.max(peak, count);
  }
  const headers = Array.from(
    { length: columns },
    (_, i) => `<th scope="col">${start + i * widthMs}</th>`,
  ).join("");
  const body = Array.from(
    rows,
    ([name, row]) =>
      `<tr><th scope="row">${name
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")}</th>${row
        .map(
          (n) =>
            `<td style="color:#111;background:hsl(200 80% ${100 - Math.round((35 * n) / peak)}%)">${
              n
            }</td>`,
        )
        .join("")}</tr>`,
  ).join("");
  return `<table><caption>Requests per ${
    widthMs
  } ms</caption><thead><tr><th>Route / start (ms)</th>${headers}</tr></thead><tbody>${
    body
  }</tbody></table>`;
}
