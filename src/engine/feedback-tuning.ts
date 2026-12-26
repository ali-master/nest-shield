import { positive } from "./window.js";
export function tuneRecommendation(
  limit: number,
  reviews: readonly ("strict" | "loose" | "ok")[],
  min: number,
  max: number,
) {
  if (positive(min, "min") > positive(max, "max") || positive(limit, "limit") < min || limit > max)
    throw new RangeError("Invalid recommendation");
  let balance = 0;
  for (const review of reviews) {
    if (review === "strict") balance++;
    else if (review === "loose") balance--;
    else if (review !== "ok") throw new Error("Invalid feedback");
  }
  return Math.max(
    min,
    Math.min(max, Math.round(limit * (1 + (0.1 * balance) / Math.max(1, reviews.length)))),
  );
}
