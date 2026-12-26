import { Reservations } from "./reservation.js";
export type Receipt = Awaited<ReturnType<Reservations["reserve"]>>;
export class SettledReservations extends Reservations {
  refund(receipt: Receipt) {
    return this.commit(receipt, 0);
  }
  commit({ keys, token }: Receipt, actual: number) {
    return this.state.update("holds", keys, (values, now) => ({
      result: actual,
      writes: values.map((value) => {
        const row = value as import("./reservation.js").Balance | undefined;
        const hold = row?.holds.find((h) => h.token === token);
        if (!row || !hold || hold.expiry <= now || hold.count !== keys.length)
          throw new Error("Invalid or expired receipt");
        if (!Number.isSafeInteger(actual) || actual < 0 || actual > hold.units)
          throw new RangeError("Invalid consumption");
        row.used -= hold.units - actual;
        row.holds.splice(row.holds.indexOf(hold), 1);
        return { value: row, until: row.until };
      }),
    }));
  }
}
