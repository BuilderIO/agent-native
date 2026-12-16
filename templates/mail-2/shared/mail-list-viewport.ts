export const MAIL_LIST_ROW_HEIGHT = 36;
export const MAIL_LIST_DATE_HEADER_HEIGHT = 48;

export function mailFirstPaintRowCount(height: number): number {
  return Math.min(
    100,
    Math.max(
      1,
      Math.ceil(
        (height - MAIL_LIST_DATE_HEADER_HEIGHT) / MAIL_LIST_ROW_HEIGHT,
      ) + 1,
    ),
  );
}
