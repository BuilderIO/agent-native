const PROJECT_CAP = /limited to \d+ projects/i;

export const APP_LIMIT_CODE = "app_limit_reached";

export function isProjectCapError(error: unknown): boolean {
  return PROJECT_CAP.test(
    error instanceof Error ? error.message : String(error),
  );
}

export function designCopyForFusionError(message: string): string {
  if (PROJECT_CAP.test(message)) {
    return "You've reached the number of apps your plan allows. Delete an app to create another.";
  }
  return message;
}

export function failureMessage(error: unknown): string {
  return designCopyForFusionError(
    error instanceof Error ? error.message : String(error),
  );
}
