// Seeds the table with default settings and sample messages. Safe to re-run.
// Usage: node scripts/seed.mjs [--force]   (or: npm run db:seed [-- --force])
//   --force  also overwrite an existing admin:settings item (otherwise admin edits are kept)
import { BatchWriteCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { createClients, handleError } from "./lib/client.mjs";
import { messageItem, seedMessages, seedSettings, SETTINGS_KEY } from "./seed-data.mjs";

const force = process.argv.includes("--force");
const { config, doc } = createClients();

try {
  // Settings: create once; keep admin edits unless --force.
  try {
    await doc.send(
      new PutCommand({
        TableName: config.table,
        Item: { pk: SETTINGS_KEY, ...seedSettings, updated_at: new Date().toISOString() },
        ...(force ? {} : { ConditionExpression: "attribute_not_exists(pk)" }),
      }),
    );
    console.log(force ? "✔ Settings overwritten (--force)." : "✔ Settings created.");
  } catch (err) {
    if (err?.name !== "ConditionalCheckFailedException") throw err;
    console.log("• Settings already exist — kept as is (use --force to overwrite).");
  }

  // Messages: fixed ids, so this overwrites the same items on every run (BatchWrite max 25).
  for (let i = 0; i < seedMessages.length; i += 25) {
    const chunk = seedMessages.slice(i, i + 25);
    let request = { [config.table]: chunk.map((m) => ({ PutRequest: { Item: messageItem(m) } })) };
    for (let attempt = 0; request && Object.keys(request).length; attempt++) {
      if (attempt > 5) throw new Error("BatchWrite kept returning unprocessed items.");
      const res = await doc.send(new BatchWriteCommand({ RequestItems: request }));
      request = res.UnprocessedItems;
    }
  }
  const drafts = seedMessages.filter((m) => m.status === "draft").length;
  console.log(`✔ ${seedMessages.length} sample messages written to "${config.table}" (${drafts} awaiting review).`);
} catch (err) {
  if (err?.name === "ResourceNotFoundException") {
    console.error(`\n✖ Table "${config.table}" does not exist. Run: npm run db:create\n`);
    process.exit(1);
  }
  handleError(err, config);
}
