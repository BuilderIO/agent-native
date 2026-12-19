// English editorial guides. The Store supplies names, images and actions separately.
type Reading = {
  lead: string;
  options: Partial<
    Record<string, { fit: string; detail: string; example?: string }>
  >;
  notes: readonly {
    title: string;
    detail: string;
    label: string;
    url: string;
  }[];
};

const guides: Partial<Record<string, Reading>> = {
  miro: {
    lead: "Do you need a shared canvas, a diagram you can revise in Git or a place to run a vote? Each calls for a different tool.",
    options: {
      excalidraw: {
        fit: "Sketch with teammates and move ideas around by hand.",
        detail:
          "While the process is still taking shape, draw the steps together in Excalidraw. Anyone can move a box or sketch a second route. Save the editable .excalidraw file alongside the image you share. The image alone may leave the next person redrawing the board.",
      },
      mermaid: {
        fit: "Keep a process diagram up to date alongside your docs.",
        detail:
          "Once the process is agreed, save the steps as Mermaid text. Paste this example into the editor, then change Review to Legal review. The layout adjusts for you. That makes revisions easy to track in Git, but you give up control over exactly where each box sits.",
        example:
          "flowchart LR\n  Draft --> Review --> Publish\n  Review --> Draft",
      },
    },
    notes: [
      {
        title: "Running a timed vote?",
        detail:
          "For a retrospective, try Puter Whiteboard. People can write notes privately, reveal them together and vote on what to discuss. It runs in the browser outside Agent-Native.",
        label: "Puter Whiteboard",
        url: "https://whiteboard.puter.com/",
      },
      {
        title: "Before you move a board",
        detail:
          "Keep Miro if your team needs to revisit comments on the original board. Export a PDF for the layout and a CSV for the sticky-note text. Try rebuilding one frame and ask a teammate to edit it before moving the rest.",
        label: "Miro’s export options",
        url: "https://help.miro.com/hc/en-us/articles/360017572754-How-to-export-your-board",
      },
    ],
  },
  lucidchart: {
    lead: "Start with the file your teammate needs to edit. A flowchart in a README, a database schema and a dependency graph each call for a different tool.",
    options: {
      mermaid: {
        fit: "Write a flowchart or sequence diagram in a document.",
        detail:
          "Paste this example into Mermaid Live Editor. Change the reply from Order number to Out of stock and the diagram updates. Keep the text with your documentation so reviewers can see which step changed. The editor chooses the spacing.",
        example:
          "sequenceDiagram\n  Shop->>Stock: Reserve item\n  Stock-->>Shop: Order number",
      },
      drawdb: {
        fit: "Model tables and relationships, then inspect the SQL.",
        detail:
          "Add Customers and Orders, connect the customer ID to each order and inspect the generated SQL. This is useful when a developer needs the keys and column types behind the picture. It’s a narrower choice for someone mapping the checkout flow.",
      },
      graphviz: {
        fit: "Map dependencies from a list of connections.",
        detail:
          "Paste these dependencies into Graphviz Online. Add another service pointing to Stock and let the layout engine route the edges. This works well when your connections come from a script. Use a canvas editor if you need to position each shape by hand.",
        example: "digraph {\n  Shop -> Stock;\n  Shop -> Payments;\n}",
      },
    },
    notes: [
      {
        title: "When to keep Lucidchart",
        detail:
          "If reviewers still edit the original document, keep it available. A PNG preserves the appearance but loses the relationships between shapes. If you need those connections, try a Visio export and check the result in a compatible editor. Recreate one branch and check that a teammate can change it before committing to a switch.",
        label: "Lucid’s export formats",
        url: "https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document",
      },
    ],
  },
};

export function alternativeGuide(slug: string) {
  return guides[slug];
}
