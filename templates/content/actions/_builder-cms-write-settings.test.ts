import { describe, expect, it } from "vitest";

import {
  BUILDER_CMS_BLOG_ARTICLE_MODEL,
  BUILDER_CMS_SAFE_WRITE_MODEL,
} from "../shared/api";
import {
  assertBuilderCmsWriteModeModel,
  builderCmsWriteSettingsFromJson,
  buildBuilderCmsWriteModeJson,
  mergeBuilderCmsWriteSettingsIntoJson,
} from "./_builder-cms-write-settings";
import { sourceCapabilitiesForType } from "./_database-source-utils";

const baseMetadata = JSON.stringify({
  primaryKey: "id",
  titleField: "data.title",
  pushMode: "none",
  writeMode: "read_only",
  readMode: "builder-api",
  liveReadConfigured: true,
  allowedWriteModes: [],
  allowPublicationTransitions: false,
  allowDraftWrites: false,
  allowPublishWrites: false,
});

describe("Builder CMS write settings", () => {
  it("enables live writes with an explicit tier for an attached Builder model", () => {
    const next = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      metadataJson: baseMetadata,
      writeMode: "stage_only",
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        capabilitiesJson: next.capabilitiesJson,
        metadataJson: next.metadataJson,
      }),
    ).toEqual({
      writeMode: "stage_only",
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave"],
      allowPublicationTransitions: false,
      allowDraftWrites: false,
      allowPublishWrites: false,
    });
  });

  it("derives live write capability and allowed modes from publish updates", () => {
    const next = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      metadataJson: baseMetadata,
      writeMode: "publish_updates",
      allowPublicationTransitions: true,
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        capabilitiesJson: next.capabilitiesJson,
        metadataJson: next.metadataJson,
      }),
    ).toEqual({
      writeMode: "publish_updates",
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave", "publish"],
      allowPublicationTransitions: true,
      allowDraftWrites: false,
      allowPublishWrites: true,
    });
    expect(JSON.parse(next.metadataJson)).toMatchObject({
      pushMode: "publish",
      pushModeLabel: "Publish updates",
      pushModeDescription:
        "Review local changes, save them to Builder, and publish existing entries. A new page is saved to Builder as a draft.",
      writeMode: "publish_updates",
      allowedWriteModes: ["autosave", "publish"],
    });
  });

  it("requires publish updates before enabling publication transitions", () => {
    expect(() =>
      buildBuilderCmsWriteModeJson({
        sourceType: "builder-cms",
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
        metadataJson: baseMetadata,
        writeMode: "stage_only",
        allowPublicationTransitions: true,
      }),
    ).toThrow("Publication transitions require publish updates mode.");
  });

  it("allows publish updates for a production Builder model", () => {
    const next = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: "blog-article",
      capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      metadataJson: baseMetadata,
      writeMode: "publish_updates",
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: "blog-article",
        capabilitiesJson: next.capabilitiesJson,
        metadataJson: next.metadataJson,
      }),
    ).toMatchObject({
      writeMode: "publish_updates",
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave", "publish"],
    });
  });

  it("disabling clears live write eligibility and mode opt-ins", () => {
    const enabled = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      metadataJson: baseMetadata,
      writeMode: "publish_updates",
      allowPublicationTransitions: true,
    });
    const disabled = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      capabilitiesJson: enabled.capabilitiesJson,
      metadataJson: enabled.metadataJson,
      writeMode: "read_only",
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        capabilitiesJson: disabled.capabilitiesJson,
        metadataJson: disabled.metadataJson,
      }),
    ).toEqual({
      writeMode: "read_only",
      liveWritesEnabled: false,
      allowedWriteModes: [],
      allowPublicationTransitions: false,
      allowDraftWrites: false,
      allowPublishWrites: false,
    });
    expect(JSON.parse(disabled.metadataJson)).toMatchObject({
      pushMode: "none",
      writeMode: "read_only",
      allowPublicationTransitions: false,
    });
  });

  it("preserves explicit enablement across Builder refresh metadata", () => {
    const enabled = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      metadataJson: baseMetadata,
      writeMode: "stage_only",
    });

    const refreshed = mergeBuilderCmsWriteSettingsIntoJson({
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      currentCapabilitiesJson: enabled.capabilitiesJson,
      currentMetadataJson: enabled.metadataJson,
      nextCapabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      nextMetadataJson: JSON.stringify({
        primaryKey: "id",
        titleField: "data.title",
        pushMode: "none",
        writeMode: "read_only",
        readMode: "builder-api",
        liveReadConfigured: true,
        lastReadEntryCount: 20,
        lastReadMatchedRowCount: 20,
      }),
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        capabilitiesJson: refreshed.capabilitiesJson,
        metadataJson: refreshed.metadataJson,
      }),
    ).toMatchObject({
      writeMode: "stage_only",
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave"],
    });
    expect(JSON.parse(refreshed.metadataJson)).toMatchObject({
      liveReadConfigured: true,
      lastReadEntryCount: 20,
      lastReadMatchedRowCount: 20,
    });
  });

  it("preserves enablement across refresh for production Builder models", () => {
    const refreshed = mergeBuilderCmsWriteSettingsIntoJson({
      sourceTable: "blog_article",
      currentCapabilitiesJson: JSON.stringify({ liveWritesEnabled: true }),
      currentMetadataJson: JSON.stringify({
        writeMode: "stage_only",
        allowedWriteModes: ["autosave"],
      }),
      nextCapabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      nextMetadataJson: baseMetadata,
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: "blog_article",
        capabilitiesJson: refreshed.capabilitiesJson,
        metadataJson: refreshed.metadataJson,
      }),
    ).toMatchObject({
      writeMode: "stage_only",
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave"],
    });
  });

  it("keeps the real blog read-only until its write mode is chosen again", () => {
    const earlier = {
      sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
      capabilitiesJson: JSON.stringify({ liveWritesEnabled: true }),
      metadataJson: JSON.stringify({
        writeMode: "stage_only",
        allowedWriteModes: ["autosave"],
      }),
    };
    const refreshed = mergeBuilderCmsWriteSettingsIntoJson({
      sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
      currentCapabilitiesJson: earlier.capabilitiesJson,
      currentMetadataJson: earlier.metadataJson,
      nextCapabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      nextMetadataJson: earlier.metadataJson,
    });
    const chosen = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      ...earlier,
      writeMode: "stage_only",
    });
    const turnedOff = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
      ...chosen,
      writeMode: "read_only",
    });

    expect(builderCmsWriteSettingsFromJson(earlier)).toMatchObject({
      writeMode: "read_only",
      liveWritesEnabled: false,
    });
    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
        ...refreshed,
      }),
    ).toMatchObject({ writeMode: "read_only", liveWritesEnabled: false });
    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
        ...chosen,
      }),
    ).toMatchObject({ writeMode: "stage_only", liveWritesEnabled: true });
    expect(JSON.parse(turnedOff.metadataJson)).not.toHaveProperty(
      "writeModeModel",
    );
    expect(
      builderCmsWriteSettingsFromJson({
        ...earlier,
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      }),
    ).toMatchObject({ writeMode: "stage_only", liveWritesEnabled: true });
  });

  it("keeps legacy live-write requests working as stage-only", () => {
    const next = buildBuilderCmsWriteModeJson({
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
      capabilitiesJson: sourceCapabilitiesForType("builder-cms"),
      metadataJson: baseMetadata,
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave"],
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_SAFE_WRITE_MODEL,
        capabilitiesJson: next.capabilitiesJson,
        metadataJson: next.metadataJson,
      }),
    ).toMatchObject({
      writeMode: "stage_only",
      liveWritesEnabled: true,
      allowedWriteModes: ["autosave"],
    });
  });
  it("keeps a real blog mode picked before this change out of changes that name no mode", () => {
    const earlier = {
      sourceType: "builder-cms",
      sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
      capabilitiesJson: JSON.stringify({ liveWritesEnabled: true }),
      metadataJson: JSON.stringify({
        writeMode: "stage_only",
        allowedWriteModes: ["autosave"],
      }),
    };
    const transitionsOff = buildBuilderCmsWriteModeJson({
      ...earlier,
      allowPublicationTransitions: false,
    });

    expect(
      builderCmsWriteSettingsFromJson({
        sourceTable: BUILDER_CMS_BLOG_ARTICLE_MODEL,
        ...transitionsOff,
      }),
    ).toMatchObject({ writeMode: "read_only", liveWritesEnabled: false });
    expect(JSON.parse(transitionsOff.metadataJson)).not.toHaveProperty(
      "writeModeModel",
    );
    expect(() =>
      buildBuilderCmsWriteModeJson({ ...earlier, liveWritesEnabled: true }),
    ).toThrow(`Choose a write mode for ${BUILDER_CMS_BLOG_ARTICLE_MODEL}`);
  });

  it("refuses a write mode chosen for a different model", () => {
    const check =
      (
        sourceTable: string,
        expectedSourceTable: string | undefined,
        liveWritesEnabled: boolean,
      ) =>
      () =>
        assertBuilderCmsWriteModeModel({
          sourceTable,
          expectedSourceTable,
          liveWritesEnabled,
        });

    expect(
      check(BUILDER_CMS_BLOG_ARTICLE_MODEL, BUILDER_CMS_SAFE_WRITE_MODEL, true),
    ).toThrow(
      `This source now reads the Builder model ${BUILDER_CMS_BLOG_ARTICLE_MODEL}.`,
    );
    expect(check(BUILDER_CMS_BLOG_ARTICLE_MODEL, undefined, true)).toThrow(
      "need expectedSourceTable",
    );
    expect(
      check(
        BUILDER_CMS_BLOG_ARTICLE_MODEL,
        BUILDER_CMS_BLOG_ARTICLE_MODEL,
        true,
      ),
    ).not.toThrow();
    expect(
      check(BUILDER_CMS_BLOG_ARTICLE_MODEL, undefined, false),
    ).not.toThrow();
    expect(check(BUILDER_CMS_SAFE_WRITE_MODEL, undefined, true)).not.toThrow();
  });
});
