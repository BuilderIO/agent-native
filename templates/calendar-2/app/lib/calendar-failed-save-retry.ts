export function createCalendarFailedSaveRetries(
  dismiss: (toastId: string | number) => void,
) {
  const writeCounts = new Map<string, number>();
  const offers = new Map<string, string | number>();
  const withdraw = (eventId: string) => {
    const toastId = offers.get(eventId);
    if (toastId === undefined) return;
    offers.delete(eventId);
    dismiss(toastId);
  };
  return {
    noteWrite(eventId: string) {
      writeCounts.set(eventId, (writeCounts.get(eventId) ?? 0) + 1);
      withdraw(eventId);
    },
    watchNextWrite(eventId: string) {
      const next = (writeCounts.get(eventId) ?? 0) + 1;
      return () => writeCounts.get(eventId) === next;
    },
    offer(eventId: string, show: () => string | number) {
      withdraw(eventId);
      offers.set(eventId, show());
    },
    withdrawAll() {
      for (const eventId of [...offers.keys()]) withdraw(eventId);
    },
  };
}
