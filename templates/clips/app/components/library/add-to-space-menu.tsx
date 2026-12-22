import { useT } from "@agent-native/core/client/i18n";
import { IconCheck } from "@tabler/icons-react";

import type { RecordingSummary } from "@/hooks/use-library";

import type { FolderMenuParts } from "./folder-move-items";

export interface SpaceActions {
  spaces: { id: string; name: string }[];
  isPending: boolean;
  add: (recordings: RecordingSummary[], spaceId: string) => void;
}

export function AddToSpaceMenu({
  actions,
  recordings,
  parts: { Item, Sub, SubTrigger, SubContent },
}: {
  actions: SpaceActions;
  recordings: RecordingSummary[];
  parts: FolderMenuParts;
}) {
  const t = useT();
  return (
    <Sub>
      <SubTrigger>{t("libraryGrid.addToSpace")}</SubTrigger>
      <SubContent className="max-h-[min(20rem,var(--radix-popper-available-height))] w-64 overflow-y-auto">
        {actions.spaces.map((space) => {
          const alreadyAdded = recordings.every((r) =>
            r.spaceIds.includes(space.id),
          );
          return (
            <Item
              key={space.id}
              disabled={actions.isPending || alreadyAdded}
              onSelect={() => actions.add(recordings, space.id)}
            >
              <span className="truncate" title={space.name}>
                {space.name}
              </span>
              {alreadyAdded && (
                <IconCheck className="ms-auto size-4" aria-hidden />
              )}
            </Item>
          );
        })}
      </SubContent>
    </Sub>
  );
}
