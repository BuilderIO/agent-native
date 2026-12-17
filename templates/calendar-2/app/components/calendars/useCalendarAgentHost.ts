import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export function useCalendarAgentHost(
  mainAgentActive: boolean,
  settingsRouteActive: boolean,
  settingsAgentOpen: boolean,
  floatingMain = false,
) {
  const [agentHost, setAgentHost] = useState<HTMLDivElement | null>(null);
  const mainAgentSlot = useRef<HTMLDivElement | null>(null);
  const settingsAgentSlot = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (agentHost || (!mainAgentActive && !settingsAgentOpen)) return;
    const host = document.createElement("div");
    host.style.display = "contents";
    setAgentHost(host);
  }, [agentHost, mainAgentActive, settingsAgentOpen]);
  useEffect(() => () => agentHost?.remove(), [agentHost]);
  const setMainAgentSlot = useCallback(
    (node: HTMLDivElement | null) => {
      mainAgentSlot.current = node;
      if (
        node &&
        agentHost &&
        !(settingsRouteActive && settingsAgentOpen) &&
        !(floatingMain && mainAgentActive)
      ) {
        node.appendChild(agentHost);
      }
    },
    [
      agentHost,
      settingsAgentOpen,
      settingsRouteActive,
      floatingMain,
      mainAgentActive,
    ],
  );
  const setSettingsAgentSlot = useCallback(
    (node: HTMLElement | null) => {
      settingsAgentSlot.current = node;
      if (node && agentHost && settingsRouteActive && settingsAgentOpen) {
        node.appendChild(agentHost);
      }
    },
    [agentHost, settingsAgentOpen, settingsRouteActive],
  );
  useLayoutEffect(() => {
    const destination =
      settingsRouteActive && settingsAgentOpen
        ? settingsAgentSlot.current
        : floatingMain && mainAgentActive
          ? document.body
          : mainAgentSlot.current;
    if (agentHost && destination) destination.appendChild(agentHost);
  }, [
    mainAgentActive,
    agentHost,
    settingsAgentOpen,
    settingsRouteActive,
    floatingMain,
  ]);
  return { agentHost, setMainAgentSlot, setSettingsAgentSlot };
}
