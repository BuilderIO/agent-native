import { isValidRecipientAddress } from "../compose/RecipientAutocomplete";

// A complete address still sitting in the To input counts as a recipient for any save.
export function withPendingRecipient(to: string, pending: string): string {
  const address = pending.trim();
  if (!isValidRecipientAddress(address)) return to;
  const lower = address.toLowerCase();
  if (to.toLowerCase().includes(lower)) return to;
  return to.trim() ? `${to.trim()}, ${address}` : address;
}
