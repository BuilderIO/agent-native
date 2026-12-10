import { COLORS } from "@agent-native/design-system";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  IconHome,
  IconInbox,
  IconMessageCircle,
  IconSettings,
} from "@tabler/icons-react";
import { useState } from "react";

import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "../../../src/ui/base-ui/navigation-menu.js";
import { TextArea } from "../../../src/ui/base-ui/text-area.js";
import guide from "./navigation-menu.docs.md?raw";

const meta = {
  title: "Components/Navigation Menu",
  component: NavigationMenu,
  parameters: { docs: { description: { component: guide } }, layout: "padded" },
} satisfies Meta;

export default meta;

const PLACES = [
  { label: "Home", icon: <IconHome />, active: true },
  { label: "Inbox", icon: <IconInbox />, count: "12" },
  { label: "Settings", icon: <IconSettings /> },
] as const;

function Places({ label = "App" }: { label?: string }) {
  return (
    <NavigationMenu orientation="vertical" aria-label={label}>
      <NavigationMenuList>
        {PLACES.map((place) => (
          <NavigationMenuItem key={place.label}>
            <NavigationMenuLink
              href="#"
              active={"active" in place}
              leading={place.icon}
              trailing={"count" in place ? place.count : undefined}
            >
              {place.label}
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

const destinations = {
  Home: ["Recent files", "Autumn campaign", "Brand guidelines", "Icon library"],
  Inbox: ["Inbox", "Mila shared a file", "Leo requested access"],
  Settings: ["Settings", "Workspace", "Notifications", "Appearance"],
  Profile: ["Profile", "Avery Park", "Designer"],
} as const;

/**
 * A vertical list of places with the current one marked, a nested list, a
 * disabled place, and an action drawn as a link.
 */
export const States: StoryObj = {
  render: function Workspace() {
    const [current, setCurrent] = useState<
      keyof typeof destinations | "Feedback"
    >("Home");
    return (
      <div className="flex max-w-full flex-wrap items-start gap-5">
        <div className="w-48">
          <NavigationMenu orientation="vertical" aria-label="App">
            <NavigationMenuList>
              {PLACES.map((place) => (
                <NavigationMenuItem key={place.label}>
                  <NavigationMenuLink
                    href={`#${place.label.toLowerCase()}`}
                    active={current === place.label}
                    onClick={(event) => {
                      event.preventDefault();
                      setCurrent(place.label);
                    }}
                    leading={place.icon}
                    trailing={"count" in place ? place.count : undefined}
                  >
                    {place.label}
                  </NavigationMenuLink>
                  {place.label === "Settings" ? (
                    <NavigationMenuList>
                      <NavigationMenuItem>
                        <NavigationMenuLink
                          href="#profile"
                          active={current === "Profile"}
                          onClick={(event) => {
                            event.preventDefault();
                            setCurrent("Profile");
                          }}
                        >
                          Profile
                        </NavigationMenuLink>
                      </NavigationMenuItem>
                      <NavigationMenuItem>
                        <NavigationMenuLink aria-disabled="true">
                          Billing
                        </NavigationMenuLink>
                      </NavigationMenuItem>
                    </NavigationMenuList>
                  ) : null}
                </NavigationMenuItem>
              ))}
              <NavigationMenuItem>
                <NavigationMenuLink
                  leading={<IconMessageCircle />}
                  render={<button type="button" />}
                  onClick={() => setCurrent("Feedback")}
                >
                  Send feedback
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>
        <section
          className="grid w-56 max-w-full gap-3 rounded-control border border-line-subtle p-4 text-xs"
          aria-live="polite"
        >
          {current === "Feedback" ? (
            <label className="grid gap-2">
              Feedback
              <TextArea placeholder="What could we improve?" />
            </label>
          ) : (
            <>
              <strong>{destinations[current][0]}</strong>
              {destinations[current].slice(1).map((entry) => (
                <span key={entry} className="text-fg-muted">
                  {entry}
                </span>
              ))}
            </>
          )}
        </section>
      </div>
    );
  },
};

/** The current place takes the nearest color's soft tint and text step. */
export const Colors: StoryObj = {
  render: () => (
    <div className="grid grid-cols-3 gap-6">
      {COLORS.map((color) => (
        <div
          key={color}
          data-color={color}
          className="flex w-48 flex-col gap-1"
        >
          <span className="text-xs text-fg-muted">{color}</span>
          <Places label={`App, ${color}`} />
        </div>
      ))}
    </div>
  ),
};
