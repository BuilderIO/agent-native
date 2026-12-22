import { defineEventHandler, setResponseStatus, getMethod } from "h3";

import {
  handleListResources,
  handleGetResourceTree,
  handleGetEffectiveResourceContext,
  handleGetResource,
  handleCreateResource,
  handleUpdateResource,
  handleDeleteResource,
  handleUploadResource,
  handleExportResourcePack,
  handleImportResourcePack,
} from "../resources/handlers.js";
import { handleSkillImport } from "../resources/skill-import-handler.js";
import {
  getH3App,
  markDefaultPluginProvided,
} from "./framework-request-handler.js";

type NitroPluginDef = (nitroApp: any) => void | Promise<void>;

export function createResourcesPlugin(): NitroPluginDef {
  return async (nitroApp: any) => {
    markDefaultPluginProvided(nitroApp, "resources");

    getH3App(nitroApp).use(
      "/_agent-native/resources/effective",
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return handleGetEffectiveResourceContext(event);
      }),
    );

    getH3App(nitroApp).use(
      "/_agent-native/resources/tree",
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return handleGetResourceTree(event);
      }),
    );

    getH3App(nitroApp).use(
      "/_agent-native/resources/upload",
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return handleUploadResource(event);
      }),
    );

    getH3App(nitroApp).use(
      "/_agent-native/resources/export-pack",
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return handleExportResourcePack(event);
      }),
    );

    getH3App(nitroApp).use(
      "/_agent-native/resources/import-pack",
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return handleImportResourcePack(event);
      }),
    );

    getH3App(nitroApp).use(
      "/_agent-native/resources/skills-import",
      defineEventHandler(async (event) => {
        if (getMethod(event) !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        return handleSkillImport(event);
      }),
    );

    getH3App(nitroApp).use(
      "/_agent-native/resources",
      defineEventHandler(async (event) => {
        const method = getMethod(event);
        const raw = (event.path || "/").split("?")[0];
        const subPath = raw.replace(/^\//, "");

        if (!subPath || subPath === "") {
          if (method === "GET") return handleListResources(event);
          if (method === "POST") return handleCreateResource(event);
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }

        if (
          subPath === "effective" ||
          subPath === "tree" ||
          subPath === "upload" ||
          subPath === "export-pack" ||
          subPath === "import-pack" ||
          subPath === "skills-import"
        )
          return;

        event.context.params = { ...event.context.params, id: subPath };

        if (method === "GET") return handleGetResource(event);
        if (method === "PUT") return handleUpdateResource(event);
        if (method === "DELETE") return handleDeleteResource(event);

        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }),
    );
  };
}

export const defaultResourcesPlugin: NitroPluginDef = createResourcesPlugin();
