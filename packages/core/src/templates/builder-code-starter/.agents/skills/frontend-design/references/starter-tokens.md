# Applying a Direction to the Starter's Tokens

Read this when you set or change the app's palette, fonts or radius. The
starter has two token layers, and each one is read by different code. Set both,
or the Tailwind-styled page and the Base UI parts end up in two color schemes.

| File                    | Read by                                     | Holds                                                     |
| ----------------------- | ------------------------------------------- | --------------------------------------------------------- |
| `app/global.css`        | Tailwind utilities and the shadcn adapter   | The palette as bare HSL channels in `:root` and `.dark`   |
| `app/tokens/tokens.css` | Base UI parts and Design's properties panel | Brand color, theme colors, fonts, radius, spacing, shadow |

## Palette

1. In `app/global.css`, replace the values in `:root` and `.dark`. Keep the
   names and the bare channel format (`40 50% 96%`): the file reads them as
   `hsl(var(--background))`, so a hex value breaks every color. A
   `ChooseDesignStyle` result already comes in this format for one scheme;
   derive the other mode from the same hues instead of leaving the gray
   defaults in `.dark`. Keep `--destructive` unless the direction changes it.
2. In `app/tokens/tokens.css`, inside the existing `:root:root` block, point
   the parts at that palette. `--brand-9` drives solid buttons and other
   brand-colored parts; the `--theme-*` names drive part surfaces, text, borders
   and focus rings. Because they read the shadcn values, both modes follow
   `global.css` with no `.dark` block here.

```css
:root:root {
  --brand-9: hsl(var(--primary));

  --theme-background: var(--background);
  --theme-foreground: var(--foreground);
  --theme-card: var(--card);
  --theme-card-foreground: var(--card-foreground);
  --theme-popover: var(--popover);
  --theme-popover-foreground: var(--popover-foreground);
  --theme-primary: var(--primary);
  --theme-primary-foreground: var(--primary-foreground);
  --theme-secondary: var(--secondary);
  --theme-secondary-foreground: var(--secondary-foreground);
  --theme-muted: var(--muted);
  --theme-muted-foreground: var(--muted-foreground);
  --theme-accent: var(--accent);
  --theme-accent-foreground: var(--accent-foreground);
  --theme-destructive: var(--destructive);
  --theme-destructive-foreground: var(--destructive-foreground);
  --theme-border: var(--border);
  --theme-input: var(--input);
  --theme-ring: var(--ring);
  --theme-sidebar-background: var(--sidebar-background);
  --theme-sidebar-foreground: var(--sidebar-foreground);
  --theme-sidebar-primary: var(--sidebar-primary);
  --theme-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --theme-sidebar-accent: var(--sidebar-accent);
  --theme-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --theme-sidebar-border: var(--sidebar-border);
  --theme-sidebar-ring: var(--sidebar-ring);
}
```

Keep the `--brand-10`, `--brand-11` and `--brand-a*` lines that are already
there; they derive from `--brand-9`. If the user sets a brand color in Design's
properties panel, it writes a literal `--brand-9`; then make `--primary` in
`global.css` match it.

## Fonts

The starter imports Inter in `app/global.css` and sets it on `body`. To change
it, install the families with `pnpm add @fontsource-variable/<family>` (or
`@fontsource/<family>` when no variable build exists) and import them at the top
of `app/global.css` in place of Inter. Then, in `tokens.css`, set
`--font-family-sans` (body and controls), `--font-family-heading` (the Heading
part) and `--font-family-mono` (the Code part; use it for figures too), and change the `body` rule
in `global.css` to `font-family: var(--font-family-sans)` so one token sets
both layers. Drop the Inter-specific `font-feature-settings` line with Inter.

## Radius, spacing and shadow

Give `--radius` in `global.css` and `--theme-radius` in `tokens.css` the same
value. Spacing and shadow are toolkit tokens (`--space-1` to `--space-9`,
`--shadow-1` to `--shadow-6`); override one in `tokens.css` only to change it.
The Card part draws a hairline, not a shadow. When a preset's card shadow should
lift a card, add it as a token here (`--shadow-card`) and apply it to those
cards with `shadow-[var(--shadow-card)]`.

## Check it

Open the app in light and dark and confirm the page background, a Card, a solid
Button and a Heading all follow the new direction. If a part is still white,
gray or toolkit blue, a `--theme-*` line or `--brand-9` is missing. Then check
the contrast pairs in `visual-direction.md`.
