// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { StoreActions } from "../components/store-site/store-open";
import { useStorePath } from "../components/store-site/store-site-flag";
import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskLinkedText,
  TaskStep,
  TaskStill,
} from "../components/store-site/task-guide";
import { excelCompareGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: excelCompareGuide.title + " | Agent-Native" },
  { name: "description", content: excelCompareGuide.description },
];

const media = "/store-preview/guides/compare-excel-sheets";

const chooserRows = [
  {
    situation: "Rows stayed in the same order",
    href: "#same-order",
    excel: "Conditional formatting with =NOT(EXACT(...)) or a Diff sheet",
    visual: "GridCraft with Compare sheets mod (opens .xlsx directly)",
    watchFor: "Inserting or sorting rows shifts every cell below.",
  },
  {
    situation: "Rows were inserted, removed or re-sorted",
    href: "#moved-rows",
    excel: "Duplicate check + XMATCH/INDEX/EXACT or XLOOKUP by ID",
    visual: "Univer Sheets with Compare sheets mod (paste from Excel)",
    watchFor:
      "Duplicate IDs break plain XLOOKUP; free Univer cannot open .xlsx.",
  },
] as const;

export default function Page() {
  const path = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <header className="grid gap-3 pb-5">
        <img
          decoding="async"
          loading="lazy"
          width={46}
          height={46}
          alt=""
          src="/store-preview/brands/excel.png"
        />
        <h1 className="max-w-[30ch] text-balance text-[clamp(1.875rem,3.25vw,2.75rem)] font-semibold leading-tight tracking-tight text-[var(--b-text-primary)]">
          {excelCompareGuide.title}
        </h1>
        <div className="max-w-[78ch] space-y-3 text-lg [&_a:not([aria-haspopup])]:underline!">
          <p>
            Before you compare two Excel sheets, check one thing:{" "}
            <strong>
              did the rows stay in the same order, or were rows inserted,
              removed or re-sorted?
            </strong>{" "}
            Pick the path below that matches your workbook. You can start with
            formulas inside Excel or run a visual diff on the same{" "}
            <code>.xlsx</code> file.
          </p>
        </div>
      </header>

      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-10">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            What a visual sheet diff shows
          </h2>
          <p>
            Here is an aligned two-sheet quote workbook opened in{" "}
            <a
              href={path("/apps/store/gridcraft/")}
              target="_blank"
              rel="noopener noreferrer"
            >
              GridCraft
            </a>{" "}
            with the{" "}
            <a
              href={path("/apps/mods/gridcraft-compare-sheets/")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Compare sheets
            </a>{" "}
            mod installed. Changed cells highlight in amber, added values in
            green and removed values in red, without modifying either sheet.
          </p>
          <p className="text-sm text-[var(--b-text-secondary)]">
            <strong>Mod required:</strong> Stock GridCraft does not include
            Compare sheets. Install the mod directly below, or follow the Excel
            formula paths further down with no extra apps.
          </p>
          <StoreActions
            type="mod"
            id="gridcraft-compare-sheets"
            align="start"
          />
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm">
            <a
              className="underline"
              href={media + "/quote-compare-aligned.xlsx"}
              download
            >
              Download aligned sample (.xlsx)
            </a>
            <a
              className="underline"
              href={media + "/quote-compare-reordered.xlsx"}
              download
            >
              Download reordered sample (.xlsx)
            </a>
          </div>
        </div>
        <TaskStill
          src={media + "/gridcraft-aligned-diff.webp"}
          width={1040}
          height={580}
          alt="GridCraft with Compare sheets highlighting changed cells in amber, added cells including E5 blank-to-zero and row 7 in green, and removed row 6 in red, with a top bar showing 7 changed, 7 added and 6 removed"
          caption="GridCraft with Compare sheets (mod required) comparing Q2 Quote against Q1 Quote on the aligned sample workbook."
        />
      </section>

      <section className="grid gap-4 border-t border-[var(--b-border-subtle)] py-7">
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">
          Choose your path
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-3 [&_td]:py-3 [&_td]:pe-4 [&_th]:pe-4">
            <thead>
              <tr>
                <th>Your sheets</th>
                <th>Start in Excel</th>
                <th>Visual diff option</th>
                <th>Main caveat</th>
              </tr>
            </thead>
            <tbody>
              {chooserRows.map((row) => (
                <tr key={row.href}>
                  <th scope="row" className="font-semibold">
                    <a className="underline" href={row.href}>
                      {row.situation}
                    </a>
                  </th>
                  <td>{row.excel}</td>
                  <td>{row.visual}</td>
                  <td>{row.watchFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="same-order"
        className="grid gap-6 border-t border-[var(--b-border-subtle)] py-8"
      >
        <div className="max-w-[78ch] space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--b-text-secondary)]">
            Path A
          </p>
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Rows stayed in the same order
          </h2>
          <p>
            Use cell-by-cell comparison when both sheets share the same row
            layout: edited numbers, cleared rows left in place, or new rows
            appended at the bottom. Both sheets must be in the same workbook.
          </p>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10">
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              In Excel: highlight differences or build a Diff tab
            </h3>
            <p>
              To highlight changed cells directly on the newer sheet (
              <code>Q2 Quote</code> in the aligned sample), select the full
              range starting at <code>A1</code> (<code>A1:F8</code>), then open{" "}
              <strong>
                Home → Conditional Formatting → New Rule → Use a formula to
                determine which cells to format
              </strong>
              . Paste this formula, pick a fill color and click{" "}
              <strong>OK</strong>:
            </p>
            <TaskCode name="excelCfExact" label="Conditional formatting rule" />
            <p>
              <strong>Why not =A1&lt;&gt;&#39;Q1 Quote&#39;!A1?</strong> Excel
              treats a blank cell as <code>0</code> under <code>&lt;&gt;</code>.
              In the aligned sample, cell <code>E5</code> (Setup Fee) is blank
              on <code>Q1 Quote</code> and <code>0</code> on{" "}
              <code>Q2 Quote</code>: plain <code>&lt;&gt;</code> returns{" "}
              <code>FALSE</code> and misses it, while{" "}
              <code>=NOT(EXACT(...))</code> catches <code>E5</code> and leaves{" "}
              <code>F5</code> (<code>0</code> on both sheets) unmarked.
            </p>
          </div>
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              Works identically on Mac, Windows and Web
            </h3>
            <p>
              Modern desktop Excel accepts same-workbook cross-sheet conditional
              formatting rules, while cross-workbook rules are unsupported and
              older builds or Excel for the web can reject direct cross-sheet
              formatting formulas. If conditional formatting rejects the sheet
              reference, add a third <code>Diff</code> tab and fill this formula
              across <code>A1:F8</code> instead:
            </p>
            <TaskCode name="excelDiffSheet" label="Diff tab cell A1" />
            <p>
              Matching cells stay blank and differing cells print{" "}
              <code>25 -&gt; 30</code> (or <code> -&gt; 0</code> on{" "}
              <code>E5</code>). For a quick visual scan without formulas, use{" "}
              <strong>View → View Side by Side</strong> with{" "}
              <strong>Synchronous Scrolling</strong>. Microsoft’s built-in{" "}
              <strong>Spreadsheet Compare</strong> (Inquire add-in) is Windows
              only and limited to Enterprise and Office Professional Plus plans.
            </p>
          </div>
        </div>

        <TaskStep
          title="Visual diff on .xlsx: GridCraft with Compare sheets"
          src={media + "/gridcraft-aligned-summary.webp"}
          width={1040}
          height={580}
          alt="GridCraft with Compare sheets showing the generated Compare Q2 Quote vs Q1 Quote summary tab listing Cell, Change, Q1 Quote, Q2 Quote and Difference"
          caption="GridCraft with Compare sheets (mod required): clicking Summary adds a side-by-side diff sheet that undoes in one step."
        >
          <p>
            If you want color-coded cell highlights plus a side-by-side summary
            without writing rules, open your <code>.xlsx</code> workbook in{" "}
            <a
              href={path("/apps/store/gridcraft/")}
              target="_blank"
              rel="noopener noreferrer"
            >
              GridCraft
            </a>{" "}
            with the{" "}
            <a
              href={path("/apps/mods/gridcraft-compare-sheets/")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Compare sheets
            </a>{" "}
            mod.
          </p>
          <StoreActions
            type="mod"
            id="gridcraft-compare-sheets"
            align="start"
          />
          <ol className="list-decimal space-y-2 ps-6">
            <li>
              Open your workbook (such as{" "}
              <code>quote-compare-aligned.xlsx</code>) and select the newer
              sheet (<code>Q2 Quote</code>).
            </li>
            <li>
              Choose <strong>Review → Compare Sheets</strong> (or right-click a
              sheet tab or cell and choose <strong>Compare Sheets…</strong>),
              pick <code>Q1 Quote</code> and confirm.
            </li>
            <li>
              Step through differences with <strong>Prev</strong> and{" "}
              <strong>Next</strong>, hover any shaded cell for its old and new
              values, click <strong>Summary</strong> to create a diff tab, or
              press <kbd>Esc</kbd> to clear the overlay without touching either
              sheet.
            </li>
          </ol>
          <p>
            On the aligned sample, GridCraft flags all 20 cell differences (7
            changed, 7 added including <code>E5</code> blank-to-zero and the new{" "}
            <code>SC-305</code> row, and 6 removed cells from{" "}
            <code>LG-401</code>).
          </p>
        </TaskStep>

        <TaskStep
          title="When coordinate comparison breaks"
          src={media + "/gridcraft-reordered-cascade.webp"}
          width={1040}
          height={580}
          alt="GridCraft with Compare sheets run on Q1 Reordered against Q1 Quote, lighting up 30 changed, 1 added and 1 removed cell even though zero values changed"
          caption="GridCraft with Compare sheets on a pure reorder (Q1 Reordered vs Q1 Quote): 32 cells light up even though zero rows actually changed."
        >
          <p>
            Both Excel’s coordinate formulas and GridCraft’s{" "}
            <strong>Compare sheets</strong> mod compare cell <code>A3</code> to{" "}
            <code>A3</code>. If someone sorts the table or inserts one row in
            the middle, every row below shifts coordinates and lights up.
          </p>
          <p>
            In the reordered sample workbook, <code>Q1 Reordered</code> holds
            the exact same seven rows as <code>Q1 Quote</code> sorted
            alphabetically by item, with zero edits. Coordinate comparison still
            flags <strong>32 cells across six of seven rows</strong> (30
            changed, 1 added, 1 removed). When rows have moved, switch to{" "}
            <a href="#moved-rows">Path B</a>.
          </p>
        </TaskStep>
      </section>

      <section
        id="moved-rows"
        className="grid gap-6 border-t border-[var(--b-border-subtle)] py-8"
      >
        <div className="max-w-[78ch] space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--b-text-secondary)]">
            Path B
          </p>
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Rows were inserted, removed or reordered
          </h2>
          <p>
            When rows move, match each row by an identifier column (such as a
            SKU, order number or email) instead of its row number. Try every
            formula below on{" "}
            <a href={media + "/quote-compare-reordered.xlsx"} download>
              quote-compare-reordered.xlsx
            </a>
            .
          </p>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10">
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              1. Check for duplicate IDs before running XLOOKUP
            </h3>
            <p>
              Plain <code>XLOOKUP</code> always returns the{" "}
              <strong>first</strong> matching row. If an ID repeats, it compares
              later occurrences against the wrong row. Run this check down a
              helper column on both sheets first:
            </p>
            <TaskCode name="excelDupCheck" label="Duplicate ID check (row 2)" />
            <p>
              In <code>quote-compare-reordered.xlsx</code>, SKU{" "}
              <code>SV-209</code> appears twice (<code>East</code> with Qty 2
              and <code>West</code> with Qty 3). Plain{" "}
              <code>XLOOKUP(A4, &#39;Q1 Quote&#39;!$A$2:$A$8, ...)</code>{" "}
              returns <code>2</code> for the <code>West</code> row even on{" "}
              <code>Q1 Reordered</code> where nothing changed.
            </p>
            <p>
              Whenever any row returns <code>TRUE</code>, add a unique key in
              column <code>G</code> on both sheets by combining columns (or use{" "}
              <code>=A2&amp;&quot;#&quot;&amp;COUNTIF($A$2:A2,A2)</code> to
              number repeated IDs in order):
            </p>
            <TaskCode
              name="excelCompositeKey"
              label="Unique key in column G (both sheets)"
            />
          </div>

          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              2. Flag added, changed and removed rows in Excel
            </h3>
            <p>
              On the newer sheet (<code>Q2 Revised</code> or{" "}
              <code>Q1 Reordered</code>), add a status formula in row 2 and fill
              down. This checks every column from <code>B</code> through{" "}
              <code>F</code> at once and catches blank-to-zero changes:
            </p>
            <TaskCode
              name="excelRowMatch"
              label="Full-row status on new sheet (row 2)"
            />
            <p>
              To compare only one column such as <code>Unit Price</code> (column{" "}
              <code>E</code>) with <code>XLOOKUP</code>, keep <code>EXACT</code>{" "}
              so blank vs <code>0</code> on <code>SV-204</code> is not missed (
              <code>E2&lt;&gt;old</code> skips it):
            </p>
            <TaskCode
              name="excelPriceXlookup"
              label="Single-column XLOOKUP check (row 2)"
            />
            <p>
              Finally, check the original sheet (<code>Q1 Quote</code>) in the
              reverse direction to catch deleted rows:
            </p>
            <TaskCode
              name="excelRemovedMatch"
              label="Removed-row check on Q1 Quote (row 2)"
            />
          </div>
        </div>

        <div className="rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-subtle,transparent)] p-4 text-sm sm:p-5">
          <p className="font-semibold">
            What these formulas return on quote-compare-reordered.xlsx
          </p>
          <ul className="mt-2 list-disc space-y-1 ps-5">
            <li>
              <strong>Pure reorder (Q1 Reordered vs Q1 Quote):</strong> all 7
              rows stay blank (0 Added, 0 Changed, 0 Removed).
            </li>
            <li>
              <strong>Edited and reordered (Q2 Revised vs Q1 Quote):</strong>{" "}
              <code>SC-305</code> (inserted at row 3) is flagged{" "}
              <strong>Added</strong>; <code>LG-401</code> is flagged{" "}
              <strong>Removed</strong> on <code>Q1 Quote</code>;{" "}
              <code>SW-101</code>, <code>SC-301</code>, <code>SV-204</code>{" "}
              (blank to <code>$0</code>) and <code>SV-209</code> West (Qty 3 to
              5) are flagged <strong>Changed</strong>; unchanged{" "}
              <code>SV-201</code> and <code>SV-209</code> East stay blank.
            </li>
          </ul>
        </div>

        <TaskStep
          title="Key-column diff without formulas: Univer Sheets with Compare sheets"
          src="/store-preview/mods/univer-compare-sheets-result.webp"
          width={1280}
          height={800}
          alt="Univer Sheets with Compare sheets showing the Comparison tab listing Change, Item, Field, Sheet1, Sheet2 and Difference side by side"
          caption="Univer Sheets with Compare sheets (mod required): a dedicated Comparison tab lists each differing field and numeric delta."
        >
          <p>
            <strong>Paste required:</strong> The free Agent-Native edition of{" "}
            <a
              href={path("/apps/store/univer/")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Univer Sheets
            </a>{" "}
            cannot open or save <code>.xlsx</code> files, so you have to copy
            and paste each sheet from Excel into two tabs in Univer first.
          </p>
          <p>
            If you have a reordered table with repeated IDs and would rather not
            write lookup formulas, the{" "}
            <a
              href={path("/apps/mods/univer-compare-sheets/")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Compare sheets
            </a>{" "}
            mod matches rows by an ID column automatically and pairs duplicate
            IDs in order of appearance.
          </p>
          <StoreActions type="mod" id="univer-compare-sheets" align="start" />
          <ol className="list-decimal space-y-2 ps-6">
            <li>
              Paste your original sheet into one tab and the updated sheet into
              a second tab, keeping columns in the same order.
            </li>
            <li>
              Right-click the original sheet tab or any cell, choose{" "}
              <strong>Compare sheets</strong>, select the newer tab and pick the
              ID column (such as <code>SKU</code>).
            </li>
            <li>
              Review the new <code>Comparison</code> tab (Change, ID, Field,
              before, after and numeric Difference). Press Undo once to remove
              the report.
            </li>
          </ol>
          <p>
            On the reordered sample, Univer reports{" "}
            <strong>0 differences</strong> for <code>Q1 Reordered</code> and
            isolates the exact <strong>19 changed fields</strong> across the six
            modified, added and removed rows on <code>Q2 Revised</code>,
            including blank-to-zero on <code>SV-204</code> and only the second{" "}
            <code>SV-209</code> row.
          </p>
        </TaskStep>
      </section>

      <TaskStep
        title="Customize GridCraft"
        badge="Optional"
        src={media + "/gridcraft-unpivot.webp"}
        width={2560}
        height={1600}
        alt="GridCraft showing the Unpivot Columns button on the Data tab and the reshaped Sales (Unpivoted) sheet"
        caption="Unpivot columns reshapes wide monthly columns into rows for PivotTables."
      >
        <TaskLinkedText
          label="Agent-Native"
          href="/"
          text="With Agent-Native, you can use your agent to customize GridCraft any way you want."
        />
        <p>
          Try “Add a key-column option to Compare Sheets so I can match rows by
          SKU after a sort.”
        </p>
        <p>
          Or try{" "}
          <a
            href={path("/apps/store/gridcraft/") + "#mods"}
            target="_blank"
            rel="noopener noreferrer"
          >
            community mods
          </a>{" "}
          such as{" "}
          <a
            href={path("/apps/mods/gridcraft-unpivot-columns/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Unpivot columns
          </a>
          .
        </p>
        <StoreActions
          type="app"
          id="gridcraft"
          guide="task"
          agentNativeLabel="Get GridCraft with Agent-Native"
          agentNativeDescription="Add features with your own coding agent."
        />
      </TaskStep>

      <section className="max-w-3xl space-y-4 border-t border-[var(--b-border-subtle)] py-7">
        <details className="space-y-3 text-sm text-[var(--b-text-secondary)]">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            Notes and technical limits
          </summary>
          <ul className="list-disc space-y-2 ps-5">
            <li>
              <strong>GridCraft Compare sheets:</strong> Compares evaluated
              display values by cell coordinate (ignores formatting and formula
              text when results match), uses a <code>1e-9</code> numeric
              tolerance, trims leading and trailing spaces, and caps scans at
              200,000 cells per comparison.
            </li>
            <li>
              <strong>Univer Compare sheets:</strong> The free Agent-Native
              edition excludes Excel import and export (paid Univer Pro
              features). Keep columns in the same order on both sheets. Matching
              uses exact case-sensitive values without trimming spaces; rows
              with a blank key fall back to row number.
            </li>
            <li>
              <strong>Excel formulas:</strong> <code>XLOOKUP</code>,{" "}
              <code>XMATCH</code> and <code>LET</code> require Microsoft 365,
              Excel 2021 or later, or Excel for the web. On older Excel builds,
              replace <code>XMATCH(key, range)</code> with{" "}
              <code>MATCH(key, range, 0)</code>. Both downloadable{" "}
              <code>.xlsx</code> workbooks contain synthetic quote data verified
              for formula calculation and round-trip integrity.
            </li>
          </ul>
        </details>
      </section>

      <FurtherReading
        links={[
          ["GridCraft review", "/apps/reviews/gridcraft/"],
          ["Univer Sheets review", "/apps/reviews/univer/"],
          ["Best Excel alternatives", "/apps/alternatives/excel/"],
        ]}
      />
    </TaskGuide>
  );
}
