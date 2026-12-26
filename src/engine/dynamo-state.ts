import { SnapshotState } from "./postgres-state.js";
import { identity } from "./window.js";
type Item = Record<string, { S: string }>;
export interface DynamoOperations {
  get(input: {
    TableName: string;
    Key: Item;
    ConsistentRead: true;
  }): Promise<{ Item?: Record<string, { S?: string }> }>;
  put(input: {
    TableName: string;
    Item: Item;
    ConditionExpression: string;
    ExpressionAttributeValues?: Item;
  }): Promise<unknown>;
}
export function dynamoState(
  client: DynamoOperations,
  table: string,
  namespace: string,
  now = Date.now,
) {
  const TableName = identity(table);
  return new SnapshotState(
    {
      async read(key) {
        const { Item } = await client.get({
          TableName,
          Key: { id: { S: key } },
          ConsistentRead: true,
        });
        if (Item && (!Item.rev?.S || !Item.payload?.S)) throw new Error("Invalid snapshot");
        return { version: Item?.rev.S ?? "", data: Item?.payload.S ?? "[]", now: now() };
      },
      async replace(key, version, data) {
        try {
          await client.put({
            TableName,
            Item: { id: { S: key }, rev: { S: crypto.randomUUID() }, payload: { S: data } },
            ConditionExpression: version ? "rev = :rev" : "attribute_not_exists(id)",
            ...(version ? { ExpressionAttributeValues: { ":rev": { S: version } } } : {}),
          });
          return true;
        } catch (e) {
          if ((e as Error).name === "ConditionalCheckFailedException") return false;
          throw e;
        }
      },
    },
    namespace,
  );
}
