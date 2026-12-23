// Proves on this Mac alone that raw.githubusercontent.com cannot be reached: the name leads only to this Mac on
// IPv4 and IPv6, nothing answers there, and no proxy could fetch it for us. Nothing is sent outside.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lookup } from "node:dns/promises";
import net from "node:net";

const local = new Set(["127.0.0.1", "::1"]);
const text = (cmd, ...args) =>
  execFileSync(cmd, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });

export async function rawHostBlocked(host = "raw.githubusercontent.com") {
  // A proxy resolves names itself, so a hosts entry would not hold there.
  assert(
    !Object.entries(process.env).some(
      ([name, value]) =>
        /^((https?|all)_proxy|npm_config_(https_)?proxy|node_use_env_proxy)$/i.test(
          name,
        ) && value,
    ),
  );
  assert(!/(Enable|Discovery\w*) : 1\b/.test(text("scutil", "--proxy")));
  for (const key of ["proxy", "https-proxy"])
    assert.match(
      text("npm", "config", "get", key).trim(),
      /^(null|undefined)?$/,
    );
  assert(!/proxy/i.test(text("git", "config", "--list", "--name-only")));

  // The system's own answer, which Node, curl, Git and npm all use.
  for (const family of [4, 6]) {
    const found = await lookup(host, { all: true, family });
    assert(found.length > 0 && found.every((a) => local.has(a.address)));
  }
  const cached = [
    ...text("dscacheutil", "-q", "host", "-a", "name", host).matchAll(
      /^ip(?:v6)?_address: (\S+)/gm,
    ),
  ].map((m) => m[1]);
  assert(cached.length > 0 && cached.every((a) => local.has(a)));

  // Nothing answers at the only addresses the name can lead to. The name itself is not used again here.
  for (const address of local) {
    const error = await new Promise((resolve) => {
      const socket = net.connect({ host: address, port: 443 });
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", resolve);
    });
    assert.equal(error?.code, "ECONNREFUSED");
  }
}

if (import.meta.main) {
  let blocked = false;
  try {
    await rawHostBlocked();
    blocked = true;
  } catch {}
  console.log(JSON.stringify({ code: "RAW_HOST_BLOCKED", blocked }));
  process.exitCode = blocked ? 0 : 1;
}
