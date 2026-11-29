import assert from "node:assert/strict";
import test from "node:test";
import { readerCredential } from "../features/auth/constants.ts";

test("SSR selects only the active credential and accepts pre-upgrade sessions", () => {
  const id = "s2." + "1".repeat(32);
  const older = "s2." + "2".repeat(32);
  const cookies = new Map([["__Host-wtf_session", { value: "legacy" }]]);
  assert.equal(readerCredential(cookies).token, "legacy");
  cookies.set("__Host-wtf_current", { value: id });
  cookies.set("__Host-wtf_credential_" + older, { value: "old" });
  assert.equal(readerCredential(cookies), undefined);
  cookies.set("__Host-wtf_credential_" + id, { value: "active" });
  assert.deepEqual(readerCredential(cookies), { token: "active", session: id });
  cookies.set("__Host-wtf_current", { value: "invalid" });
  assert.equal(readerCredential(cookies), undefined);
});
