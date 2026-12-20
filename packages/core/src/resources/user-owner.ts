export function isPersonalResourceOwner(owner: string) {
  return !/^(?:__organization__:|__shared__$|__workspace__)/i.test(
    owner.trim(),
  );
}
