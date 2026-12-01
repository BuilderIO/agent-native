export type DesignRole = "owner" | "editor" | "commenter";

export async function designRoleFor(
  _designId: string,
): Promise<DesignRole | null> {
  throw new Error("designRoleFor is not built yet");
}
