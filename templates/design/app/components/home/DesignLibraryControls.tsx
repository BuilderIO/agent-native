import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ChevronDownIcon,
  ListBulletIcon,
  ViewGridIcon,
} from "@radix-ui/react-icons";

import type { DesignFilter } from "@/lib/design-filter";
import type {
  DesignLibraryPrefs,
  DesignLibraryView,
  DesignSortBy,
  DesignSortOrder,
} from "@/lib/design-library-prefs";

const SORT_KEYS: Record<DesignSortBy, string> = {
  alphabetical: "home.sortAlphabetical",
  created: "home.sortCreated",
  modified: "home.sortModified",
};

function ownerValue(filter: DesignFilter) {
  return filter === "not-mine" ? "shared" : filter;
}

export function DesignLibraryControls({
  filter,
  onFilterChange,
  prefs,
  onPrefsChange,
  onNewFile,
}: {
  filter: DesignFilter;
  onFilterChange: (filter: DesignFilter) => void;
  prefs: DesignLibraryPrefs;
  onPrefsChange: (change: Partial<DesignLibraryPrefs>) => void;
  onNewFile?: (() => void) | undefined;
}) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="outline"
              color="gray"
              size="md"
              aria-label={t("home.libraryFilterMenu")}
            />
          }
        >
          {t(SORT_KEYS[prefs.sortBy])}
          <ChevronDownIcon aria-hidden />
        </MenuTrigger>
        <MenuPopup
          size="sm"
          align="end"
          aria-label={t("home.libraryFilterMenu")}
        >
          <MenuGroup>
            <MenuGroupLabel>{t("home.ownerGroup")}</MenuGroupLabel>
            <MenuRadioGroup
              value={ownerValue(filter)}
              onValueChange={(next) =>
                onFilterChange(
                  next === "shared" ? "not-mine" : (next as DesignFilter),
                )
              }
            >
              <MenuRadioItem value="all" indicator="check">
                {t("home.ownedByAnyone")}
              </MenuRadioItem>
              <MenuRadioItem value="mine" indicator="check">
                {t("home.ownedByMe")}
              </MenuRadioItem>
              <MenuRadioItem value="shared" indicator="check">
                {t("home.sharedWithMe")}
              </MenuRadioItem>
            </MenuRadioGroup>
          </MenuGroup>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>{t("home.sortByGroup")}</MenuGroupLabel>
            <MenuRadioGroup
              value={prefs.sortBy}
              onValueChange={(next) =>
                onPrefsChange({
                  sortBy: next as DesignSortBy,
                  order: next === "alphabetical" ? "asc" : "desc",
                })
              }
            >
              {(Object.keys(SORT_KEYS) as DesignSortBy[]).map((key) => (
                <MenuRadioItem key={key} value={key} indicator="check">
                  {t(SORT_KEYS[key])}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuGroup>
          <MenuSeparator />
          <MenuGroup>
            <MenuGroupLabel>{t("home.orderGroup")}</MenuGroupLabel>
            <MenuRadioGroup
              value={prefs.order}
              onValueChange={(next) =>
                onPrefsChange({ order: next as DesignSortOrder })
              }
            >
              <MenuRadioItem value="asc" indicator="check">
                {t("home.orderOldest")}
              </MenuRadioItem>
              <MenuRadioItem value="desc" indicator="check">
                {t("home.orderNewest")}
              </MenuRadioItem>
            </MenuRadioGroup>
          </MenuGroup>
        </MenuPopup>
      </Menu>
      <SegmentedControl
        aria-label={t("home.libraryView")}
        size="md"
        value={prefs.view}
        onValueChange={(next) =>
          onPrefsChange({ view: next as DesignLibraryView })
        }
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <SegmentedControlItem
                value="grid"
                aria-label={t("home.viewGrid")}
              />
            }
          >
            <ViewGridIcon aria-hidden />
          </TooltipTrigger>
          <TooltipPopup side="top">{t("home.viewGrid")}</TooltipPopup>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <SegmentedControlItem
                value="list"
                aria-label={t("home.viewList")}
              />
            }
          >
            <ListBulletIcon aria-hidden />
          </TooltipTrigger>
          <TooltipPopup side="top">{t("home.viewList")}</TooltipPopup>
        </Tooltip>
      </SegmentedControl>
      {onNewFile ? (
        <Button type="button" variant="solid" size="md" onClick={onNewFile}>
          {t("home.newFile")}
        </Button>
      ) : null}
    </div>
  );
}
