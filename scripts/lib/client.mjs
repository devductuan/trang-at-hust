// Shared setup for the db:* scripts: env loading, config validation, client creation.
// Reads the same variables as the Next.js app (see .env.example).
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import dotenv from "dotenv";

// .env.local wins over .env (dotenv never overrides already-set variables).
for (const file of [".env.local", ".env"]) {
  const path = resolve(process.cwd(), file);
  if (existsSync(path)) dotenv.config({ path, quiet: true });
}

/** Prints an error and exits with a non-zero code. */
export function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

export function loadConfig() {
  const table = process.env.DYNAMODB_TABLE?.trim();
  if (!table) {
    fail("Missing environment variable DYNAMODB_TABLE. Copy .env.example to .env and set it.");
  }
  return {
    table,
    region: process.env.AWS_REGION?.trim() || "ap-southeast-1",
    endpoint: process.env.DYNAMODB_ENDPOINT?.trim() || undefined,
  };
}

export function createClients(config = loadConfig()) {
  const client = new DynamoDBClient({
    region: config.region,
    ...(config.endpoint ? { endpoint: config.endpoint } : {}),
  });
  const doc = DynamoDBDocumentClient.from(client, {
    marshallOptions: { removeUndefinedValues: true },
  });
  return { config, client, doc };
}

/** Turns SDK/network errors into a readable message and exits non-zero. */
export function handleError(err, config) {
  const where = config?.endpoint ? `DynamoDB at ${config.endpoint}` : `DynamoDB in ${config?.region}`;
  const code = err?.name || err?.code || "Error";
  const codes = [err?.code, err?.cause?.code, ...(err?.errors ?? []).map((e) => e?.code)];
  if (codes.some((c) => c === "ECONNREFUSED" || c === "ENOTFOUND" || c === "EHOSTUNREACH")) {
    fail(`Could not reach ${where}. Is it running? (try: docker compose up -d)`);
  }
  if (code === "CredentialsProviderError") {
    fail("No AWS credentials found. Set AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY or AWS_PROFILE.");
  }
  fail(`${code}: ${err?.message ?? err} (${where})`);
}
