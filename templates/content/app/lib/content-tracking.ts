import { isWorkingCopyRoute } from "./working-copies";

const FORM_LINK_PATH = /(?:^|\/)form\/[^/]+\/?$/;

export function shouldCaptureContentPath(pathname: string): boolean {
  return !FORM_LINK_PATH.test(pathname) && !isWorkingCopyRoute(pathname);
}
