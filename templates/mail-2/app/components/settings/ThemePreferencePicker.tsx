import { useT } from "@agent-native/core/client/i18n";
import {
  IconCircleHalf2,
  IconDeviceDesktop,
  IconLayoutList,
  IconMail,
  IconMoon,
  IconSnowflake,
  IconSun,
} from "@tabler/icons-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { useMailHouse } from "../../house/mail-house";
import {
  PALETTE_ATTRIBUTE,
  PALETTE_BASE_MODE,
  applyPalette,
  isPalette,
  type Palette,
} from "../../lib/palette-theme";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { AppSettingsSections } from "./AppSettingsSections";

const BASE_PREFERENCES = ["system", "light", "dark"] as const;
const THEME_PREFERENCES = [...BASE_PREFERENCES, "snow", "carbon"] as const;

export type ThemeStyle = "mail" | "classic";
const STYLE_PREFERENCES = ["mail", "classic"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

const THEME_ICONS = {
  system: IconDeviceDesktop,
  light: IconSun,
  dark: IconMoon,
  snow: IconSnowflake,
  carbon: IconCircleHalf2,
} satisfies Record<ThemePreference, typeof IconDeviceDesktop>;

const STYLE_ICONS = {
  mail: IconMail,
  classic: IconLayoutList,
} satisfies Record<ThemeStyle, typeof IconMail>;

const STYLE_LABEL_KEYS: Record<ThemeStyle, string> = {
  mail: "settings.themeStyleMail",
  classic: "settings.themeStyleClassic",
};

const THEME_LABEL_KEYS: Record<ThemePreference, string> = {
  system: "settings.themeMatchSystem",
  light: "settings.themeLight",
  dark: "settings.themeDark",
  snow: "settings.themeSnow",
  carbon: "settings.themeCarbon",
};

export function normalizeThemePreference(
  preference: string | undefined,
): ThemePreference {
  return THEME_PREFERENCES.includes(preference as ThemePreference)
    ? (preference as ThemePreference)
    : "system";
}

export function applyThemePreference(
  preference: string,
  setTheme: (theme: string) => void,
  root: HTMLElement | null = typeof document === "undefined"
    ? null
    : document.documentElement,
) {
  if (!THEME_PREFERENCES.includes(preference as ThemePreference)) return;
  if (isPalette(preference)) {
    setTheme(PALETTE_BASE_MODE[preference]);
    if (root) applyPalette(root, preference, localStorage);
    return;
  }
  setTheme(preference);
  if (root) applyPalette(root, null, localStorage);
}

export function ThemePreferencePicker() {
  const t = useT();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [palette, setPalette] = useState<Palette | null>(null);
  useEffect(() => {
    const current = document.documentElement.getAttribute(PALETTE_ATTRIBUTE);
    setPalette(isPalette(current) ? current : null);
  }, [theme]);
  const selectedTheme = palette ?? normalizeThemePreference(theme);
  const house = useMailHouse();

  if (house) {
    return (
      <AppSettingsSections
        sections={[
          {
            id: "appearance",
            rows: [
              {
                id: "settings.appearance.theme",
                kind: "radio",
                label: t("settings.themeTitle"),
                dom: { anchorId: "appearance" },
                binding: {
                  value: selectedTheme,
                  set: (value) => {
                    applyThemePreference(value ?? "", setTheme);
                    setPalette(isPalette(value) ? value : null);
                  },
                },
                options: THEME_PREFERENCES.map((preference) => {
                  const Icon = THEME_ICONS[preference];
                  return {
                    value: preference,
                    label: t(THEME_LABEL_KEYS[preference]),
                    icon: <Icon aria-hidden="true" size={16} stroke={1.75} />,
                    controlId: `theme-preference-${preference}`,
                  };
                }),
              },
            ],
          },
        ]}
      />
    );
  }

  const style: ThemeStyle = palette ? "mail" : "classic";
  const appearance = normalizeThemePreference(theme);
  const baseAppearance = isPalette(appearance)
    ? PALETTE_BASE_MODE[appearance]
    : appearance;

  const setStyle = (value: string) => {
    if (value === "mail") {
      const next: Palette = resolvedTheme === "dark" ? "carbon" : "snow";
      applyPalette(document.documentElement, next, localStorage);
      setPalette(next);
    } else {
      applyPalette(document.documentElement, null, localStorage);
      setPalette(null);
    }
  };

  const columns = [
    {
      id: "appearance",
      title: t("settings.themeTitle"),
      value: baseAppearance,
      onChange: (value: string) => {
        setTheme(value);
        if (palette) {
          const next: Palette =
            value === "dark"
              ? "carbon"
              : value === "light"
                ? "snow"
                : resolvedTheme === "dark"
                  ? "carbon"
                  : "snow";
          applyPalette(document.documentElement, next, localStorage);
          setPalette(next);
        }
      },
      options: BASE_PREFERENCES.map((preference) => ({
        value: preference,
        label: t(THEME_LABEL_KEYS[preference]),
        Icon: THEME_ICONS[preference],
        controlId: `theme-preference-${preference}`,
      })),
    },
    {
      id: "style",
      title: t("settings.themeStyle"),
      value: style,
      onChange: setStyle,
      options: STYLE_PREFERENCES.map((preference) => ({
        value: preference,
        label: t(STYLE_LABEL_KEYS[preference]),
        Icon: STYLE_ICONS[preference],
        controlId: `theme-style-${preference}`,
      })),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-6">
      {columns.map((column) => (
        <div key={column.id} className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-foreground">
            {column.title}
          </h3>
          <RadioGroup
            aria-label={column.title}
            className="grid grid-cols-1 gap-1"
            orientation="vertical"
            onValueChange={column.onChange}
            value={column.value}
          >
            {column.options.map(({ value, label, Icon, controlId }) => {
              const selected = column.value === value;
              return (
                <label
                  key={value}
                  htmlFor={controlId}
                  className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors ${
                    selected
                      ? "border-selected-option bg-transparent text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                  }`}
                >
                  <RadioGroupItem
                    className="peer sr-only"
                    id={controlId}
                    value={value}
                  />
                  <span
                    aria-hidden="true"
                    className="flex size-4 shrink-0 items-center justify-center rounded-sm peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
                  >
                    <Icon size={16} stroke={1.75} />
                  </span>
                  <span>{label}</span>
                </label>
              );
            })}
          </RadioGroup>
        </div>
      ))}
    </div>
  );
}
