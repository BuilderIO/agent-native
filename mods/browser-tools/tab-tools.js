(() => {
  const webPage = (tab) => !tab.incognito && /^https?:\/\//.test(tab.url);
  const site = (tab) => new URL(tab.url).hostname;
  const time = (date) =>
    date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  function pageLabel(element, tab, detail = site(tab)) {
    const label = element("div", null, "stack");
    label.append(
      element("span", tab.title || site(tab)),
      element("span", detail, "muted"),
    );
    label.title = tab.title || site(tab);
    return label;
  }

  function pageHeader(element, tab) {
    const header = element("div", null, "stack site page-header");
    header.append(
      element("h2", tab.title || site(tab)),
      element("small", site(tab)),
    );
    return header;
  }

  globalThis.browserTools.snooze = async ({
    browser,
    tab,
    root,
    element,
    button,
    done,
  }) => {
    const send = (message) => browser.runtime.sendMessage(message);
    async function schedule(when) {
      await send({
        type: "snooze",
        tabId: tab.id,
        url: tab.url,
        when: when.getTime(),
      });
      window.close();
    }

    if (webPage(tab) && !tab.pinned) {
      root.append(pageHeader(element, tab));
      const now = new Date();
      const morning = (days) =>
        new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 9);
      const tomorrow = morning(1);
      const monday = morning(8 - (now.getDay() || 7));
      const end = new Date(now).setHours(23, 59, 0, 0);
      const later = new Date(Math.min(now.getTime() + 7200000, end));
      function choice(name, hint, run) {
        const row = button("", run, "row setting snooze-choice");
        row.append(element("span", name), element("small", hint));
        root.append(row);
        return row;
      }
      const today = choice("Later today", time(later), () => schedule(later));
      today.disabled = later <= now;
      const next = choice(
        "Tomorrow 9 AM",
        tomorrow.toLocaleDateString(undefined, { weekday: "long" }),
        () => schedule(tomorrow),
      );
      choice(
        "Next week",
        monday.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        }) +
          " · " +
          time(monday),
        () => schedule(monday),
      );
      const custom = element("div", null, "row setting");
      custom.hidden = true;
      const input = element("input");
      input.type = "datetime-local";
      input.setAttribute("aria-label", "Wake at");
      const localTime = (date) =>
        new Date(date.getTime() - date.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
      input.value = localTime(tomorrow);
      input.min = localTime(new Date(now.getTime() + 60000));
      input.required = true;
      custom.append(
        input,
        button(
          "Snooze",
          () => {
            if (input.reportValidity()) return schedule(new Date(input.value));
          },
          "primary",
        ),
      );
      const toggle = choice("Custom", "Choose date and time", () => {
        custom.hidden = !custom.hidden;
        toggle.setAttribute("aria-expanded", String(!custom.hidden));
        if (!custom.hidden) input.focus();
      });
      toggle.setAttribute("aria-expanded", "false");
      root.append(custom);
      (today.disabled ? next : today).focus();
    } else {
      root.append(
        element("p", "Choose an unpinned web page to snooze.", "muted"),
      );
    }

    const entries = await send({ type: "snoozed" });
    if (!entries.length) return;
    const list = element("div", null, "list snoozed");
    list.append(element("h2", "Snoozed"));
    for (const entry of entries.sort((a, b) => a.when - b.when)) {
      const row = element("div", null, "row tab");
      const wake = new Date(entry.when);
      const date = wake.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
      const action = button(
        "Wake now",
        async () => {
          await send({ type: "wake", id: entry.id });
          row.remove();
          if (list.childElementCount === 1) list.remove();
          done("");
        },
        "quiet",
      );
      row.append(pageLabel(element, entry, date + " · " + time(wake)), action);
      list.append(row);
    }
    root.append(list);
  };

  globalThis.browserTools.linkScrolling = async function render(api) {
    const { browser, root, tab, element, fail, done } = api;
    const send = (message) => browser.runtime.sendMessage(message);
    const linked = await send({ type: "linked" });
    const pages = linked
      ? []
      : (await browser.tabs.query({ currentWindow: true })).filter(webPage);
    const first = linked ? await browser.tabs.get(linked[0]) : tab;
    if (!webPage(first) || (!linked && pages.length < 2)) {
      root.append(
        element(
          "p",
          "Open two web pages in this window to link their scrolling.",
          "muted",
        ),
      );
      return;
    }
    const list = element("div", null, "list scroll-pages");
    const options = linked
      ? [await browser.tabs.get(linked[1])]
      : pages.filter((page) => page.id !== first.id);
    let second = options.find((page) => page.highlighted) ?? options[0];
    for (const page of options) {
      const row = element(
        !linked && options.length > 1 ? "label" : "div",
        null,
        "row tab",
      );
      if (!linked && options.length > 1) {
        const radio = element("input");
        radio.type = "radio";
        radio.name = "other";
        radio.checked = page === second;
        radio.onchange = () => {
          second = page;
        };
        row.append(radio);
      }
      row.append(pageLabel(element, page));
      list.append(row);
    }
    const footer = element("label", null, "row actions");
    const toggle = element("input");
    toggle.type = "checkbox";
    toggle.checked = Boolean(linked);
    footer.append(element("span", "Scroll together"), toggle);
    root.append(
      pageHeader(element, first),
      element("p", linked ? "Linked with" : "Link with", "muted"),
      list,
      footer,
    );
    toggle.onchange = async () => {
      toggle.disabled = true;
      done("");
      try {
        if (linked) {
          await send({ type: "unlink" });
        } else {
          const urls = [first.url, second.url];
          const origins = [
            ...new Set(
              urls.map((url) => {
                const { protocol, hostname } = new URL(url);
                return protocol + "//" + hostname + "/*";
              }),
            ),
          ];
          if (!(await browser.permissions.request({ origins })))
            throw new Error("Allow access to both pages to link scrolling.");
          await send({ type: "link", ids: [first.id, second.id], urls });
        }
        root.replaceChildren();
        await render(api);
      } catch (error) {
        toggle.checked = Boolean(linked);
        toggle.disabled = false;
        fail(error);
      }
    };
    (list.querySelector("input:checked") ?? toggle).focus();
  };
})();
