import type { CollapseTarget } from "./use-row-collapse";

const ROW = ".mail-row-shell[data-mail-thread-id]";
const DATE_HEADING = "[data-date-group]";
const SECTION_HEADING = ".mail-priority-section";

export function virtualCollapseTargets(
  container: HTMLElement,
  rows: ReadonlyArray<{
    id: string;
    size: number;
    hasHeading: boolean;
    hasNextHeading: boolean;
    headingLeaves: boolean;
  }>,
  defaultHeadingSize: number,
): CollapseTarget[] {
  const wrappers = new Map<
    number,
    { wrapper: HTMLElement; row: HTMLElement }
  >();
  let headingSize: number | undefined;
  for (const wrapper of container.querySelectorAll<HTMLElement>(
    ":scope > [data-index]",
  )) {
    const index = Number(wrapper.dataset.index);
    const row = wrapper.querySelector<HTMLElement>(ROW);
    if (!row) continue;
    wrappers.set(index, { wrapper, row });
    if (headingSize === undefined && rows[index]?.hasHeading)
      headingSize = row.offsetTop;
  }
  const heading = headingSize ?? defaultHeadingSize;
  return rows.map((entry, index) => {
    const mounted = wrappers.get(index);
    return {
      id: entry.id,
      size: entry.size,
      heading: entry.hasHeading ? heading : 0,
      nextHeading: entry.hasNextHeading ? heading : 0,
      move: mounted ? [mounted.wrapper] : [],
      fade: !mounted
        ? []
        : entry.headingLeaves
          ? ([...mounted.wrapper.children] as HTMLElement[])
          : [mounted.row],
    };
  });
}

export function flowCollapseTargets(
  container: HTMLElement,
  options: {
    headingLabels: ReadonlySet<string>;
    hasNextHeading: (threadId: string) => boolean;
  },
): CollapseTarget[] {
  // Priority sections wrap both flow rows and absolute virtual rows. Their
  // section boxes span many messages, so measure the swiped row itself.
  if (
    container.querySelector(
      `[data-priority-section-wrapper] ${ROW}[data-swipe-committing]`,
    )
  ) {
    return Array.from(
      container.querySelectorAll<HTMLElement>(`${SECTION_HEADING}, ${ROW}`),
      (element, index) => ({
        id: element.dataset.mailThreadId ?? `static-${index}`,
        size: element.getBoundingClientRect().height,
        heading: 0,
        nextHeading: 0,
        move: [element],
        fade: [element],
      }),
    );
  }
  const children = ([...container.children] as HTMLElement[]).map(
    (element) => ({ element, box: element.getBoundingClientRect() }),
  );
  const targets: CollapseTarget[] = [];
  let pending: { element: HTMLElement; size: number } | null = null;
  let row: CollapseTarget | null = null;
  let headingSize = 0;
  for (const [index, { element, box }] of children.entries()) {
    const size = (children[index + 1]?.box.top ?? box.bottom) - box.top;
    if (element.matches(DATE_HEADING)) {
      pending = { element, size };
      headingSize ||= size;
      continue;
    }
    const threadId = element.matches(ROW) && element.dataset.mailThreadId;
    if (threadId) {
      row = {
        id: threadId,
        size: size + (pending?.size ?? 0),
        heading: pending?.size ?? 0,
        nextHeading: 0,
        move: pending ? [pending.element, element] : [element],
        fade:
          pending && !options.headingLabels.has(pending.element.textContent)
            ? [pending.element, element]
            : [element],
      };
      targets.push(row);
      pending = null;
    } else if (row && !element.matches(SECTION_HEADING)) {
      row.size += size;
      row.move.push(element);
      row.fade.push(element);
    } else {
      row = null;
      targets.push({
        id: `static-${index}`,
        size,
        heading: 0,
        nextHeading: 0,
        move: [element],
        fade: [],
      });
    }
  }
  for (const target of targets) {
    if (options.hasNextHeading(target.id)) target.nextHeading = headingSize;
  }
  return targets;
}
