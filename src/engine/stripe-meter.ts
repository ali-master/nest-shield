import { positive, identity } from "./window.js";
interface StripeMeter {
  billing: {
    meterEvents: {
      create(params: {
        event_name: string;
        identifier: string;
        payload: Record<string, string>;
      }): Promise<unknown>;
    };
  };
}
export function meterUsage(
  client: StripeMeter,
  event: string,
  customer: string,
  id: string,
  units: number,
) {
  return client.billing.meterEvents.create({
    event_name: identity(event),
    identifier: identity(id),
    payload: { stripe_customer_id: identity(customer), value: String(positive(units, "units")) },
  });
}
export function subscriptionChange(event: { type: string; id: string; data: { object: unknown } }) {
  if (!["created", "updated", "deleted"].some((t) => event.type === `customer.subscription.${t}`))
    return;
  const s = event.data.object as { id: string; status: string; customer: string };
  return {
    event: identity(event.id),
    subscription: identity(s.id),
    customer: identity(s.customer),
    status: identity(s.status),
    active:
      event.type !== "customer.subscription.deleted" && ["active", "trialing"].includes(s.status),
  };
}
