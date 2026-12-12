import * as React from "react";

/**
 * Wraps the text among a control's children in one `.button-label` element, so
 * a label wider than its control ellipsizes inside the control's padding while
 * icons keep their size. Adjacent text stays one label, which keeps `Export {name}`
 * a single flex item instead of two separated by the control's gap.
 */
export function labelChildren(children: React.ReactNode): React.ReactNode {
  const out: React.ReactNode[] = [];
  let text = "";
  const flush = () => {
    if (text === "") return;
    out.push(
      <span key={`label-${out.length}`} className="button-label">
        {text}
      </span>,
    );
    text = "";
  };
  for (const child of React.Children.toArray(children)) {
    if (typeof child === "string" || typeof child === "number") {
      text += String(child);
      continue;
    }
    flush();
    out.push(child);
  }
  flush();
  return out;
}
