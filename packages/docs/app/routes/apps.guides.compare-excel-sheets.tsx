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
    excel: "Conditional formatting with =NOT(EXACT(...)) or a Diff tab",
    visual: "GridCraft with Compare sheets mod (opens .xlsx directly)",
    watchFor: "Inserting or sorting rows shifts every cell below.",
  },
  {
    situation: "Rows were inserted, removed or re-sorted",
    href: "#moved-rows",
    excel: 'Unique key in G + XMATCH / XLOOKUP with &"" blank normalization',
    visual: "Optional paste-in key-column diff in Univer Sheets",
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
            Pick the path below that matches your workbook. Each path starts
            with formulas inside Excel, followed by visual diff options.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-base">
            <a href={media + "/quote-compare-aligned.xlsx"} download>
              Download aligned sample (.xlsx)
            </a>
            <a href={media + "/quote-compare-reordered.xlsx"} download>
              Download reordered sample (.xlsx)
            </a>
          </div>
        </div>
      </header>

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
            appended at the bottom. If the two sheets live in separate files,
            open both workbooks, right-click the sheet tab in the second file,
            choose <strong>Move or Copy…</strong>, select the first workbook
            under <strong>To book</strong>, check <strong>Create a copy</strong>{" "}
            and click <strong>OK</strong>.
          </p>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10">
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              In Excel: highlight differences with conditional formatting
            </h3>
            <p>
              Select the full data range on the newer sheet starting at{" "}
              <code>A1</code> (<code>A1:F8</code> on <code>Q2 Quote</code> in
              the aligned sample; omit total rows if you only want line-item
              changes), then open{" "}
              <strong>
                Home → Conditional Formatting → New Rule → Use a formula to
                determine which cells to format
              </strong>
              . Paste this formula (replacing <code>&apos;Q1 Quote&apos;</code>{" "}
              with your older sheet name), pick a fill color and click{" "}
              <strong>OK</strong>:
            </p>
            <TaskCode name="excelCfExact" label="Conditional formatting rule" />
            <p>
              <strong>Why not =A1&lt;&gt;&#39;Q1 Quote&#39;!A1?</strong>{" "}
              Spreadsheets treat a blank cell as <code>0</code> under{" "}
              <code>&lt;&gt;</code>. In the aligned sample, cell <code>E5</code>{" "}
              (Setup Fee) is blank on <code>Q1 Quote</code> and <code>0</code>{" "}
              on <code>Q2 Quote</code>: plain <code>&lt;&gt;</code> returns{" "}
              <code>FALSE</code> and misses it, while{" "}
              <code>=NOT(EXACT(...))</code> flags <code>E5</code> and leaves{" "}
              <code>F5</code> (<code>0</code> on both sheets) unmarked. Keep two{" "}
              <code>EXACT</code> rules in mind: it is case-sensitive (
              <code>&quot;East&quot;</code> vs <code>&quot;east&quot;</code>{" "}
              flags as changed) and treats a number and matching text string (
              <code>150</code> vs <code>&quot;150&quot;</code>) as equal.
            </p>
          </div>
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">Build a Diff tab</h3>
            <p>
              If you want a plain sheet listing every changed cell without
              formatting rules, add a third <code>Diff</code> tab in the same
              workbook, enter this formula in <code>A1</code> (updating the
              sheet names to match yours) and fill across your data range (
              <code>A1:F8</code> in the aligned sample):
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

        <div id="gridcraft-visual-diff" className="grid gap-6">
          <TaskStep
            title="Visual diff on .xlsx: GridCraft with Compare sheets"
            src={media + "/gridcraft-aligned-diff.webp"}
            width={1040}
            height={580}
            alt="GridCraft with Compare sheets highlighting changed cells in amber, added cells including E5 blank-to-zero and row 7 in green, and removed row 6 in red, with a top bar showing 7 changed, 7 added and 6 removed"
            caption="GridCraft with Compare sheets (mod required) comparing Q2 Quote against Q1 Quote on the aligned sample workbook."
          >
            <p>
              To see amber changed cells, green added values and red removed
              values directly on an <code>.xlsx</code> file without modifying
              either sheet, install the{" "}
              <a
                href={path("/apps/mods/gridcraft-compare-sheets/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Compare sheets
              </a>{" "}
              mod for{" "}
              <a
                href={path("/apps/store/gridcraft/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                GridCraft
              </a>{" "}
              (stock GridCraft does not include Compare sheets).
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
                Choose <strong>Review → Compare Sheets</strong> (or right-click
                a sheet tab or cell and choose <strong>Compare Sheets…</strong>
                ), pick <code>Q1 Quote</code> and confirm.
              </li>
              <li>
                Step through differences with <strong>Prev</strong> and{" "}
                <strong>Next</strong>, hover any shaded cell for its old and new
                values, click <strong>Summary</strong> to generate a
                side-by-side diff tab, or press <kbd>Esc</kbd> to clear the
                overlay without touching either sheet.
              </li>
            </ol>
            <p className="text-sm text-[var(--b-text-secondary)]">
              On the aligned sample, GridCraft 0.20.0 flags all 20 cell
              differences (7 changed, 7 added including <code>E5</code>{" "}
              blank-to-zero and the new <code>SC-305</code> row, and 6 removed
              cells from <code>LG-401</code>).
            </p>
          </TaskStep>
          <div className="max-w-3xl">
            <TaskStill
              src={media + "/gridcraft-aligned-summary.webp"}
              width={1040}
              height={580}
              alt="GridCraft with Compare sheets showing the generated Compare Q2 Quote vs Q1 Quote summary tab listing Cell, Change, Q1 Quote, Q2 Quote and Difference"
              caption="Clicking Summary in GridCraft with Compare sheets generates a side-by-side diff sheet that undoes in one step."
            />
          </div>
        </div>

        <TaskStep
          title="When coordinate comparison breaks"
          src={media + "/gridcraft-reordered-cascade.webp"}
          width={1040}
          height={580}
          alt="GridCraft with Compare sheets run on Q1 Reordered against Q1 Quote, lighting up 30 changed, 1 added and 1 removed cell even though zero values changed"
          caption="GridCraft with Compare sheets on a pure reorder (Q1 Reordered vs Q1 Quote): 32 cells light up even though zero rows actually changed."
        >
          <p>
            Both coordinate formulas and GridCraft’s{" "}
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
            When rows move, match each row by a unique key column instead of its
            row number. The formulas below use <code>XLOOKUP</code>,{" "}
            <code>XMATCH</code> and <code>LET</code>, which require{" "}
            <strong>
              Microsoft 365, Excel 2021 or later, or Excel for the web
            </strong>
            . Try them on{" "}
            <a href={media + "/quote-compare-reordered.xlsx"} download>
              quote-compare-reordered.xlsx
            </a>
            .
          </p>
          <p className="text-sm text-[var(--b-text-secondary)]">
            <strong>Adapting to your workbook:</strong> Enter each formula in{" "}
            <strong>row 2</strong> and fill down on each sheet through its{" "}
            <strong>last data row</strong> (omit total or summary rows). Replace{" "}
            <code>$8</code> in every fixed range (<code>$G$2:$G$8</code>,{" "}
            <code>$E$2:$E$8</code>, <code>$B$2:$F$8</code>) with{" "}
            <strong>that referenced sheet’s</strong> last data row (the two
            sheets can have different row counts), and replace{" "}
            <code>&apos;Q1 Quote&apos;</code> and{" "}
            <code>&apos;Q2 Revised&apos;</code> with your own sheet names. Keep
            each output in its own column (<code>G</code> Key, <code>H</code>{" "}
            Duplicate check, <code>I</code> Added / Removed, <code>J</code>{" "}
            Single-column, <code>K</code> Optional full-row) so nothing
            overwrites an earlier result.
          </p>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10">
          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              1. Create a unique Key (G) and Duplicate check (H) on both sheets
            </h3>
            <p>
              Every lookup formula below reads column <code>G</code> (
              <code>Key</code>) on <strong>both</strong> sheets. In row 2 on
              both sheets, copy your ID column into <code>G2</code>, test{" "}
              <code>G</code> for duplicates in <code>H2</code>, and fill both
              columns down through each sheet’s last data row (omitting totals):
            </p>
            <TaskCode
              name="excelKeyCopy"
              label="Column G (Key) on both sheets, row 2 (fill down)"
            />
            <TaskCode
              name="excelDupCheck"
              label="Column H (Duplicate check) on both sheets, row 2 (fill down)"
            />
            <p>
              Plain <code>XLOOKUP</code> always returns the{" "}
              <strong>first</strong> match. In{" "}
              <code>quote-compare-reordered.xlsx</code>, SKU <code>SV-209</code>{" "}
              repeats for <code>East</code> (Qty 2) and <code>West</code> (Qty
              3), so <code>H</code> returns <code>TRUE</code> on both rows.
              Whenever any row returns <code>TRUE</code>, replace column{" "}
              <code>G</code> on both sheets with a stable combined key, fill
              down through each sheet’s last data row, and recheck{" "}
              <code>H</code> until every row returns <code>FALSE</code>:
            </p>
            <TaskCode
              name="excelCompositeKey"
              label="Combined Key in column G on both sheets, row 2 (fill down)"
            />
            <p className="text-sm text-[var(--b-text-secondary)]">
              Avoid numbering repeated IDs by row order (such as{" "}
              <code>SV-209#1</code>, <code>SV-209#2</code>): if duplicate rows
              swap order between sheets, occurrence numbers pair the wrong rows
              and report false changes.
            </p>
          </div>

          <div className="grid min-w-0 gap-4">
            <h3 className="text-xl font-semibold">
              2. Find Added and Removed rows (column I)
            </h3>
            <p>
              Once every row in column <code>H</code> returns <code>FALSE</code>
              , leave <code>H</code> intact and put the membership checks in
              column <code>I</code> (<code>Added / Removed</code>), entering in
              row 2 and filling down through each sheet’s last data row (replace{" "}
              <code>$8</code> with the referenced sheet’s last data row):
            </p>
            <TaskCode
              name="excelAddedMatch"
              label="Column I (Added) on Q2 Revised, row 2 (fill down)"
            />
            <TaskCode
              name="excelRemovedMatch"
              label="Column I (Removed) on Q1 Quote, row 2 (fill down)"
            />

            <h3 className="pt-2 text-xl font-semibold">
              3. Compare one column while preserving blanks (column J)
            </h3>
            <p>
              In Excel, a lookup pointing to an empty cell can coerce to{" "}
              <code>0</code>, so testing <code>ISBLANK</code> on a lookup result
              or comparing with <code>&lt;&gt;</code> can miss blank-to-zero
              edits. Normalize the old return range to text with{" "}
              <code>&amp;&quot;&quot;</code> <strong>before</strong>{" "}
              <code>XLOOKUP</code> runs, and normalize the new cell the same way
              in column <code>J</code> (<code>Unit Price</code> in column{" "}
              <code>E</code>, row 2, fill down through <code>Q2 Revised</code>’s
              last data row):
            </p>
            <TaskCode
              name="excelPriceXlookup"
              label="Column J (Single-column) on Q2 Revised, row 2 (fill down)"
            />
            <p className="text-sm text-[var(--b-text-secondary)]">
              Empty cells become <code>&quot;&quot;</code> and <code>0</code>{" "}
              becomes <code>&quot;0&quot;</code> before lookup, distinguishing{" "}
              <code>blank -&gt; 0</code>, <code>0 -&gt; blank</code>,{" "}
              <code>blank -&gt; blank</code> and <code>0 -&gt; 0</code>. As in
              Path A, <code>EXACT</code> is case-sensitive and treats numeric{" "}
              <code>150</code> and text <code>&quot;150&quot;</code> as equal.
            </p>

            <h3 className="pt-2 text-xl font-semibold">
              4. Optional: compare the whole row at once (column K)
            </h3>
            <p>
              To catch a change in any column from <code>B</code> through{" "}
              <code>F</code> (for example, catching the quantity change on{" "}
              <code>SV-209</code> West when its unit price stayed{" "}
              <code>$150</code>), enter this in column <code>K</code> (row 2 on{" "}
              <code>Q2 Revised</code>, fill down through its last data row),
              normalizing both rows with <code>&amp;&quot;&quot;</code> before{" "}
              <code>EXACT</code>:
            </p>
            <TaskCode
              name="excelRowMatch"
              label="Column K (Optional full-row) on Q2 Revised, row 2 (fill down)"
            />
          </div>
        </div>

        <p className="max-w-[78ch] text-sm text-[var(--b-text-secondary)]">
          <strong>Verification note:</strong> All Path A and Path B formulas on
          this page were evaluated in GridCraft 0.20.0 (not separately run in
          desktop Microsoft Excel). See{" "}
          <strong>Notes and technical limits</strong> below for the detailed
          test log across pure reorder, edited rows, blank/zero transitions and
          swapped duplicates.
        </p>

        <p className="max-w-[78ch] text-sm text-[var(--b-text-secondary)]">
          <strong>Prefer no lookup formulas for reordered sheets?</strong>{" "}
          <a
            className="underline"
            href={path("/apps/store/univer/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Univer Sheets
          </a>{" "}
          has a{" "}
          <a
            className="underline"
            href={path("/apps/mods/univer-compare-sheets/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Compare sheets
          </a>{" "}
          mod that matches rows by an ID column and creates a{" "}
          <code>Comparison</code> tab (pairs repeated IDs in row order, so
          swapped duplicates still need a unique key). Note up front that the
          free Agent-Native edition of Univer Sheets cannot open or save{" "}
          <code>.xlsx</code> files, so you must copy and paste each sheet from
          Excel into two tabs first.
        </p>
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
              <strong>Formula verification scope:</strong> Both downloadable{" "}
              <code>.xlsx</code> workbooks contain synthetic quote data. All
              Path A and Path B formulas and blank/zero transition checks were
              evaluated in GridCraft 0.20.0 (not separately run in desktop
              Microsoft Excel). Because Excel can coerce empty lookup targets to{" "}
              <code>0</code>, Path B normalizes ranges with{" "}
              <code>&amp;&quot;&quot;</code> before lookup rather than relying
              on raw blank propagation.
            </li>
            <li>
              <strong>Path B test log (GridCraft 0.20.0):</strong> On pure
              reorder (<code>Q1 Reordered</code> vs <code>Q1 Quote</code>),{" "}
              <code>H</code> (Duplicate check) on combined key <code>G</code> is{" "}
              <code>FALSE</code> for all 7 rows and columns <code>I</code>,{" "}
              <code>J</code> and <code>K</code> stay blank (0 false positives).
              On edited and reordered (<code>Q2 Revised</code> vs{" "}
              <code>Q1 Quote</code>), <code>SC-305</code> flags{" "}
              <strong>Added</strong> in <code>I</code>, <code>LG-401</code>{" "}
              flags <strong>Removed</strong> on <code>Q1 Quote</code>,
              single-column <code>J</code> flags <code>SW-101</code>,{" "}
              <code>SC-301</code> and <code>SV-204</code> (blank to{" "}
              <code>$0</code>), and full-row <code>K</code> also catches{" "}
              <code>SV-209</code> West (Qty 3 to 5), leaving unchanged{" "}
              <code>SV-201</code> and <code>SV-209</code> East blank. On the
              blank, zero and swapped duplicates matrix, both <code>J</code> and{" "}
              <code>K</code> flagged <code>blank -&gt; 0</code> and{" "}
              <code>0 -&gt; blank</code> as <strong>Changed</strong>, left{" "}
              <code>blank -&gt; blank</code> and <code>0 -&gt; 0</code> blank,
              and stayed blank when duplicate-SKU rows swapped order under
              combined key <code>G</code> (while order-of-occurrence numbering
              falsely flagged both swapped rows).
            </li>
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
              with a blank key fall back to row number. Verified against the
              reordered sample via the mod’s <code>diff.ts</code> engine (0
              changes on <code>Q1 Reordered</code>, 19 changed fields on{" "}
              <code>Q2 Revised</code>).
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
