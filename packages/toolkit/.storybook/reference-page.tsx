import {
  Canvas,
  Controls,
  Description,
  DocsContext,
  Markdown,
  Source,
  Title,
} from "@storybook/addon-docs/blocks";
import { useContext, type ReactNode } from "react";

import routes from "../../design-system-react/dist/routes.json";
import { guidance } from "../../design-system-react/scripts/guidance.js";
import { standaloneImports } from "./public-imports.js";
import {
  comparisons,
  introductions,
  walkthroughs,
} from "./reference-examples.js";
import { guideUrl, referenceMarkdown } from "./reference-markdown.js";

const examples = import.meta.glob<string>(
  "../../design-system-react/dist/examples/*.tsx",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);
const guides = import.meta.glob<string>(
  "../../design-system-react/dist/components/*.md",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

function reference(title: string) {
  const route = routes.find((r) => r.title === title);
  if (!route) return;
  const { id } = route;
  const guide =
    guides["../../design-system-react/dist/components/" + id + ".md"];
  const code =
    examples["../../design-system-react/dist/examples/" + id + ".tsx"];
  if (!guide || !code)
    throw new Error("Build the React documentation and example for " + id);
  const usage = guide.match(
    /^## Usage\n([\s\S]*?)^## Choosing this component$/m,
  )?.[1];
  if (!usage) throw new Error("Missing usage guide for " + id);
  return {
    ...route,
    entry: guidance[id],
    guide: referenceMarkdown(usage),
    api: guide
      .split("\n## Public API\n")[1]
      ?.replace(/^\[.+\]\(\.\.\/(?:examples|ui)\/.+\)$/gm, "")
      .trim(),
    code: code.trim(),
  };
}

function Sample({
  code,
  primary,
  moduleId,
}: {
  code?: string;
  primary?: ReactNode;
  moduleId?: string;
}) {
  return (
    <div className="ds-sample" id="preview">
      {primary}
      {code && (
        <div className="ds-sample-code">
          {moduleId ? (
            <div className="ds-source-label">
              <span>Standalone example</span>
              <a
                href={"./examples/" + moduleId + ".tsx"}
                target="_blank"
                rel="noreferrer"
              >
                {moduleId}.tsx
              </a>
            </div>
          ) : (
            <div className="ds-source-label">
              {code.includes("@agent-native/toolkit/")
                ? "Toolkit example · Requires @agent-native/toolkit"
                : "React example"}
            </div>
          )}
          <Source language="tsx" code={code} dark={false} />
        </div>
      )}
    </div>
  );
}

type ExampleLink = { id: string; name: string };
function ExampleLinks({ items }: { items: ExampleLink[] }) {
  return (
    <ul className="ds-example-links">
      {items.map(({ id, name }) => (
        <li key={id}>
          <a href={"./?path=/story/" + id} target="_top">
            {name}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Reference({
  title,
  heading,
  primary,
  description,
  source,
  controls,
  comparison,
  stories = [],
}: {
  title: string;
  heading: ReactNode;
  primary?: ExampleLink;
  description?: string;
  source?: string;
  controls?: string[];
  comparison?: ReactNode;
  stories?: ExampleLink[];
}) {
  const ref = reference(title);
  const entry = ref?.entry;
  const purpose = introductions[title] ?? entry?.purpose;
  const walkthrough = ref && walkthroughs[ref.id];
  const guide = ref?.guide ?? (description && standaloneImports(description));
  const fence = /^`{3}tsx?\s*\n([\s\S]*?)\n`{3}/m;
  const snippet = guide?.match(fence)?.[1]?.trim();
  const code = ref?.code ?? source ?? snippet;
  const prose =
    snippet && (ref || snippet === code)
      ? guide?.replace(fence, "").trim()
      : guide;
  const recipes =
    ref?.recipes.map(({ story, task }) => ({ id: story, name: task })) ?? [];
  return (
    <div
      className="ds-reference"
      data-module={ref?.id}
      data-collection={title.split("/")[0]}
      data-page={primary?.id}
    >
      {heading}
      <header className="ds-reference-header">
        {purpose && <p>{purpose}</p>}
        <nav aria-label="On this page">
          {prose && <a href="#usage">Usage</a>}
          {stories.length > 0 && <a href="#examples">Examples</a>}
          {controls && <a href="#controls">Controls</a>}
          {ref && <a href="#api">API</a>}
          {entry && <a href="#choosing">When to use</a>}
          {entry?.composition && <a href="#composition">Composition</a>}
          {entry?.host && <a href="#state">State</a>}
          {entry?.accessibility && <a href="#accessibility">Accessibility</a>}
          {recipes.length > 0 && <a href="#recipes">Recipes</a>}
          {ref && (
            <a
              className="ds-reference-source"
              href={"./components/" + ref.id + ".md"}
              target="_blank"
              rel="noreferrer"
            >
              Markdown
            </a>
          )}
          {walkthrough && (
            <a href={"./?path=/story/" + walkthrough.story} target="_top">
              {walkthrough.name}
            </a>
          )}
          {primary && (
            <a href={"./?path=/story/" + primary.id} target="_top">
              Open story
            </a>
          )}
        </nav>
      </header>
      <Sample
        code={code}
        moduleId={ref?.id}
        primary={
          primary && (
            <Canvas
              layout="fullscreen"
              withToolbar={false}
              sourceState={code ? "none" : "hidden"}
              story={{ __primary: true }}
            />
          )
        }
      />
      {prose ? (
        <>
          <h2 id="usage">Usage</h2>
          <Markdown>{prose}</Markdown>
        </>
      ) : (
        !ref && !guide && <Description />
      )}
      {stories.length > 0 && (
        <section>
          <h2 id="examples">Examples</h2>
          {comparison}
          <nav aria-label="More examples">
            <ExampleLinks items={stories} />
          </nav>
        </section>
      )}
      {recipes.length > 0 && (
        <>
          <h2 id="recipes">Working examples</h2>
          <ExampleLinks items={recipes} />
        </>
      )}
      {controls && (
        <>
          <h2 id="controls">Controls</h2>
          <p>
            Changes apply to the <a href="#preview">first preview</a>. The code
            sample stays unchanged.
          </p>
          <div className="ds-controls">
            <Controls include={controls} />
          </div>
        </>
      )}
      {ref && (
        <>
          <h2 id="api">API reference</h2>
          <p>
            <code>@agent-native/design-system-react/{ref.id}</code>
            {"  ·  "}
            <a
              href={"./ui/base-ui/" + ref.id + ".d.ts"}
              target="_blank"
              rel="noreferrer"
            >
              TypeScript declarations
            </a>
          </p>
          {ref.api && <Markdown>{ref.api}</Markdown>}
        </>
      )}
      {entry && (
        <>
          <h2 id="choosing">When to use</h2>
          <p>{entry.useWhen}</p>
          <p>
            <strong>Alternative</strong> — {entry.avoidWhen}
          </p>
          {entry.composition && (
            <>
              <h2 id="composition">Composition</h2>
              <p>{entry.composition}</p>
            </>
          )}
          {entry.host && (
            <>
              <h2 id="state">Application state</h2>
              <p>{entry.host}</p>
            </>
          )}
          {entry.accessibility && (
            <>
              <h2 id="accessibility">Accessibility</h2>
              <p>{entry.accessibility}</p>
            </>
          )}
          {entry.related.length > 0 && (
            <>
              <h2>Related guides</h2>
              <ul className="ds-example-links">
                {entry.related.map((name) => (
                  <li key={name}>
                    <a href={guideUrl(name)} target="_top">
                      {routes
                        .find((r) => r.id === name)
                        ?.title.split("/")
                        .at(-1) ?? name}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function ModuleGuide({ title }: { title: string }) {
  return (
    <Reference title={title} heading={<h1>{title.split("/").at(-1)}</h1>} />
  );
}

export default function ReferencePage() {
  const stories = useContext(DocsContext)
    .componentStories()
    .filter((story) => story.tags.includes("autodocs"));
  if (stories.length === 0) return <Title />;
  const [primary, ...variants] = stories;
  const editable = Object.entries(primary.argTypes).flatMap(([name, arg]) => {
    if (!arg.control || arg.table?.disable) return [];
    const control =
      typeof arg.control === "string" ? { type: arg.control } : arg.control;
    if (!control.type || control.disable || control.type === "object")
      return [];
    return [name];
  });
  const featured = variants.find((story) => comparisons[story.id]);
  return (
    <Reference
      title={primary.title}
      heading={
        primary.title === "Components/Menu/Craft" ? (
          <h1>Menu states</h1>
        ) : (
          <Title />
        )
      }
      comparison={
        featured && (
          <>
            <p>{comparisons[featured.id]}</p>
            <div className="ds-sample ds-comparison">
              <Canvas
                of={featured.moduleExport}
                layout="fullscreen"
                withToolbar={false}
                sourceState="none"
                story={{ autoplay: false }}
              />
            </div>
          </>
        )
      }
      primary={primary}
      description={primary.parameters.docs?.description?.component}
      source={primary.parameters.docs?.source?.code}
      controls={
        primary.parameters.docs?.story?.inline !== false && editable.length
          ? editable
          : undefined
      }
      stories={variants}
    />
  );
}
