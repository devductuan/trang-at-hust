// Creates the S3 bucket for image uploads if it does not exist. Safe to re-run.
// Usage: node scripts/create-bucket.mjs   (or: npm run s3:create)
// Locally this targets the S3 emulator (S3_ENDPOINT); on AWS it creates a private bucket.
import { CreateBucketCommand, HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { fail } from "./lib/client.mjs"; // also loads .env.local / .env

const bucket = process.env.S3_BUCKET?.trim();
if (!bucket) fail("Missing environment variable S3_BUCKET. Copy .env.example to .env and set it.");

const endpoint = process.env.S3_ENDPOINT?.trim() || undefined;
const region = process.env.S3_REGION?.trim() || process.env.AWS_REGION?.trim() || "ap-southeast-1";
const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
const s3 = new S3Client({
  region,
  ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
  ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
});
const where = endpoint ? `S3 at ${endpoint}` : `S3 in ${region}`;

try {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    console.log(`✔ Bucket "${bucket}" already exists (${where}) — nothing to do.`);
    process.exit(0);
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    if (status === 403) fail(`Bucket "${bucket}" exists but these credentials can't access it (${where}).`);
    if (status !== 404 && err?.name !== "NotFound" && err?.name !== "NoSuchBucket") throw err;
  }
  console.log(`Creating bucket "${bucket}" (${where})…`);
  await s3.send(
    new CreateBucketCommand({
      Bucket: bucket,
      ...(endpoint || region === "us-east-1" ? {} : { CreateBucketConfiguration: { LocationConstraint: region } }),
    }),
  );
  console.log(`✔ Bucket "${bucket}" created. It is private; the app serves images via /media/uploads/…`);
} catch (err) {
  const codes = [err?.code, err?.cause?.code, ...(err?.errors ?? []).map((e) => e?.code)];
  if (codes.some((c) => c === "ECONNREFUSED" || c === "ENOTFOUND")) fail(`Could not reach ${where}. Is it running? (try: docker compose up -d)`);
  fail(`${err?.name ?? "Error"}: ${err?.message ?? err} (${where})`);
}
