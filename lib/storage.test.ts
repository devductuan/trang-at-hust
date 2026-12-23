import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteUploadByUrl, keyFromUrl, putUpload, urlForKey } from "./storage";

const s3 = mockClient(S3Client);
const key = "uploads/messages/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01.jpg";

beforeEach(() => {
  s3.reset();
  vi.stubEnv("S3_BUCKET", "bucket");
  vi.stubEnv("S3_PUBLIC_BASE_URL", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe("urls", () => {
  it("uses the /media proxy by default and a public base URL when configured", () => {
    expect(urlForKey(key)).toBe(`/media/${key}`);
    vi.stubEnv("S3_PUBLIC_BASE_URL", "https://cdn.example.com/");
    expect(urlForKey(key)).toBe(`https://cdn.example.com/${key}`);
    expect(keyFromUrl(`https://cdn.example.com/${key}`)).toBe(key);
  });

  it("only maps URLs this app produced back to keys", () => {
    expect(keyFromUrl(`/media/${key}`)).toBe(key);
    expect(keyFromUrl("https://picsum.photos/x.jpg")).toBeNull();
    expect(keyFromUrl("/media/../secret")).toBeNull();
    expect(keyFromUrl("")).toBeNull();
  });
});

describe("putUpload", () => {
  it("stores under uploads/<scope>/<uuid>.<ext> with the sniffed content type", async () => {
    s3.on(PutObjectCommand).resolves({});
    const { key: k, url } = await putUpload(new Uint8Array([1]), "image/png", "site");
    expect(k).toMatch(/^uploads\/site\/[0-9a-f-]{36}\.png$/);
    expect(url).toBe(`/media/${k}`);
    const input = s3.commandCalls(PutObjectCommand)[0].args[0].input;
    expect(input).toMatchObject({ Bucket: "bucket", Key: k, ContentType: "image/png" });
  });
});

describe("deleteUploadByUrl", () => {
  it("deletes app uploads and ignores external links", async () => {
    s3.on(DeleteObjectCommand).resolves({});
    await deleteUploadByUrl("https://picsum.photos/x.jpg");
    await deleteUploadByUrl(undefined);
    expect(s3.commandCalls(DeleteObjectCommand)).toHaveLength(0);
    await deleteUploadByUrl(`/media/${key}`);
    expect(s3.commandCalls(DeleteObjectCommand)[0].args[0].input).toEqual({ Bucket: "bucket", Key: key });
  });

  it("never throws", async () => {
    s3.on(DeleteObjectCommand).rejects(new Error("denied"));
    await expect(deleteUploadByUrl(`/media/${key}`)).resolves.toBeUndefined();
  });
});
