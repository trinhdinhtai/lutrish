---
name: Lutrish
description: Học từ vựng tiếng Anh bằng lặp lại ngắt quãng, cho người Việt
colors:
  teal: "#0d7480"
  teal-deep: "#0a5c66"
  teal-tint: "#e4f1f2"
  frost: "#f7f9fa"
  paper: "#ffffff"
  slate-ink: "#1f3038"
  slate-muted: "#55666e"
  mist: "#ecf0f2"
  hairline: "#dde3e6"
  destructive: "oklch(0.577 0.245 27.325)"
typography:
  display:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "3rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.375
  body:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  term:
    fontFamily: "Bricolage Grotesque, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  pill: "26px"
spacing:
  card-sm: "12px"
  card: "16px"
  page-x: "16px"
  page-x-sm: "24px"
  page-x-md: "40px"
components:
  button-primary:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
    typography: "{typography.body}"
  button-outline:
    backgroundColor: "{colors.frost}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-outline-hover:
    backgroundColor: "{colors.mist}"
  button-secondary:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-ghost-hover:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.slate-ink}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.xl}"
    padding: "{spacing.card}"
  input:
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
  badge:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
    height: "20px"
    typography: "{typography.label}"
  nav-item-active:
    backgroundColor: "{colors.teal-tint}"
    textColor: "{colors.teal-deep}"
---

# Design System: Lutrish

## Overview

**Creative North Star: "The Quiet Desk"**

Lutrish is a clear, bright desk where the Learner sits down, does today's part and leaves. The ground is a cool frost white, the ink is a deep slate, and one teal does every bit of pointing: the next action, the current page, the focus ring. Nothing else competes for attention. Density is moderate and calm: small type, compact controls, generous page margins.

The system is shadcn/ui (base-nova style, base-ui primitives) tuned rather than replaced. Its personality comes from restraint and from the language: every word on screen is Vietnamese, set in Be Vietnam Pro so diacritics sit cleanly at every weight. Depth is flat; surfaces separate by tone and hairlines, never by shadow. The brown otter of the logo is the only warm note, and it lives in the brand mark, not in the interface.

**Key Characteristics:**
- Cool frost ground, white paper surfaces, slate ink.
- One teal accent for action, selection and focus.
- Flat: hairline rings and tonal steps instead of shadows.
- Compact controls (32px), gently rounded (10px).
- Be Vietnam Pro at 400/500/600 for the interface; the English Word being learned alone in Bricolage Grotesque.
- Light theme only for now; dark theme is undecided (see Colors).

## Colors

A cool, low-chroma slate palette with a single teal voice.

### Primary
- **Desk Teal** (teal): primary buttons, links, focus ring, the sidebar's primary action and the logo tile. The one color that means "do this".
- **Deep Teal** (teal-deep): text on the teal tint, for the active sidebar item.
- **Teal Wash** (teal-tint): background of the current page in the sidebar.

### Neutral
- **Frost** (frost): page background.
- **Paper** (paper): cards, popovers, the sidebar rail.
- **Slate Ink** (slate-ink): all body and heading text.
- **Slate Muted** (slate-muted): secondary text, descriptions, placeholders.
- **Mist** (mist): secondary, muted and accent fills; hover backgrounds.
- **Hairline** (hairline): borders, input strokes, dividers.

### Semantic
- **Destructive** (destructive): errors and dangerous actions, usually as a 10% tint behind destructive-colored text rather than a solid fill.

### Named Rules
**The One Teal Rule.** Teal marks action, selection and focus, nothing else. Never use it for decoration, headings or large fills beyond a primary button.

**The Light-Only Rule (for now).** The `.dark` tokens in `globals.css` are untouched shadcn grey defaults with no brand color. Dark mode is an open decision that needs its own palette; do not ship or design against the current dark tokens.

Chart tokens (`--chart-1..5`) are also untouched greyscale defaults; treat them as unset.

## Typography

**Display Font:** Be Vietnam Pro (via `next/font`, subsets latin + vietnamese)
**Body Font:** Be Vietnam Pro
**Term Font:** Bricolage Grotesque (via `next/font`, subset latin, `opsz` axis)
**Label/Mono Font:** none distinct

**Character:** One humanist sans that handles Vietnamese diacritics cleanly; hierarchy comes from size and weight. The one exception is the English Word being learned: set large on a card, it takes a display face so the content to learn stands apart from the Vietnamese interface around it.

### Hierarchy
- **Display** (500, 3rem / 2.25rem on mobile, tracking -0.04em): the landing hero only.
- **Headline** (600, 1.5rem, tracking tight): page titles inside the app.
- **Title** (500, 1rem): card titles, section names.
- **Body** (400, 0.875rem): the workhorse; most UI text and descriptions. Inputs are 1rem on mobile to prevent zoom, 0.875rem from `md`.
- **Label** (500, 0.75rem): badges, meta and counts.
- **Term** (Bricolage Grotesque 700, 3rem / 2.25rem on mobile): the English Word on lesson and review cards (`font-term`), nothing else. Its IPA, example sentence and every smaller English word stay in Be Vietnam Pro, which has the IPA glyphs and reads better small.

