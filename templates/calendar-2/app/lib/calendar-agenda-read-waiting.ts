export type AgendaReadState = {
  data: unknown;
  isError: boolean;
  isLoading: boolean;
};

// The background agenda read stays disabled until the week read settles. A gated
// query is neither loading nor errored, so treating it as settled paints an empty
// agenda that jumps once the real read lands.
export function isAgendaReadWaiting(
  read: AgendaReadState,
  weekReadErrored: boolean,
): boolean {
  if (read.isLoading) return true;
  return read.data === undefined && !read.isError && !weekReadErrored;
}
