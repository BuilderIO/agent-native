import { resolveAccess } from "@agent-native/core/sharing";

export type DesignRole = "owner" | "editor" | "commenter";

const ROLE_BY_ACCESS: Record<string, DesignRole> = {
  owner: "owner",
  admin: "owner",
  editor: "editor",
  commenter: "commenter",
};

export async function designRoleFor(
  designId: string,
): Promise<DesignRole | null> {
  const access = await resolveAccess("design", designId, undefined, {
    skipResourceBody: true,
  });
  return (access && ROLE_BY_ACCESS[access.role]) || null;
}
