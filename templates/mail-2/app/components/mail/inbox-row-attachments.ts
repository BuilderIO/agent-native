export const ATTACHMENT_CARD_WIDTH = 184;
export const ATTACHMENT_CARD_GUTTER = 8;
const CARD_STEP = ATTACHMENT_CARD_WIDTH + ATTACHMENT_CARD_GUTTER;

export interface AttachmentStripState {
  index: number;
  offset: number;
}

export const ATTACHMENT_STRIP_START: AttachmentStripState = {
  index: 0,
  offset: 0,
};

function pageSize(outerWidth: number, offset: number) {
  const usable = offset === 0 ? outerWidth - outerWidth * 0.225 : outerWidth;
  return Math.max(1, Math.floor(usable / CARD_STEP));
}

function maxOffset(outerWidth: number, innerWidth: number) {
  return innerWidth - outerWidth;
}

export function attachmentStripCanGoBack(state: AttachmentStripState) {
  return state.offset > 0;
}

export function attachmentStripCanGoForward(
  state: AttachmentStripState,
  outerWidth: number,
  innerWidth: number,
) {
  return maxOffset(outerWidth, innerWidth) > state.offset;
}

export function attachmentStripBack(
  state: AttachmentStripState,
  outerWidth: number,
): AttachmentStripState {
  const index = state.index - pageSize(outerWidth, state.offset);
  if (index < 0) return ATTACHMENT_STRIP_START;
  return { index, offset: index * CARD_STEP };
}

export function attachmentStripForward(
  state: AttachmentStripState,
  outerWidth: number,
  innerWidth: number,
): AttachmentStripState {
  const index = state.index + pageSize(outerWidth, state.offset);
  const offset = index * CARD_STEP;
  const limit = maxOffset(outerWidth, innerWidth);
  if (offset <= limit) return { index, offset };
  return { index: Math.ceil(limit / CARD_STEP), offset: limit };
}
