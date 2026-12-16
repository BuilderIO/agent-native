import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useHostChat } from "@agent-native/core/client/host-chat";
import { useSyncExternalStore } from "react";

import { MAIL_REFERENCE_EMBEDDED_RAIL } from "../../../shared/mail-feature-flags.js";
import { useMailExperience } from "../experience/MailExperienceProvider";

const subscribe = () => () => {};
const isFramed = () => window.parent !== window;
const serverSnapshot = () => false;

export function useEmbeddedRailHidden(): boolean {
  const hostChat = useHostChat();
  const framed = useSyncExternalStore(subscribe, isFramed, serverSnapshot);
  const flag = useFeatureFlagState(MAIL_REFERENCE_EMBEDDED_RAIL.key);
  const native =
    useMailExperience()?.data?.values["mail-2.native-workspace"] === true;
  return (hostChat !== null || framed) && !flag.enabled && !native;
}
