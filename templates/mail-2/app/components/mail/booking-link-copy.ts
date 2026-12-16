export async function copyBookingLink(
  url: string,
  failedMessage: string,
  notify: (message: string) => void,
): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    notify(`${failedMessage} ${url}`);
    return;
  }
  notify(`Copied booking link: ${url}`);
}
