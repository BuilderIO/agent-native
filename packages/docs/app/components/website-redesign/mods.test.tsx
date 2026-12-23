// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import enUS from "../../i18n/en-US";
import { Mods } from "./mods";

afterEach(cleanup);

const { versions } = enUS.homepage.mods;
const { pauseFilm, playFilm } = enUS.desktopHome;

const chosen = () =>
  screen
    .getAllByRole("button", { pressed: true })
    .map((button) => button.textContent);

function mount() {
  return render(
    <MemoryRouter>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="en-US"
        initialPreference="en-US"
        initialMessages={enUS}
        persistPreference={false}
      >
        <Mods />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  ).container;
}

async function finishTurn(container: HTMLElement) {
  const fill = container.querySelector(".framework-mods-fill");
  if (!fill) throw new Error("No version is taking its turn");
  await act(async () => {
    for (const type of ["animationend", "webkitAnimationEnd"]) {
      fireEvent(fill, new Event(type, { bubbles: true }));
    }
  });
}

it("shows each version in turn and starts again", async () => {
  const container = mount();
  expect(chosen()).toEqual([versions.family]);
  await finishTurn(container);
  expect(chosen()).toEqual([versions.freelancer]);
  await finishTurn(container);
  expect(chosen()).toEqual([versions.day]);
  await finishTurn(container);
  expect(chosen()).toEqual([versions.family]);
});

it("stays on the version someone chooses until they press play", async () => {
  const container = mount();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: versions.day }));
  });
  expect(chosen()).toEqual([versions.day]);
  expect(container.querySelector("[data-paused]")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: playFilm }));
  expect(container.querySelector("[data-paused]")).toBeNull();
  expect(screen.getByRole("button", { name: pauseFilm })).toBeTruthy();
});
