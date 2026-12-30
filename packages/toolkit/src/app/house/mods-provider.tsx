import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useSession } from "@agent-native/core/client/use-session";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { STARTER_MODS_EVENT } from "./starter-mods.js";

interface ModsState {
  on: boolean;
  confirmedOff: boolean;
  toggle?: () => Promise<void>;
  pinnedOff: boolean;
}

const Mods = createContext<ModsState>({
  on: true,
  confirmedOff: false,
  pinnedOff: false,
});

interface Remembered {
  user: string;
  on: boolean;
}

function readRemembered(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
    // coercion-ok: without storage the saved choice still arrives from the server.
  } catch {
    return null;
  }
}

function parseRemembered(value: string | null): Remembered | null {
  const match = /^(on|off):(.+)$/.exec(value ?? "");
  return match?.[2] ? { user: match[2], on: match[1] === "on" } : null;
}

const subscribeToNothing = () => () => {};

export function ModsProvider({
  appId,
  pinnedOff,
  children,
}: {
  appId: string;
  pinnedOff: boolean;
  children: ReactNode;
}) {
  const { session, status } = useSession();
  const signedIn = status === "authenticated";
  const user = session?.userId ?? session?.email ?? null;
  const storageKey = `agent-native.mods:${appId}`;
  const remembered = parseRemembered(
    useSyncExternalStore(
      subscribeToNothing,
      () => readRemembered(storageKey),
      () => null,
    ),
  );
  const rememberedOn =
    signedIn && remembered && remembered.user === user
      ? remembered.on
      : undefined;
  const [chosen, setChosen] = useState<Remembered | null>(null);
  const chosenOn = chosen && chosen.user === user ? chosen.on : undefined;
  const saved = useActionQuery<{ mods?: boolean }>(
    "get-experience-profile" as never,
    undefined,
    {
      enabled: signedIn,
      queryKeyScope: [appId, user],
      retry: 2,
      onServerResult: ({ mods }) => {
        if (mods !== undefined) {
          setChosen((current) => (current?.user === user ? null : current));
        }
      },
    },
  );
  const { mutateAsync } = useActionMutation<
    { mods?: boolean },
    { mods: boolean }
  >("set-experience-profile" as never);
  const confirmed =
    chosenOn ?? (signedIn && !saved.isError ? saved.data?.mods : undefined);
  const on =
    !pinnedOff && (confirmed ?? (!saved.isError && (rememberedOn ?? true)));
  const confirmedOff = pinnedOff || confirmed === false;
  useEffect(() => {
    if (user === null || confirmed === undefined || pinnedOff) return;
    try {
      window.localStorage.setItem(
        storageKey,
        `${confirmed ? "on" : "off"}:${user}`,
      );
    } catch (error) {
      console.warn("The mods choice could not be remembered", error);
    }
  }, [confirmed, pinnedOff, storageKey, user]);
  useLayoutEffect(() => {
    if (on) return;
    const root = document.documentElement;
    root.dataset.mods = "off";
    window.dispatchEvent(new Event(STARTER_MODS_EVENT));
    return () => {
      delete root.dataset.mods;
      window.dispatchEvent(new Event(STARTER_MODS_EVENT));
    };
  }, [on]);
  const toggle = async () => {
    if (user === null) return;
    const result = await mutateAsync({ mods: !on });
    if (typeof result.mods !== "boolean") {
      throw new Error("The server did not confirm the mods choice");
    }
    setChosen({ user, on: result.mods });
    await saved.refetch();
  };
  return (
    <Mods.Provider
      value={{
        on,
        confirmedOff,
        pinnedOff,
        ...(user !== null && !saved.isPending && !pinnedOff ? { toggle } : {}),
      }}
    >
      {children}
    </Mods.Provider>
  );
}

export function useModsOn(): boolean {
  return useContext(Mods).on;
}

export function useModsConfirmedOff(): boolean {
  return useContext(Mods).confirmedOff;
}

export function useModsCommand(): {
  turn: "on" | "off";
  toggle: () => Promise<void>;
} | null {
  const { on, toggle } = useContext(Mods);
  return toggle ? { turn: on ? "off" : "on", toggle } : null;
}

export function useModsPinnedOff(): boolean {
  return useContext(Mods).pinnedOff;
}
