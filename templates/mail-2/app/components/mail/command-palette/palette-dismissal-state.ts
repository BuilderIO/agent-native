export type PalettePointerPosition = {
  x: number;
  y: number;
};

export type PaletteClickDecision = {
  consumePendingClick: boolean;
  suppressUnderlyingClick: boolean;
};

export function getPaletteClickDecision(
  pendingPosition: PalettePointerPosition | null,
  click: PalettePointerPosition & { detail: number },
): PaletteClickDecision {
  if (!pendingPosition || click.detail === 0) {
    return {
      consumePendingClick: false,
      suppressUnderlyingClick: false,
    };
  }

  return {
    consumePendingClick: true,
    suppressUnderlyingClick:
      Math.abs(click.x - pendingPosition.x) <= 2 &&
      Math.abs(click.y - pendingPosition.y) <= 2,
  };
}
