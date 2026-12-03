const FORM_LINK_PATH = /(?:^|\/)form\/[^/]+\/?$/;

const WORKING_COPY_PATH = /(?:^|\/)working-copy\/?$/;

export function shouldCaptureContentPath(pathname: string): boolean {
  return !FORM_LINK_PATH.test(pathname) && !WORKING_COPY_PATH.test(pathname);
}
