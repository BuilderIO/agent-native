export const DESIGN_MUTATION_REQUIRED_DIRECTIVE =
  "Completion for this turn requires a successful mutating Design action; a text-only reply is not completion.";

export const VARIANT_PICK_RETRY =
  "Only if edit-design explicitly rejects the first batch and confirms no edits were saved, call get-design-snapshot once more for the same kept fileId and retry the entire rejected batch once with unique context. Never repeat cleanup or retry an uncertain write. Stop after the first successful edit-design save.";
