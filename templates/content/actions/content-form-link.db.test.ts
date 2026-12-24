import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ActionRunContext } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { normalizeHttpTelemetryPath } from "../../../packages/core/src/server/http-response-telemetry.js";
import { clipEmbedBlockRaw } from "../shared/clip-embed-block.js";
import { parseContentFormLink } from "../shared/content-forms.js";
import { formQuestionBlockRaw } from "../shared/form-question-block.js";
import { serializePropertyOptions } from "../shared/properties.js";

const mocks = vi.hoisted(() => ({
  requestClips: vi.fn(),
  evaluateFeatureFlagStrict: vi.fn(async () => true),
}));

vi.mock("../server/lib/clips-peer.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/lib/clips-peer.js")>()),
  requestClips: mocks.requestClips,
}));

vi.mock("@agent-native/core/feature-flags", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/feature-flags")
  >()),
  evaluateFeatureFlagStrict: mocks.evaluateFeatureFlagStrict,
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-form-link-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "dana@sleep-lab.example";
const MEMBER = "teammate@sleep-lab.example";
const ORG_ID = "sleep-lab";
const RECORDING = "rec_0123456789abcdef";
const OTHER_RECORDING = "rec_fedcba9876543210";
const FORM_IMAGE = "11111111-2222-4333-8444-555555555555";
const ROW_IMAGE = "99999999-2222-4333-8444-555555555555";
const PROTOCOL_IMAGE = "77777777-2222-4333-8444-555555555555";

type Schema = typeof import("../server/db/schema.js");
let getDb: typeof import("../server/db/index.js").getDb;
let schema: Schema;
let configureForm: typeof import("./configure-content-form.js").default;
let getFormSettings: typeof import("./get-content-form-settings.js").default;
let getForm: typeof import("./get-content-form.js").default;
let playFormClip: typeof import("./get-content-form-clip-playback.js").default;
let submitForm: typeof import("./submit-content-form.js").default;
let saveDraft: typeof import("./save-content-form-draft.js").default;
let getDraft: typeof import("./get-content-form-draft.js").default;
let clearDraft: typeof import("./clear-content-form-draft.js").default;
let agentLinks: typeof import("../server/lib/private-media-agent-links.js");
let flood: typeof import("./_content-form-flood.js");
let spaceId: string;

const playback = {
  recording: {
    id: RECORDING,
    title: "How to fill in your sleep diary",
    kind: "video",
    status: "ready",
    durationMs: 42_000,
    width: 1280,
    height: 720,
    enableComments: true,
    embedProvider: null,
  },
  playback: {
    videoUrl: "https://clips.example/video.mp4",
    posterUrl: null,
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  },
  viewer: { isOwner: false, canComment: false },
};

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  configureForm = (await import("./configure-content-form.js")).default;
  getFormSettings = (await import("./get-content-form-settings.js")).default;
  getForm = (await import("./get-content-form.js")).default;
  playFormClip = (await import("./get-content-form-clip-playback.js")).default;
  submitForm = (await import("./submit-content-form.js")).default;
  saveDraft = (await import("./save-content-form-draft.js")).default;
  getDraft = (await import("./get-content-form-draft.js")).default;
  clearDraft = (await import("./clear-content-form-draft.js")).default;
  agentLinks = await import("../server/lib/private-media-agent-links.js");
  flood = await import("./_content-form-flood.js");
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);

  const { systemIdsForContentSpace } = await import("./_content-spaces.js");
  spaceId = `form_link_space_${Date.now()}`;
  const filesIds = systemIdsForContentSpace(spaceId, "files");
  const now = new Date().toISOString();
  await getDb().insert(schema.documents).values({
    id: filesIds.documentId,
    spaceId,
    ownerEmail: OWNER,
    title: "Files",
    content: "",
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
  await getDb().insert(schema.contentDatabases).values({
    id: filesIds.databaseId,
    spaceId,
    systemRole: "files",
    ownerEmail: OWNER,
    documentId: filesIds.documentId,
    title: "Files",
    createdAt: now,
    updatedAt: now,
  });
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at BIGINT NOT NULL,
    identity_authority TEXT, identity_id TEXT
  )`);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS org_members (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, joined_at BIGINT NOT NULL,
    federation_removal_pending_at BIGINT
  )`);
  await getDbExec().execute({
    sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES ($1, $2, $3, $4)",
    args: [ORG_ID, "Sleep lab", OWNER, Date.now()],
  });
  await getDbExec().execute({
    sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ($1, $2, $3, $4, $5), ($6, $2, $7, $8, $5)",
    args: [
      "link-owner-membership",
      ORG_ID,
      OWNER,
      "owner",
      Date.now(),
      "link-member-membership",
      MEMBER,
      "member",
    ],
  });
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

