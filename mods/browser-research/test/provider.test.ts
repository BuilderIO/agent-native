import * as NodeAssert from "node:assert/strict";
import * as NodeTest from "node:test";

import {
  GLOBAL_PROVIDER_KEY,
  MAX_NATIVE_TEXT_CHARS,
  NATIVE_HOST_NAME,
  OFFLINE_REPLY_PROVIDER,
  createGuardedReplyProvider,
  createNativeMessagingProvider,
  registerResearchReplyProvider,
  resolveResearchReplyProvider,
  type NativeMessagingTransport,
  type ResearchReplyProvider,
} from "../src/integration/index.ts";
import { required } from "../src/shared/required.ts";
import type { NativeHostRequest } from "../src/shared/types.ts";

const CONFIRMED_AT = "2026-12-17T00:00:00.000Z";

NodeTest.afterEach(() => {
  registerResearchReplyProvider(null);
  delete (globalThis as Record<string, unknown>)[GLOBAL_PROVIDER_KEY];
});

void NodeTest.describe(
  "injectable reply provider and opt-in nativeMessaging provider",
  () => {
    void NodeTest.it("offline provider never fakes AI replies", async () => {
      const status = await OFFLINE_REPLY_PROVIDER.getStatus();
      NodeAssert.equal(status.connected, false);
      const sel = await OFFLINE_REPLY_PROVIDER.requestSelectionReply({
        kind: "selection",
        text: "@Claude test",
        userConfirmedAt: CONFIRMED_AT,
      });
      NodeAssert.equal(sel.status, "unavailable");
    });

    void NodeTest.it(
      "supports explicit Desktop provider injection and enforces guardrails",
      async () => {
        let innerCalls = 0;
        const custom: ResearchReplyProvider = {
          id: "desktop-injected",
          label: "Agent-Native Desktop",
          async getStatus() {
            return {
              available: true,
              connected: true,
              label: "Agent-Native Desktop",
              detail: "Injected test adapter",
              capabilities: { selection: true, summary: true, organize: true },
            };
          },
          async requestSelectionReply(req) {
            innerCalls += 1;
            return {
              status: "ok",
              value: { text: `Echo: ${req.text}`, sourceLabel: "Desktop" },
            };
          },
          async requestWorkspaceSummary(req) {
            innerCalls += 1;
            return {
              status: "ok",
              value: { text: `Summary: ${req.text}`, sourceLabel: "Desktop" },
            };
          },
          async requestTabOrganization() {
            innerCalls += 1;
            return {
              status: "ok",
              value: {
                rawText: JSON.stringify([
                  { name: "Bad", keys: ["t1", "t999"] },
                ]),
                plan: { groups: [], ungroupedKeys: [] },
                sourceLabel: "Desktop",
              },
            };
          },
        };

        registerResearchReplyProvider(createGuardedReplyProvider(custom));
        const resolved = resolveResearchReplyProvider();
        NodeAssert.equal(resolved.id, "desktop-injected");

        const unconfirmed = await resolved.requestSelectionReply({
          kind: "selection",
          text: "@Claude hello",
          userConfirmedAt: "",
        });
        NodeAssert.equal(unconfirmed.status, "declined");
        NodeAssert.equal(innerCalls, 0);

        const oversize = await resolved.requestSelectionReply({
          kind: "selection",
          text: "x".repeat(MAX_NATIVE_TEXT_CHARS + 1),
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(oversize.status, "error");
        NodeAssert.equal(innerCalls, 0);

        const ok = await resolved.requestSelectionReply({
          kind: "selection",
          text: "@Claude check this",
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(ok.status, "ok");
        NodeAssert.equal(innerCalls, 1);

        const badOrg = await resolved.requestTabOrganization({
          kind: "organize",
          tabs: [
            { key: "t1", title: "Tab One" },
            { key: "t2", title: "Tab Two" },
          ],
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(badOrg.status, "error");
      },
    );

    void NodeTest.it(
      "nativeMessaging provider never probes before explicit connect and uses exact wire protocol",
      async () => {
        let permissionGranted = false;
        let optIn = false;
        const sent: { hostName: string; payload: NativeHostRequest }[] = [];

        const transport: NativeMessagingTransport = {
          async hasNativeMessagingPermission() {
            return permissionGranted;
          },
          async requestNativeMessagingPermission() {
            permissionGranted = true;
            return true;
          },
          async removeNativeMessagingPermission() {
            permissionGranted = false;
            return true;
          },
          async sendNativeMessage(hostName, payload) {
            sent.push({ hostName, payload });
            if (payload.kind === "status") {
              return { ok: true, text: "Claude Code ready" };
            }
            if (payload.kind === "organize") {
              return {
                ok: true,
                text: JSON.stringify([
                  { name: "Research", keys: ["t1", "t2"] },
                ]),
              };
            }
            return { ok: true, text: `Reply for ${payload.kind}` };
          },
        };

        const provider = createNativeMessagingProvider({
          transport,
          readOptIn: async () => optIn,
          writeOptIn: async (enabled) => {
            optIn = enabled;
          },
        });

        const initial = await provider.getStatus();
        NodeAssert.equal(initial.connected, false);
        NodeAssert.equal(sent.length, 0);

        const preConnect = await provider.requestSelectionReply({
          kind: "selection",
          text: "@Claude hi",
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(preConnect.status, "unavailable");
        NodeAssert.equal(sent.length, 0);

        const connected = await required(provider.connect)();
        NodeAssert.equal(connected.status, "ok");
        NodeAssert.equal(sent.length, 1);
        NodeAssert.deepEqual(sent[0], {
          hostName: NATIVE_HOST_NAME,
          payload: { version: 1, kind: "status", text: "" },
        });

        const sel = await provider.requestSelectionReply({
          kind: "selection",
          text: "@Claude explain MV3 activeTab",
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(sel.status, "ok");
        NodeAssert.deepEqual(sent[1], {
          hostName: NATIVE_HOST_NAME,
          payload: {
            version: 1,
            kind: "selection",
            text: "@Claude explain MV3 activeTab",
          },
        });

        const org = await provider.requestTabOrganization({
          kind: "organize",
          tabs: [
            { key: "t1", title: "Zen Docs" },
            { key: "t2", title: "Brave Docs" },
            { key: "t3", title: "Cooking Recipe" },
          ],
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(org.status, "ok");
        NodeAssert.deepEqual(sent[2], {
          hostName: NATIVE_HOST_NAME,
          payload: {
            version: 1,
            kind: "organize",
            text: JSON.stringify([
              { key: "t1", title: "Zen Docs" },
              { key: "t2", title: "Brave Docs" },
              { key: "t3", title: "Cooking Recipe" },
            ]),
          },
        });
        NodeAssert.equal(org.value.plan.groups.length, 1);
        NodeAssert.deepEqual(org.value.plan.ungroupedKeys, ["t3"]);

        const afterDisconnect = await required(provider.disconnect)();
        NodeAssert.equal(afterDisconnect.connected, false);
        NodeAssert.equal(optIn, false);
        const postDisconnect = await provider.requestWorkspaceSummary({
          kind: "summary",
          text: "@Claude summarize",
          userConfirmedAt: CONFIRMED_AT,
        });
        NodeAssert.equal(postDisconnect.status, "unavailable");
        NodeAssert.equal(sent.length, 3);
      },
    );

    void NodeTest.it(
      "falls back honestly when browser declines permission or native host is uninstalled",
      async () => {
        let optIn = false;
        let probeCount = 0;

        const declinedProvider = createNativeMessagingProvider({
          transport: {
            async hasNativeMessagingPermission() {
              return false;
            },
            async requestNativeMessagingPermission() {
              return false;
            },
            async removeNativeMessagingPermission() {
              return true;
            },
            async sendNativeMessage() {
              probeCount += 1;
              return { ok: true, text: "" };
            },
          },
          readOptIn: async () => optIn,
          writeOptIn: async (enabled) => {
            optIn = enabled;
          },
        });

        const declined = await required(declinedProvider.connect)();
        NodeAssert.equal(declined.status, "declined");
        NodeAssert.equal(probeCount, 0);

        const missingHostProvider = createNativeMessagingProvider({
          transport: {
            async hasNativeMessagingPermission() {
              return true;
            },
            async requestNativeMessagingPermission() {
              return true;
            },
            async removeNativeMessagingPermission() {
              return true;
            },
            async sendNativeMessage() {
              throw new Error("Specified native messaging host not found.");
            },
          },
          readOptIn: async () => optIn,
          writeOptIn: async (enabled) => {
            optIn = enabled;
          },
        });

        const missing = await required(missingHostProvider.connect)();
        NodeAssert.equal(missing.status, "unavailable");
        NodeAssert.match(missing.reason, /Copy for Desktop/i);
        NodeAssert.equal(optIn, false);
      },
    );
  },
);
