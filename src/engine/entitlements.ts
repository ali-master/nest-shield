import { identity } from "./window.js";
export function entitled(
  plans: ReadonlyMap<string, readonly string[]>,
  subscription: { plan: string; active: boolean; until: number },
  feature: string,
  now = Date.now(),
) {
  return (
    subscription.active === true &&
    Number.isSafeInteger(subscription.until) &&
    subscription.until > now &&
    !!plans.get(identity(subscription.plan))?.includes(identity(feature))
  );
}
