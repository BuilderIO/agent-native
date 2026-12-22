import { BlockRegistry } from "@agent-native/core/blocks/server";

import { clipEmbedBlock } from "@/components/editor/clip-embed/ClipEmbedBlock";
import { formQuestionBlock } from "@/components/editor/form-canvas/FormQuestionBlock";
import { linkCardBlock } from "@/components/editor/link-card/LinkCardBlock";

export const formLinkBlockRegistry = new BlockRegistry();

formLinkBlockRegistry.register(formQuestionBlock);
formLinkBlockRegistry.register(clipEmbedBlock);
formLinkBlockRegistry.register(linkCardBlock);
