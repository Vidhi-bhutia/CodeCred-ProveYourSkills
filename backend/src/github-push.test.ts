import assert from "node:assert/strict";
import { test } from "node:test";
import { validPushSignature } from "./github-push.js";

test("GitHub webhook verification uses the unchanged body and its SHA-256 signature", () => {
  const body = Buffer.from("Hello, World!");
  const secret = "It's a Secret to Everybody";
  const signature =
    "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17";
  assert.equal(validPushSignature(body, secret, signature), true);
  assert.equal(
    validPushSignature(Buffer.from("Hello, world!"), secret, signature),
    false,
  );
  assert.equal(validPushSignature(body, secret, "sha256=123"), false);
  assert.equal(validPushSignature(body, secret), false);
});