### Named Rules
**The Three Weights Rule.** Be Vietnam Pro loads only 400, 500 and 600. Never use 700 or above in it; emphasis comes from 600 at most. The Term face at 700 is the single exception.

## Layout

The Learner area (`/` when signed in, `/hoc`, `/tu-vung`) is an inset frame on wide screens (`md` and up): a white sidebar with the page set into it as a frost panel and a fixed bottom tab bar on phones, with a mobile header carrying the brand, settings and sign-out. Study sessions (Ôn tập, a Passage being translated) leave the frame and go full screen. Page content gets 16px side padding on phones, 24px from `sm`, 40px from `md`, and 24px/40px vertical padding. The landing page is a single centered column, max 56rem wide. Text blocks cap their width (`max-w-xl`, `max-w-prose`) for readable line lengths. Bottom padding on phones reserves the tab bar height plus the safe-area inset.

## Elevation & Depth

Flat. No component uses a shadow. Cards separate from the frost ground by being white with a 1px ring at 10% ink; the page on wide screens is a frost panel set 8px into the white sidebar frame, with a 14px radius and the same ring; card footers step down to a 50% mist tint.

### Named Rules
**The No-Shadow Rule.** Depth is tone plus hairline. If something needs to stand out, make it white on frost or give it the teal, never a drop shadow.

## Shapes

Gently rounded throughout, from one base radius of 10px (`--radius: 0.625rem`): buttons and inputs 10px, small buttons 8px, cards 14px, badges fully pilled. The logo is a rounded teal tile. Borders are always 1px.

## Components

Compact and restrained: controls are small, quiet and consistent; the teal carries the weight.

### Buttons
- **Shape:** gently rounded (10px), 32px tall by default; 24/28/36px for xs/sm/lg.
- **Primary:** teal fill, white text, 500 weight, 10px horizontal padding. Hover fades to 80% teal.
- **Hover / Focus:** focus shows a teal border plus a 3px teal ring at 50%; pressing nudges the button down 1px.
- **Outline:** frost fill, hairline border, mist on hover.
- **Secondary / Ghost:** mist fill, or transparent turning mist on hover. Ghost is used for nav and header actions.
- **Destructive:** destructive text on a 10% destructive tint.
- **Disabled:** 50% opacity, no pointer events.

### Chips (Badges)
- **Style:** pill, 20px tall, 12px label type. Default is teal with white text; secondary is mist; outline is a hairline border.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** paper on the frost ground.
- **Shadow Strategy:** none; a 1px ring at 10% slate ink.
- **Border:** the ring only; footers add a top hairline and a mist tint.
- **Internal Padding:** 16px, or 12px for the small size.

### Inputs / Fields
- **Style:** 32px tall, 10px radius, hairline stroke, transparent fill.
- **Focus:** teal border plus 3px teal ring at 50%.
- **Error / Disabled:** destructive border and ring at 20%; disabled is a 50% hairline fill at 50% opacity.
- Selects, textareas and toggles follow the same stroke and focus language. Never native form controls.

### Navigation
- **Sidebar (md+):** inset: the sidebar sits flat on the white frame and the page is a frost panel set into it (14px radius, 10% ink ring). Brand at top, nav in the middle, the account menu at the foot behind a hairline. The current page is a teal-wash item with deep-teal text. A button at the top left of the panel (also Ctrl B) closes it entirely, with no icon rail, and opens it again; a cookie remembers the choice.
- **Tab bar (phones):** fixed to the bottom, clear of the safe-area inset.

### Brand Mark
The otter logo on a rounded teal tile, 32px, beside the word "Lutrish" in 600 weight with tight tracking. The full otter mascot exists in `public/mascot.svg` but is not used in the UI yet.

## Do's and Don'ts

### Do:
- **Do** keep one teal action as the visual focus of each screen.
- **Do** separate surfaces with white-on-frost and a 1px ring or hairline.
- **Do** use the shadcn components in `src/components/ui`, added through the shadcn CLI.
- **Do** write every visible word, aria-label and URL path in Vietnamese.
- **Do** keep loading skeletons still under `prefers-reduced-motion`.

### Don't:
- **Don't** add drop shadows.
- **Don't** use teal for decoration, headings or large background fills.
- **Don't** use font weights above 600 or a second typeface, except Bricolage Grotesque for the Word being learned.
- **Don't** use native `<select>` or other unstyled form controls.
- **Don't** design against the current `.dark` or chart tokens; they are unbranded defaults.
- **Don't** join facts with a middle dot "·" in on-screen text. Separate them by layout instead: a line of their own, a label under a figure, a vertical `Separator`, or a breadcrumb above a heading. Browser tab titles are the one exception.
