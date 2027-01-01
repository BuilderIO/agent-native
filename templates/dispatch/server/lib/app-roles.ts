import { defineAppPermissions } from "@agent-native/core/authorization";
import { defineAppRoles } from "@agent-native/core/org";

import { dispatchAccessDescriptor } from "../../shared/app-roles.js";

export const dispatchPermissions = defineAppPermissions({
  appId: "dispatch",
  label: "Dispatch",
  defaultOrgAccess: "all-members",
  allowOrgAdmins: true,
  roles: {
    admin: { label: "Dispatch admin" },
  },
  permissions: {
    administer: {
      label: "Administer Dispatch",
      roles: ["admin"],
    },
  },
});

export const dispatchAccess = defineAppRoles(dispatchAccessDescriptor, {
  allowOrgAdmins: true,
});
