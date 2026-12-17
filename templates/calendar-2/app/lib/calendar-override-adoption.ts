/**
 * When a local optimistic change should give way to the saved value.
 *
 * The rail-visibility state is `override ?? saved`, and an effect cleared the override whenever the
 * saved value changed. That also fired on the FIRST settings observation — saved going from "unknown"
 * to its stored value — which wiped a deliberate local change and, on the event page, blanked the panel
 * entirely (measured on a served build: `.calendar-right-rail` display:none with the shell initialized).
 *
 * So the first observation is only recorded: there is nothing to adopt yet, and wiping a change the
 * user just made on the strength of a value we had not seen before is exactly the bug. After that, a
 * real change from the saved side — another tab, another surface — is adopted.
 */
export type OverrideAdoption = {
  /** what the next `previousSaved` should be */
  previousSaved: boolean;
  /** whether the caller should drop its local override */
  adoptSaved: boolean;
};

export function decideOverrideAdoption(
  previousSaved: boolean | null,
  nextSaved: boolean,
): OverrideAdoption {
  if (previousSaved === null) {
    return { previousSaved: nextSaved, adoptSaved: false };
  }
  if (previousSaved !== nextSaved) {
    return { previousSaved: nextSaved, adoptSaved: true };
  }
  return { previousSaved: nextSaved, adoptSaved: false };
}
