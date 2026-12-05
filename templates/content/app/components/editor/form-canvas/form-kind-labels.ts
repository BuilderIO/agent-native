import type { useT } from "@agent-native/core/client/i18n";

type T = ReturnType<typeof useT>;

export function formQuestionKindLabel(t: T, type: string) {
  switch (type) {
    case "text":
      return t("formCanvas.kindText");
    case "select":
      return t("formCanvas.kindSelect");
    case "multi_select":
      return t("formCanvas.kindMultiSelect");
    case "email":
      return t("formCanvas.kindEmail");
    case "number":
      return t("formCanvas.kindNumber");
    case "date":
      return t("formCanvas.kindDate");
    case "checkbox":
      return t("formCanvas.kindCheckbox");
    case "url":
      return t("formCanvas.kindUrl");
    case "phone":
      return t("formCanvas.kindPhone");
    case "blocks":
      return t("formCanvas.kindBlocks");
    case "status":
      return t("formCanvas.kindStatus");
    case "person":
      return t("formCanvas.kindPerson");
    case "place":
      return t("formCanvas.kindPlace");
    default:
      return t("formCanvas.kindOther");
  }
}
