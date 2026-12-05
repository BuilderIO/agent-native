import { describe, expect, it } from "vitest";

import { loadCoreMessagesForLocale } from "./core-messages.js";
import { iconPickerMessages as english } from "./core-messages/supplemental/en-US.js";
import type { IconPickerMessages } from "./icon-picker-messages.js";
import { SUPPORTED_LOCALES } from "./shared.js";

describe("icon picker translations", () => {
  it.each(SUPPORTED_LOCALES)(
    "provides colors, categories, and recovery text in %s",
    async (locale) => {
      const { iconPicker } = await loadCoreMessagesForLocale(locale);
      const messages = iconPicker as IconPickerMessages;
      expect(Object.keys(messages.categoryNames)).toEqual(
        Object.keys(english.categoryNames),
      );
      expect(Object.keys(messages.categoryNames)).toHaveLength(49);
      expect(Object.keys(messages.colorNames)).toHaveLength(9);
      expect(Object.keys(messages.groupNames)).toEqual(
        Object.keys(english.groupNames),
      );
      expect(Object.keys(messages.groupNames)).toHaveLength(7);
      expect(messages.allCategories === english.allCategories).toBe(
        locale === "en-US",
      );
      for (const value of [
        messages.allCategories,
        messages.loadError,
        messages.saveError,
        messages.uploadFailed,
        messages.uploadTooLarge,
        messages.uploadUnsupportedType,
        messages.retry,
        messages.uploadHint,
        ...Object.values(messages.categoryNames),
        ...Object.values(messages.groupNames),
        ...Object.values(messages.colorNames),
      ]) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    },
  );
});
