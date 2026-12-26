import type { ShieldDatabase } from "./journal.js";
import { identity, positive } from "./window.js";
export class DeadLetters {
  constructor(private readonly db: ShieldDatabase) {}
  list(limit = 50) {
    return this.db
      .prepare(
        "SELECT id,attempts,due FROM shield_outbox WHERE state='dead' ORDER BY due,id LIMIT ?",
      )
      .all(Math.min(1000, positive(limit, "limit")));
  }
  requeue(id: string) {
    return (
      this.db
        .prepare(
          "UPDATE shield_outbox SET owner=NULL,due=?,attempts=0,state='pending' WHERE state='dead' AND id=?",
        )
        .run(Date.now(), identity(id)).changes === 1
    );
  }
}
