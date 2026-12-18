import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "./config.js";

test("Gmail SMTP settings default to Gmail's TLS endpoint", () => {
  assert.equal(config.smtpHost, "smtp.gmail.com");
  assert.equal(config.smtpPort, 465);
});
