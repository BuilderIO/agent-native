# Applying a Direction to the Starter's Tokens

Read this when you set or change the app's palette, fonts or radius. The
palette and radius have one home, `app/global.css`; the Base UI parts follow it
on their own.

| File                     | Read by                                     | Holds                                                   |
| ------------------------ | ------------------------------------------- | ------------------------------------------------------- |
| `app/global.css`         | Tailwind utilities and the shadcn adapter   | The palette as bare HSL channels in `:root` and `.dark` |
| `app/tokens/palette.css` | Base UI parts                               | Generated from `global.css`; never edit it              |
| `app/tokens/tokens.css`  | Base UI parts and Design's properties panel | Your overrides: fonts, spacing, shadow                  |

## Palette and radius

In `app/global.css`, replace the values in `:root` and `.dark`. Keep the names
and the bare channel format (`40 50% 96%`): the file reads them as
`hsl(var(--background))`, so a hex value breaks every color. A
`ChooseDesignStyle` result already comes in this format for one scheme; derive
the other mode from the same hues instead of leaving the gray defaults in
`.dark`. Keep `--destructive` unless the direction changes it. Set `--radius`
there too.

The dev server's `app-palette` plugin (`scripts/app-palette.ts`) then rewrites
`app/tokens/palette.css`: it points the parts' theme tokens at your values,
generates their 12-step brand, gray and status scales from `--primary`,
`--muted-foreground`, `--background` and `--destructive`, uses `--primary` as
the solid fill and `--primary-foreground` as its label, and scales every part's
corner from `--radius` (0 squares them). A `global.css` it can't read leaves
the last good `palette.css` and logs why.

Don't set `--brand-*`, `--theme-*` or `--radius-factor` in `tokens.css`; they
would pin one value while the rest of the palette moves. If the user sets a
brand color in Design's properties panel, it writes a literal `--brand-9`;
move that color into `--primary` in `global.css` and delete the line.

## Fonts

The starter imports Inter in `app/global.css` and sets it on `body`. To change
it, install the families with `pnpm add @fontsource-variable/<family>` (or
`@fontsource/<family>` when no variable build exists) and import them at the top
of `app/global.css` in place of Inter. Then, in `tokens.css`, set
`--font-family-sans` (body and controls), `--font-family-heading` (the Heading
part) and `--font-family-mono` (the Code part; use it for figures too), and
change the `body` rule in `global.css` to `font-family: var(--font-family-sans)`
so one token sets both layers. Drop the Inter-specific `font-feature-settings`
line with Inter.

## Spacing and shadow

Spacing and shadow are toolkit tokens (`--space-1` to `--space-9`, `--shadow-1`
to `--shadow-6`); override one in `tokens.css` only to change it. The Card part
draws a hairline, not a shadow. When a preset's card shadow should lift a card,
add it as a token there (`--shadow-card`) and apply it to those cards with
`shadow-[var(--shadow-card)]`.

## Check it

Open the app in light and dark and confirm the page background, a Card, a solid
and an outline Button, an Input and a Heading all follow the new direction. If
a part is still gray or blue, check the dev server log for an `app-palette`
warning. Then check the contrast pairs in `visual-direction.md`, including a
solid Button's label on its fill.