beforeEach(() => {
  flood.resetContentFormFloodForTests();
  mocks.requestClips.mockReset();
  mocks.requestClips.mockResolvedValue({ ok: true, body: playback });
});

function caller(ip = "203.0.113.9"): ActionRunContext {
  return {
    caller: "http",
    requestHeaders: new Headers({ "x-nf-client-connection-ip": ip }),
  };
}

function as<T>(userEmail: string | null, run: () => Promise<T>): Promise<T> {
  return Promise.resolve(
    runWithRequestContext(
      userEmail ? { userEmail, orgScope: "personal" } : {},
      run,
    ),
  );
}

async function seedStudy(options: { orgId?: string | null } = {}) {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = Math.random().toString(36).slice(2, 9);
  const orgId = options.orgId === undefined ? ORG_ID : options.orgId;
  const ids = {
    databaseId: `study_db_${suffix}`,
    databaseDocumentId: `study_db_doc_${suffix}`,
    canvasDocumentId: `study_canvas_${suffix}`,
    rowId: `study_row_${suffix}`,
    viewId: "intake",
    bedtimeId: `bedtime_${suffix}`,
    sleepId: `sleep_${suffix}`,
    diagnosisId: `diagnosis_${suffix}`,
    protocolsId: `protocols_db_${suffix}`,
    protocolsDocumentId: `protocols_doc_${suffix}`,
    protocolNoteId: `protocol_note_${suffix}`,
  };
  await db.insert(schema.documents).values([
    {
      id: ids.databaseDocumentId,
      spaceId,
      ownerEmail: OWNER,
      orgId,
      title: "Sleep study participants",
      content: "",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: ids.rowId,
      spaceId,
      ownerEmail: OWNER,
      orgId,
      parentId: ids.databaseDocumentId,
      title: "Participant 7 — insomnia follow-up",
      content: `Clinical notes. ![Scan](/api/private-media/${ROW_IMAGE})`,
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: ids.canvasDocumentId,
      spaceId,
      ownerEmail: OWNER,
      orgId,
      parentId: ids.databaseDocumentId,
      title: "Sleep study intake",
      content: [
        "Welcome to the sleep study. It takes five minutes.",
        `![How to keep a diary](/api/private-media/${FORM_IMAGE})`,
        `![Borrowed scan](/api/private-media/${ROW_IMAGE})`,
        clipEmbedBlockRaw("clip-1", {
          recordingId: RECORDING,
          origin: "upload",
        }),
        `<ClipEmbed id="clip-2" recordingId="${OTHER_RECORDING}" origin="borrowed" />`,
        `<database url="https://content.example/page/${ids.databaseDocumentId}">Sleep study participants</database>`,
        `See <mention-page url="https://content.example/page/${ids.rowId}">Participant 7 — insomnia follow-up</mention-page>.`,
        `Read [the intake notes](/page/${ids.rowId}), the [team page](https://content.example/team) or [our sleep guide](https://sleep.example/guide).`,
        `<bookmark url="https://content.example/page/${ids.databaseDocumentId}">Recruitment board</bookmark>`,
        formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
        formQuestionBlockRaw("q-bedtime", {
          propertyId: ids.bedtimeId,
          required: true,
          help: "Your usual time on a weeknight",
        }),
        formQuestionBlockRaw("q-sleep", {
          propertyId: ids.sleepId,
          required: false,
        }),
        formQuestionBlockRaw("q-diagnosis", {
          propertyId: ids.diagnosisId,
          required: false,
        }),
      ].join("\n\n"),
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(schema.contentDatabases).values({
    id: ids.databaseId,
    spaceId,
    ownerEmail: OWNER,
    orgId,
    documentId: ids.databaseDocumentId,
    title: "Sleep study participants",
    viewConfigJson: JSON.stringify({
      activeViewId: "grid",
      views: [
        { id: "grid", name: "Clinician triage board", type: "table" },
        { id: ids.viewId, name: "Intake", type: "form" },
      ],
    }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: `study_item_${suffix}`,
    ownerEmail: OWNER,
    orgId,
    databaseId: ids.databaseId,
    documentId: ids.rowId,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  const definition = (
    id: string,
    name: string,
    type: string,
    position: number,
    optionsJson?: string,
  ) => ({
    id,
    ownerEmail: OWNER,
    databaseId: ids.databaseId,
    name,
    type,
    position,
    ...(optionsJson ? { optionsJson } : {}),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.documentPropertyDefinitions).values([
    definition(ids.bedtimeId, "When do you usually go to bed?", "date", 0),
    definition(
      ids.sleepId,
      "How did you sleep last week?",
      "select",
      1,
      serializePropertyOptions({
        options: [
          { id: "well", name: "Well", color: "green" },
          { id: "badly", name: "Badly", color: "red" },
        ],
      }),
    ),
    definition(ids.diagnosisId, "Clinician diagnosis", "formula", 2),
  ]);
  await db.insert(schema.documents).values({
    id: ids.protocolsDocumentId,
    spaceId,
    ownerEmail: OWNER,
    orgId,
    title: "Lab protocols",
    content: "",
    visibility: "private",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabases).values({
    id: ids.protocolsId,
    spaceId,
    ownerEmail: OWNER,
    orgId,
    documentId: ids.protocolsDocumentId,
    title: "Lab protocols",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: `protocols_item_${suffix}`,
    ownerEmail: OWNER,
    orgId,
    databaseId: ids.protocolsId,
    documentId: ids.canvasDocumentId,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.documentPropertyDefinitions).values({
    id: ids.protocolNoteId,
    ownerEmail: OWNER,
    databaseId: ids.protocolsId,
    name: "Protocol note",
    type: "text",
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.documentPropertyValues).values({
    id: `protocol_value_${suffix}`,
    ownerEmail: OWNER,
    documentId: ids.canvasDocumentId,
    propertyId: ids.protocolNoteId,
    valueJson: JSON.stringify(
      `Staff only: ![Consent scan](/api/private-media/${PROTOCOL_IMAGE})`,
    ),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.privateMediaReferences).values([
    { documentId: ids.canvasDocumentId, mediaId: FORM_IMAGE },
    { documentId: ids.canvasDocumentId, mediaId: PROTOCOL_IMAGE },
    { documentId: ids.rowId, mediaId: ROW_IMAGE },
  ]);
  return ids;
}

type Study = Awaited<ReturnType<typeof seedStudy>>;

async function share(
  ids: Study,
  audience: "anonymous" | "signed_in" | "organization",
  more: { acceptingAnswers?: boolean; rotateLink?: boolean } = {},
) {
  const settings = await as(OWNER, () =>
    configureForm.run({
      databaseId: ids.databaseId,
      viewId: ids.viewId,
      canvasDocumentId: ids.canvasDocumentId,
      audience,
      ...more,
    }),
  );
  if (!settings.link) throw new Error("The form has no link.");
  return `https://content.example${settings.link.path}`;
}

describe("A form's link page, as a stranger reads it", () => {
  it("holds nothing of the collection beyond the form, and opens only the form's own private image", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "anonymous");

    const read = await as(null, () =>
      runWithRequestContext({ requestOrigin: "https://content.example" }, () =>
        getForm.run({ link }, caller()),
      ),
    );
    const response = JSON.stringify(read);

    expect(read.title).toBe("Sleep study intake");
    expect(read.questions.map((question) => question.key)).toEqual([
      "name",
      ids.bedtimeId,
      ids.sleepId,
    ]);
    for (const hidden of [
      ids.databaseId,
      ids.databaseDocumentId,
      ids.canvasDocumentId,
      ids.rowId,
      ids.diagnosisId,
      "Clinician diagnosis",
      "Clinician triage board",
      "grid",
      "Participant 7",
      "Clinical notes",
      "Sleep study participants",
      "Recruitment board",
      "/team",
      ROW_IMAGE,
      PROTOCOL_IMAGE,
      OTHER_RECORDING,
      ids.protocolsId,
      ids.protocolsDocumentId,
      "Staff only",
      OWNER,
      ORG_ID,
    ]) {
      expect(response).not.toContain(hidden);
    }
    expect(read.canvas).toContain(
      "Read the intake notes, the team page or [our sleep guide](https://sleep.example/guide).",
    );

    expect(read.media?.links.map((media) => media.src)).toEqual([
      `/api/private-media/${FORM_IMAGE}`,
    ]);
    const url = new URL(
      read.media?.links[0]?.url ?? "",
      "https://content.example",
    );
    const token = url.searchParams.get("agent_access") ?? "";
    expect(agentLinks.agentLinkOpensPrivateMedia(token, FORM_IMAGE)).toBe(true);
    expect(agentLinks.agentLinkOpensPrivateMedia(token, ROW_IMAGE)).toBe(false);
    expect(Date.parse(read.media?.expiresAt ?? "")).toBeGreaterThan(Date.now());
  });

  it("gives a signed-in form's link nothing to someone signed out", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "signed_in");

    await expect(
      as(null, () => getForm.run({ link }, caller())),
    ).rejects.toMatchObject({ errorCode: "sign_in_required", statusCode: 401 });
    await expect(
      as(MEMBER, () => getForm.run({ link }, caller())),
    ).resolves.toMatchObject({ title: "Sleep study intake" });
  });
});

describe("A Clip on a form's page", () => {
  it("plays for whoever the link lets in, vouched as a reader of the form's page", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "anonymous");

    await expect(
      as(null, () =>
        playFormClip.run({ link, recordingId: RECORDING }, caller()),
      ),
    ).resolves.toEqual(playback);
    expect(mocks.requestClips).toHaveBeenCalledWith({
      reader: { kind: "public", visitorKey: expect.any(String) },
      documentId: ids.canvasDocumentId,
      recordingId: RECORDING,
      resource: "playback",
    });

    await as(MEMBER, () =>
      playFormClip.run({ link, recordingId: RECORDING }, caller()),
    );
    expect(mocks.requestClips).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reader: { kind: "signed-in", email: MEMBER, name: null },
      }),
    );
  });

  it("plays no other Clip, and nothing for someone the link doesn't let in", async () => {
    const ids = await seedStudy();
    const anonymous = await share(ids, "anonymous");

    await expect(
      as(null, () =>
        playFormClip.run(
          { link: anonymous, recordingId: OTHER_RECORDING },
          caller(),
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "clip_not_found" });

    const organization = await share(ids, "organization");
    await expect(
      as(null, () =>
        playFormClip.run(
          { link: organization, recordingId: RECORDING },
          caller(),
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "sign_in_required" });
    await expect(
      as("stranger@elsewhere.example", () =>
        playFormClip.run(
          { link: organization, recordingId: RECORDING },
          caller(),
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "organization_only" });
    expect(mocks.requestClips).not.toHaveBeenCalled();
  });
});

describe("The Share form panel's settings", () => {
  it("offers Signed in plus the organization only for a collection in one", async () => {
    const inOrg = await seedStudy();
    const personal = await seedStudy({ orgId: null });

    await expect(
      as(OWNER, () =>
        getFormSettings.run({ databaseId: inOrg.databaseId, viewId: "intake" }),
      ),
    ).resolves.toMatchObject({ canLimitToOrganization: true });
    await expect(
      as(OWNER, () =>
        configureForm.run({
          databaseId: personal.databaseId,
          viewId: "intake",
        }),
      ),
    ).resolves.toMatchObject({ canLimitToOrganization: false });
  });
});

describe("A closed form's link", () => {
  it("gives its title, the closed notice and the sender's own receipt, and nothing of its page", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "signed_in");
    await as(MEMBER, () =>
      submitForm.run(
        {
          link,
          idempotencyKey: "closed-form-receipt-0001",
          answers: [
            { question: "name", value: "Sam" },
            { question: ids.bedtimeId, value: "2026-11-29" },
          ],
        },
        caller(),
      ),
    );
    await as(MEMBER, () =>
      saveDraft.run({
        link,
        answers: [{ question: "name", value: "Sam again" }],
      }),
    );
    await share(ids, "signed_in", { acceptingAnswers: false });

    const read = await as(MEMBER, () => getForm.run({ link }, caller()));
    expect(read).toMatchObject({
      title: "Sleep study intake",
      canvas: null,
      media: null,
      questions: [],
      answering: { canSubmit: false, refusal: { code: "form_closed" } },
    });
    expect(read.sent.map((receipt) => receipt.sender)).toEqual([
      { kind: "signed_in", email: MEMBER },
    ]);
    const response = JSON.stringify(read);
    for (const hidden of [
      "Welcome to the sleep study",
      FORM_IMAGE,
      "agent_access",
    ]) {
      expect(response).not.toContain(hidden);
    }
    const stranger = await as("stranger@elsewhere.example", () =>
      getForm.run({ link }, caller()),
    );
    expect(stranger.sent).toEqual([]);
    expect(JSON.stringify(stranger)).not.toContain(
      "When do you usually go to bed?",
    );

    await expect(
      as(MEMBER, () =>
        playFormClip.run({ link, recordingId: RECORDING }, caller()),
      ),
    ).rejects.toMatchObject({ errorCode: "form_closed" });
    expect(mocks.requestClips).not.toHaveBeenCalled();
    await expect(
      as(MEMBER, () =>
        saveDraft.run({
          link,
          answers: [{ question: "name", value: "Sam, once more" }],
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "form_closed" });
    await expect(
      as(MEMBER, () => getDraft.run({ link })),
    ).resolves.toMatchObject({
      answers: [{ question: "name", value: "Sam again" }],
    });
  });
});

describe("Who a form's link page says is answering", () => {
  const RILEY = "riley@elsewhere.example";

  function answers(ids: Study, name: string) {
    return [
      { question: "name", value: name },
      { question: ids.bedtimeId, value: "2026-11-29" },
    ];
  }

  function submissionsOf(ids: Study) {
    return getDb()
      .select()
      .from(schema.contentFormSubmissions)
      .where(eq(schema.contentFormSubmissions.databaseId, ids.databaseId));
  }

  it("records nothing when the form starts recording who's answering after the page said anonymous", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "anonymous");
    const shown = await as(MEMBER, () =>
      getForm.run({ link, answeringAs: MEMBER }, caller()),
    );
    expect(shown.answering.as).toBe("anonymous");

    await share(ids, "signed_in");
    await expect(
      as(MEMBER, () =>
        submitForm.run(
          {
            link,
            idempotencyKey: "anonymous-then-signed-in-1",
            answers: answers(ids, "Sam"),
            answeringAs: "anonymous",
          },
          caller(),
        ),
      ),
    ).rejects.toMatchObject({
      errorCode: "sender_changed",
      statusCode: 409,
      message: expect.stringContaining("now records who you are"),
      details: { answeringAs: "signed_in" },
    });
    await expect(submissionsOf(ids)).resolves.toEqual([]);
    await expect(
      as(MEMBER, () =>
        getForm.run({ link, answeringAs: "anonymous" }, caller()),
      ),
    ).rejects.toMatchObject({ errorCode: "sender_changed" });

    const reread = await as(MEMBER, () =>
      getForm.run({ link, answeringAs: MEMBER.toUpperCase() }, caller()),
    );
    expect(reread.answering.as).toBe("signed_in");
    await expect(
      as(MEMBER, () =>
        submitForm.run(
          {
            link,
            idempotencyKey: "anonymous-then-signed-in-1",
            answers: answers(ids, "Sam"),
            answeringAs: MEMBER,
          },
          caller(),
        ),
      ),
    ).resolves.toMatchObject({
      outcome: "submitted",
      receipt: { sender: { kind: "signed_in", email: MEMBER } },
    });

    await share(ids, "anonymous");
    await expect(
      as(MEMBER, () =>
        submitForm.run(
          {
            link,
            idempotencyKey: "signed-in-then-anonymous",
            answers: answers(ids, "Sam"),
            answeringAs: MEMBER,
          },
          caller(),
        ),
      ),
    ).rejects.toMatchObject({
      errorCode: "sender_changed",
      details: { answeringAs: "anonymous" },
    });
    await expect(submissionsOf(ids)).resolves.toHaveLength(1);
  });

  it("reads and writes nothing of another account signed in under the page", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "signed_in");
    await as(RILEY, () =>
      submitForm.run(
        {
          link,
          idempotencyKey: "riley-own-answer-0001",
          answers: answers(ids, "Riley"),
        },
        caller(),
      ),
    );
    const rileysDraft = [{ question: "name", value: "Riley's draft" }];
    const samsDraft = [{ question: "name", value: "Sam's draft" }];
    await as(RILEY, () => saveDraft.run({ link, answers: rileysDraft }));
    await as(MEMBER, () =>
      saveDraft.run({ link, answers: samsDraft, answeringAs: MEMBER }),
    );

    for (const call of [
      () => getForm.run({ link, answeringAs: MEMBER }, caller()),
      () => getDraft.run({ link, answeringAs: MEMBER }),
      () =>
        saveDraft.run({
          link,
          answers: [{ question: "name", value: "Sam, typing on" }],
          answeringAs: MEMBER,
        }),
      () => clearDraft.run({ link, answeringAs: MEMBER }),
      () =>
        submitForm.run(
          {
            link,
            idempotencyKey: "sams-page-rileys-cookie",
            answers: answers(ids, "Sam"),
            answeringAs: MEMBER,
          },
          caller(),
        ),
    ]) {
      await expect(as(RILEY, call)).rejects.toMatchObject({
        errorCode: "sender_changed",
        message: expect.stringContaining("answering as someone else"),
      });
    }

    await expect(
      as(RILEY, () => getDraft.run({ link, answeringAs: RILEY })),
    ).resolves.toMatchObject({ answers: rileysDraft });
    await expect(
      as(MEMBER, () => getDraft.run({ link, answeringAs: MEMBER })),
    ).resolves.toMatchObject({ answers: samsDraft });
    expect(
      (await submissionsOf(ids)).map((submission) => submission.senderEmail),
    ).toEqual([RILEY]);
    await expect(
      as(null, () => saveDraft.run({ link, answers: [], answeringAs: MEMBER })),
    ).rejects.toMatchObject({ errorCode: "sign_in_required" });
    await expect(
      as(RILEY, () => getForm.run({ link }, caller())),
    ).resolves.toMatchObject({
      sent: [
        expect.objectContaining({
          sender: { kind: "signed_in", email: RILEY },
        }),
      ],
    });
  });

  it("lets a signed-in person read an anonymous form, which shows nobody's answers", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "anonymous");

    await expect(
      as(RILEY, () => getForm.run({ link, answeringAs: MEMBER }, caller())),
    ).resolves.toMatchObject({
      answering: { as: "anonymous", canSubmit: true },
      sent: [],
    });
  });
});

describe("A form's link token", () => {
  it("is long enough that request logs record its path as /form/:id, and links made before still open", async () => {
    const ids = await seedStudy();
    const link = await share(ids, "anonymous");
    const rotated = await share(ids, "anonymous", { rotateLink: true });

    for (const made of [link, rotated]) {
      const { pathname } = new URL(made);
      expect(parseContentFormLink(made)?.length).toBeGreaterThan(36);
      expect(normalizeHttpTelemetryPath(pathname)).toBe("/form/:id");
    }

    const earlier = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";
    await getDb()
      .update(schema.contentForms)
      .set({ linkToken: earlier })
      .where(
        and(
          eq(schema.contentForms.databaseId, ids.databaseId),
          eq(schema.contentForms.viewId, ids.viewId),
        ),
      );
    await expect(
      as(null, () =>
        getForm.run(
          { link: `https://content.example/form/${earlier}` },
          caller(),
        ),
      ),
    ).resolves.toMatchObject({ title: "Sleep study intake" });
  });
});
