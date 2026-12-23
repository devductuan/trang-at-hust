import "server-only";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

/** Name of the single DynamoDB table holding settings and messages. */
export function getTableName(): string {
  const table = process.env.DYNAMODB_TABLE?.trim();
  if (!table) {
    throw new Error(
      "DYNAMODB_TABLE is not set. Copy .env.example to .env and set DYNAMODB_TABLE.",
    );
  }
  return table;
}

let docClient: DynamoDBDocumentClient | undefined;

/** Lazily-created, process-wide DynamoDB document client. */
export function getDocClient(): DynamoDBDocumentClient {
  if (!docClient) {
    const endpoint = process.env.DYNAMODB_ENDPOINT?.trim() || undefined;
    const client = new DynamoDBClient({
      region: process.env.AWS_REGION?.trim() || "ap-southeast-1",
      ...(endpoint ? { endpoint } : {}),
    });
    docClient = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  return docClient;
}
