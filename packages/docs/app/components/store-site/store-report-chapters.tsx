export const chapters = {
  features: "Feature coverage",
  interfaces: "Interfaces",
  "file-compatibility": "File compatibility",
  performance: "Performance",
  feedback: "User feedback",
  method: "Methodology",
};

export const chapterLabel =
  "font-mono text-xs uppercase tracking-[0.12em] text-emerald-300 light:text-emerald-800";
export const reportHeading =
  "m-0 text-balance text-3xl md:text-4xl font-medium tracking-tight";
export function Chapter({ id }: { id: keyof typeof chapters }) {
  return (
    <div className={chapterLabel + " mb-4"}>
      {String(Object.keys(chapters).indexOf(id) + 1).padStart(2, "0")} /{" "}
      {chapters[id]}
    </div>
  );
}
