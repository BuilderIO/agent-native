import type { SVGProps } from "react";

export function PenToolIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill="currentColor"
        d="M11 1C11.5523 1 12 1.4477 12 2V6.21191C12 6.3712 11.9617 6.5283 11.8887 6.66992L8.38867 13.458C8.03951 14.1351 7.1101 14.1776 6.68848 13.585L6.61133 13.458L3.11133 6.66992C3.03833 6.5283 3 6.3712 3 6.21191V2C3.00001 1.4477 3.4477 1 4 1H11ZM4 6.21191L7 12.0303V8.64453C6.5588 8.45153 6.25 8.01241 6.25 7.5C6.25 6.8096 6.8096 6.25 7.5 6.25C8.1904 6.25 8.75 6.8096 8.75 7.5C8.75 8.01241 8.4412 8.45153 8 8.64453V12.0303L11 6.21191V2H4V6.21191Z"
      />
    </svg>
  );
}
