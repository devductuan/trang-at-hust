// Creates the DynamoDB table if it does not exist. Safe to re-run.
// Usage: node scripts/create-table.mjs   (or: npm run db:create)
import {
  CreateTableCommand,
  DescribeTableCommand,
  DescribeTimeToLiveCommand,
  UpdateTimeToLiveCommand,
  waitUntilTableExists,
} from "@aws-sdk/client-dynamodb";
import { createClients, handleError } from "./lib/client.mjs";

const { config, client } = createClients();

/** Rate-limit counters carry `expires_at`; TTL lets DynamoDB delete them automatically. */
async function ensureTtl() {
  const { TimeToLiveDescription: ttl } = await client.send(new DescribeTimeToLiveCommand({ TableName: config.table }));
  if (ttl?.TimeToLiveStatus === "ENABLED" || ttl?.TimeToLiveStatus === "ENABLING") {
    console.log(`✔ TTL on "${ttl.AttributeName}" is ${ttl.TimeToLiveStatus.toLowerCase()}.`);
    return;
  }
  await client.send(
    new UpdateTimeToLiveCommand({
      TableName: config.table,
      TimeToLiveSpecification: { AttributeName: "expires_at", Enabled: true },
    }),
  );
  console.log('✔ Enabled TTL on "expires_at" (expired rate-limit counters are deleted automatically).');
}

try {
  try {
    await client.send(new DescribeTableCommand({ TableName: config.table }));
    console.log(`✔ Table "${config.table}" already exists.`);
    await ensureTtl();
    process.exit(0);
  } catch (err) {
    if (err?.name !== "ResourceNotFoundException") throw err;
  }

  console.log(`Creating table "${config.table}"…`);
  await client.send(
    new CreateTableCommand({
      TableName: config.table,
      AttributeDefinitions: [{ AttributeName: "pk", AttributeType: "S" }],
      KeySchema: [{ AttributeName: "pk", KeyType: "HASH" }],
      BillingMode: "PAY_PER_REQUEST",
    }),
  );
  await waitUntilTableExists({ client, maxWaitTime: 120 }, { TableName: config.table });
  console.log(`✔ Table "${config.table}" is active.`);
  await ensureTtl();
} catch (err) {
  handleError(err, config);
}
