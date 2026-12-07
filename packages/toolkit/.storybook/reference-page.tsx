import {
  Controls,
  Description,
  DocsContext,
  Markdown,
  Primary,
  Title,
} from "@storybook/addon-docs/blocks";
import { useContext } from "react";

import { standaloneImports } from "./public-imports.js";

export default function ReferencePage() {
  const stories = useContext(DocsContext).componentStories();
  const guide = stories[0]?.parameters.docs?.description?.component;
  const examples = stories
    .slice(1)
    .filter((story) => story.tags.includes("autodocs"));
  return (
    <>
      <Title />
      <Primary />
      {typeof guide === "string" ? (
        <Markdown>{standaloneImports(guide)}</Markdown>
      ) : (
        <Description />
      )}
      <Controls />
      {examples.length > 0 && (
        <nav aria-label="More examples" className="sbdocs-content">
          <h2>More examples</h2>
          <ul>
            {examples.map(({ id, name }) => (
              <li key={id}>
                <a href={`./?path=/story/${id}`} target="_top">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
