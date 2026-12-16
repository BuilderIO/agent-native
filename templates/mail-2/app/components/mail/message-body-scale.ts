export function messageBodyScale(availableWidth: number, contentWidth: number) {
  return availableWidth > 0 &&
    contentWidth > availableWidth &&
    contentWidth <= availableWidth * 1.25 + 2
    ? availableWidth / contentWidth
    : 1;
}
