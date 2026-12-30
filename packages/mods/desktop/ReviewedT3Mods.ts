import {
  simpleSidebar as sidebar,
  agentInbox as inbox,
  browserElementPicker as picker,
} from "./PackagedT3.ts";
import { T3_GUEST_PREVIEW_CAPABILITY } from "./previewCapability.ts";
import pickerV1 from "./reviewed-t3/browser-element-picker-v1.json" with { type: "json" };
import previousInbox from "./reviewed-t3/inbox-v1.json" with { type: "json" };
import inboxV2 from "./reviewed-t3/inbox-v2.json" with { type: "json" };
import inboxV3 from "./reviewed-t3/inbox-v3.json" with { type: "json" };
import previousSidebar from "./reviewed-t3/simple-sidebar-v1.json" with { type: "json" };
import sidebarV2 from "./reviewed-t3/simple-sidebar-v2.json" with { type: "json" };
import sidebarV3 from "./reviewed-t3/simple-sidebar-v3.json" with { type: "json" };
import sidebarV4 from "./reviewed-t3/simple-sidebar-v4.json" with { type: "json" };
import sidebarV5 from "./reviewed-t3/simple-sidebar-v5.json" with { type: "json" };
import sidebarV6 from "./reviewed-t3/simple-sidebar-v6.json" with { type: "json" };
import sidebarV7 from "./reviewed-t3/simple-sidebar-v7.json" with { type: "json" };
import sidebarV8 from "./reviewed-t3/simple-sidebar-v8.json" with { type: "json" };
import { sourcePackages } from "./sourcePackages.ts";

const previousSidebarId =
  "4a3008eb62bf76e4f0ca95a1c4abf3e26062bbca679b81e6251fa34243dca5e6";
const sidebarV3Id =
  "3dad47ac443b0444f35c45e2302421cedbfd9d9eb905e0ac316e413db911058a";
const sidebarV4Id =
  "ae2616955742685b8c1e6b2f76efc7a8b5b2cf3fdcd23899cdd4a98995da1434";
const sidebarV5Id =
  "6afcb261248ac0e5a4338a2bac37258a489d715cd6595dd61d423e4d61d600ad";
const sidebarV6Id =
  "24e1274390c094a7db7a6eb95ba3ca67735a281471f3ee89b9f4ea7cce0e3c91";
const sidebarV7Id =
  "623903d11baca80b1fc1acdb049c0db9ea7070af897854a8fe101dc93b21bd32";
const sidebarV8Id =
  "b7aff61ae760dd7f48dd74d313e4b6fafa6a615e53dbf4de93a029f6ef1b1a35";
const sidebarId = sourcePackages["simple-sidebar"].patchId;
const sidebarV2Id =
  "878d7507a9f958ad1d98c7b4e3b11baba91004f1d6bf306e889c6f1b3c44d60e";

const pickerV1Id =
  "3adcd452d74a45e6d3a9bb069ca6b8f90212ecf4aa179420bcd1d485d41e38f6";
const pickerId = sourcePackages["browser-element-picker"].patchId;
const inboxV3Id =
  "37a7b7b552b864251388300755d495f8671b76d1e678b359936ad3fa1272a343";
const inboxV2Id =
  "a4122f8d558fa30dbdc1ab822c26e81aaf8f19d029a7fdc7dd5e1943cbdfe5e0";
const inboxId = sourcePackages["agent-inbox"].patchId;
const previousInboxId =
  "dc35d30fe5ef2fc18b3c6039b8ca224edc5ae21f58c09d5cc1add6c3829aba2b";
export const reviewedRevisions = [
  {
    current: sidebar,
    id: sidebarId,
    previous: [
      { id: sidebarV8Id, payload: sidebarV8 },
      { id: sidebarV7Id, payload: sidebarV7 },
      { id: sidebarV6Id, payload: sidebarV6 },
      { id: sidebarV5Id, payload: sidebarV5 },
      { id: sidebarV4Id, payload: sidebarV4 },
      { id: sidebarV3Id, payload: sidebarV3 },
      { id: sidebarV2Id, payload: sidebarV2 },
      { id: previousSidebarId, payload: previousSidebar },
    ],
  },
  {
    current: picker,
    id: pickerId,
    previous: [{ id: pickerV1Id, payload: pickerV1 }],
  },
  {
    current: inbox,
    id: inboxId,
    previous: [
      { id: inboxV3Id, payload: inboxV3 },
      { id: inboxV2Id, payload: inboxV2 },
      { id: previousInboxId, payload: previousInbox },
    ],
  },
];

export function reviewedRevision(patch: string) {
  return reviewedRevisions.find(
    ({ current, previous }) =>
      current.patch === patch ||
      previous.some(({ payload }) => payload.patch === patch),
  );
}

// Sidebar and Inbox supersede the snapshot in BuilderIO/agent-native@49ec10287caa7ebaaea593bb4ee27a5d447a917e
// community-mods/t3/manifest.json. Trust the reviewed SHA-256 of base + patch,
// never a display name or a digest derived from the payload at runtime.
export const reviewedT3Mods = new Map<
  string,
  {
    name: string;
    payload: unknown;
    capability?: string;
  }
>([
  [sidebarId, { name: sidebar.name, payload: sidebar }],
  [
    pickerId,
    {
      name: picker.name,
      payload: picker,
      capability: T3_GUEST_PREVIEW_CAPABILITY,
    },
  ],
  [inboxId, { name: inbox.name, payload: inbox }],
]);
