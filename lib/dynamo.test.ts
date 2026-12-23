import { afterEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "./dynamo";

describe("getTableName", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns the configured table", () => {
    vi.stubEnv("DYNAMODB_TABLE", "my-table");
    expect(getTableName()).toBe("my-table");
  });

  it("throws a clear error when DYNAMODB_TABLE is unset", () => {
    vi.stubEnv("DYNAMODB_TABLE", "");
    expect(() => getTableName()).toThrow(/DYNAMODB_TABLE is not set/);
  });
});
