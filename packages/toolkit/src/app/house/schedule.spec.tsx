// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { ScheduleEventContent } from "./schedule";

it.each([true, false])(
  "leaves the calendar event as the only interactive element (inline = %s)",
  (inline) => {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      <button aria-label="Full title, 11 to 12">
        <ScheduleEventContent
          inline={inline}
          title={<strong>Full title</strong>}
          time="11 – 12"
        />
      </button>,
    );
    expect(host.querySelectorAll("button,a,input,[tabindex]")).toHaveLength(1);
    expect(
      host
        .querySelector("[data-house-schedule]")
        ?.getAttribute("data-house-schedule"),
    ).toBe(inline ? "inline" : "stacked");
    expect(
      host.querySelector("[data-schedule-title] strong")?.textContent,
    ).toBe("Full title");
    expect(host.querySelector("[data-schedule-time]")?.textContent).toBe(
      "11 – 12",
    );
  },
);

it("gives the time the full row when the app omits a title", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <ScheduleEventContent inline title={null} time="09:00" />,
  );
  expect(
    host.querySelector("[data-schedule-time]:only-child")?.textContent,
  ).toBe("09:00");
});
