import { request } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { chmod, writeFile } from "node:fs/promises";

const origin = "http://127.0.0.1:9444";
const client = await request.newContext({ baseURL: origin, extraHTTPHeaders: { Origin: origin, Referer: origin + "/sign-in", "X-Agent-Native-CSRF": "1" } });
const input = { email: "dense-" + randomUUID() + "@example.test", password: randomUUID() };
try {
  for (const operation of ["register", "login"]) {
    const response = await client.post("/_agent-native/auth/" + operation, { data: input });
    if (!response.ok()) throw new Error(operation + " HTTP " + response.status());
  }
  const session = await client.get("/_agent-native/auth/session");
  if (!session.ok() || !JSON.stringify(await session.json()).includes(input.email)) throw new Error("Expected authenticated ephemeral user session");
  const path = process.env.DENSE_STATE!;
  const state = await client.storageState();
  await writeFile(path, JSON.stringify(state), { mode: 0o600 });
  console.log("Verified signed-in disposable identity");
} finally { await client.dispose(); }
