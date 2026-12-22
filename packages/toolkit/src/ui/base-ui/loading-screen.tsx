import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";

import { partClassName } from "./part-class.js";
import { Progress } from "./progress.js";

export interface LoadingScreenProps extends useRender.ComponentProps<"div"> {
  /** Names the wait for assistive technology and labels the bar. */
  label: string;
  /**
   * The bar under the mark: `0`-`100` fills it as the work reports, `null`
   * shows an indeterminate bar, and leaving it out shows the mark alone.
   */
  value?: number | null;
  /** The brand mark, drawn at 40px and breathing until the wait ends. */
  children?: React.ReactNode;
}

/**
 * The full-area wait for a document that is still opening. It stays invisible
 * for its first 200ms (`--loading-screen-delay`), so a quick open never shows
 * it, then fades in; it holds the brand mark and, when the work can report it,
 * a progress bar.
 *
 * @import import { LoadingScreen } from "@agent-native/toolkit/ui/base-ui/loading-screen";
 */
function LoadingScreen(props: LoadingScreenProps) {
  const { label, value, children, render, className, ...rest } = props;
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        className: partClassName("loading-screen", className) as string,
        role: "status",
        "aria-busy": true,
        "aria-label": label,
        children: (
          <>
            <span className="loading-screen-mark" aria-hidden="true">
              {children}
            </span>
            {value === undefined ? null : (
              <div className="loading-screen-progress">
                <Progress value={value} aria-label={label} />
              </div>
            )}
          </>
        ),
      },
      rest,
    ),
  });
}

export { LoadingScreen };
