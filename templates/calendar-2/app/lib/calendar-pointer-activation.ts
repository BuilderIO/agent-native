export function acceptsDragPointer(pointerType: string): boolean {
  return pointerType === "mouse" || pointerType === "pen";
}
