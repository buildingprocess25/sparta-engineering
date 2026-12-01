---
name: SPARTA Engineering
description: Aplikasi operasional engineering — izin kerja K3, checklist rutin, temuan perbaikan, dan approval berjenjang.
colors:
  brand: "#ff7a2e"
  brand-hover: "#ff9150"
  brand-strong: "#c2410c"
  brand-soft: "#fff3eb"
  brand-tint: "#ffd5bd"
  hero-start: "#ff6a1f"
  hero-end: "#ffb072"
  ink: "#111111"
  graphite: "#4d4d4d"
  canvas: "#f5f4f2"
  background: "#ffffff"
  surface-muted: "#f5f5f4"
  border: "#e7e5e4"
  input: "#d6d3d1"
  muted-foreground: "#57534e"
  subtle-foreground: "#78716c"
  sidebar: "#111111"
  destructive: "#b91c1c"
  status-done: "#047857"
  status-attention: "#b45309"
  status-rejected: "#b91c1c"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.5
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.01em"
  code:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  card: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "36px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "36px"
  input-default:
    backgroundColor: "{colors.background}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "4px 10px"
  chip-status:
    rounded: "{rounded.full}"
    padding: "2px 8px"
    typography: "{typography.label}"
  container-section:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.card}"
    padding: "16px"
  nav-sidebar:
    backgroundColor: "{colors.sidebar}"
    textColor: "{colors.background}"
  nav-sidebar-active:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  button-secondary-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.background}"
    rounded: "{rounded.lg}"
    height: "36px"
  surface-hero:
    backgroundColor: "linear-gradient(120deg, {colors.hero-start}, {colors.brand} 50%, {colors.hero-end})"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "20px"
---

# Design System: SPARTA Engineering

## 1. Overview

**Creative North Star: "The Field Clipboard"**

SPARTA Engineering is an operational tool, not a showcase. It replaces paper checklists, work-permit forms and WhatsApp photos for engineering staff (BES) walking warehouses with a phone in one hand, and gives Coordinators, Managers and Requesters a calm desk view to decide. The interface should feel like a well-kept clipboard: white paper, black ink, one orange marker for what needs doing next.

The look follows the sibling app **SPARTA Maintenance** (same company, same field users): flat surfaces, one typeface, thin dividers instead of boxes, status always as color **and** label. SPARTA Engineering keeps its own identity colors: orange action, ink black, warm stone neutrals. It does not borrow Maintenance's corporate blue.

**Accent pass (2026-12-01, after U4):** the product owner found the flat result too plain. The look keeps its flat structure but gains warmth: a bright orange brand (first tried `#f2561d`; the owner found it too dark, so it moved to `#ff7a2e`), one orange-gradient hero with ink text per dashboard page, an orange pill for the active navigation item, ink as the second action color, soft orange icon squares and chart tones, and 16px cards on a warm canvas. Still no shadows, no glass.

This replaces the earlier "luxury / glassmorphism" direction (decided with the product owner 2026-12-01): field staff read screens in harsh light, and blur, glass and stacked shadows cost legibility without adding meaning.

**Key Characteristics:**
- Flat by default; depth comes from tone and thin dividers, not shadows.
- Few containers: sections with headings and divided rows, not a box around everything.
- Orange marks the next action and the current step, nothing else.
- Geist for everything, Geist Mono for report numbers, permit codes and form codes.
- Mobile-first for BES; denser, sidebar-based layout for reviewers on desktop.

## 2. Colors

Committed-accent strategy: warm neutrals carry the surface; orange appears where the user acts, where the workflow currently is, and in one hero per dashboard; ink is the second action color so orange is never alone. Tokens live in `app/globals.css` (`:root` is the light theme; `.dark` exists but is not used by product pages).

### Primary
- **Brand Orange** (`#ff7a2e`, `bg-brand` / `bg-primary`): fill of primary buttons, the active navigation pill, current step, the "Belum Preventif" tile. Always with ink text (7.3:1). White text on it fails (2.7:1). Never as text on white.
- **Brand Hover** (`#ff9150`): hover fill of brand buttons (lighter, ink text 8:1).
- **Brand Strong** (`#c2410c`, `text-brand-strong`): orange text and icons on light surfaces (5.2:1 on white, 4.7:1 on brand soft).
- **Brand Soft** (`#fff3eb`, `bg-brand-soft`): icon squares, "in progress" chips, the selected row, bottom-nav active item.
- **Brand Tint** (`#ffd5bd`, `bg-brand-tint`): secondary chart tone ("menunggu") and the border of brand-soft chips. Never text.
- **Hero gradient** (`bg-hero`: `#ff6a1f` to `#ff7a2e` to `#ffb072`, 120deg): the single hero surface of a dashboard page. Ink text everywhere on it (6.6:1 or better); overlays inside it are white (`bg-white/30`), progress fills are ink.

### Neutral
- **Ink** (`#111111`, `text-foreground`, `bg-ink`): all body text and headings; identity black for the reviewer sidebar; fill of secondary buttons, selected segments, active tabs and chart tooltips.
- **Graphite** (`#4d4d4d`, `text-graphite`): secondary text on the canvas when stone muted is too light.
- **Canvas** (`#f5f4f2`, `bg-canvas`): warm page ground of the dashboards, under white cards.
- **Background** (`#ffffff`, `bg-background`): page and card surface.
- **Muted Surface** (`#f5f5f4`, `bg-muted`): input wells, secondary panels, table header, hover rows.
- **Border** (`#e7e5e4`, `border-border`): every divider and the rare container edge.
- **Muted Text** (`#57534e`, `text-muted-foreground`): secondary text, metadata, labels.
- **Subtle Text** (`#78716c`): timestamps and placeholders only; never for body copy.

One neutral family (Tailwind `stone`). No `slate`, `zinc`, `gray` or `neutral` mixing.

### Status (semantic only)
- **Selesai** — emerald (`bg-emerald-50 text-emerald-800`).
- **Perlu perhatian / revisi / menunggu proses luar** — amber (`bg-amber-50 text-amber-800`).
- **Ditolak / terlewat** — red (`bg-red-50 text-red-800`).
- **Menunggu persetujuan** — neutral chip whose label names the role (`bg-muted text-foreground`).
- **Sedang dikerjakan** — brand soft (`bg-brand-soft text-brand-strong`).

### Named Rules
**The Orange-Means-Act Rule.** If an orange element cannot be tapped and is not the current step (or the dashboard hero), it should not be orange. Orange never marks a problem: overdue, rejected and past-SLA are always red chips.

**The One-Hero Rule.** A dashboard page (BES Beranda, BES Preventif, reviewer Dashboard) gets exactly one `bg-hero` surface, holding its most important figure. Forms, report detail, lists and dialogs get none; list pages use tinted count tiles instead.

**The Tinted-Tile Rule.** Count tiles that filter a list (Laporan status, To Do counts) are tinted by meaning with an icon: revision amber, waiting-approval muted, follow-up brand soft, in-progress brand soft, done emerald, overdue red. The selected tile gets a 2px ink ring.

**The Two-Signal Rule.** Status is always color plus a text label. Labels come from `lib/reports/checklist-status-labels.ts` and the badge tones from `components/shared/sparta-status-badge.tsx`.

**The No-Literal Rule.** Components use tokens (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-brand-strong`, `bg-brand-soft`), never hex literals. A new color needs a token first.

## 3. Typography

**Font:** Geist (fallback `ui-sans-serif, system-ui, sans-serif`), loaded with `next/font`. **Mono:** Geist Mono for codes.

One typeface, several weights. Fixed rem scale, no fluid sizes.

### Hierarchy
- **Display** (600, 1.5rem): page title. One per screen.
- **Headline** (600, 1.125rem): section heading.
- **Title** (500, 0.9375rem): row title, panel title, table column title.
- **Body** (400, 0.875rem, line-height 1.6): content, descriptions. Long notes capped at ~70ch.
- **Label** (500, 0.75rem): chips, field labels, nav labels. Uppercase only for short category labels, with `tracking-wide`.
- **Code** (Geist Mono 500, 0.8125rem): `ENG-…`, `WP-…`, `SAT/FRM/…`.

### Named Rules
**The One-Face Rule.** No second family, no display face, no size above 1.5rem inside the app.

## 4. Layout

- **BES (mobile):** single column, `max-w-lg` centered, 16px side gutter, fixed top header (title, back button, notifications, profile), fixed bottom navigation (Dashboard, Laporan, Aktivitas, Preventif). Content gap 24px between sections.
- **Reviewer (desktop):** collapsible ink sidebar + sticky page header with breadcrumb and page actions; content padding 16px mobile / 24px desktop. Sidebar becomes a sheet on small screens.
- **Sections, not boxes:** a section is a heading + its content; lists are rows separated by `border-b border-border`. Spacing: more space above a heading than below it.
- Touch targets at least 44px on BES screens.

## 5. Elevation & Depth

Flat. Depth comes from tonal layering (`bg-muted` vs `bg-background`) and 1px borders.

### Shadow Vocabulary
- **None:** rows, sections, cards on mobile.
- **`shadow-xs`:** outline buttons and inputs on desktop, for affordance only.
- **`shadow-md` or stronger:** overlays only (dialog, sheet, popover, dropdown, toast).

### Named Rules
**The Flat-Mobile Rule.** No shadow on any BES list item, section or card. If something needs a shadow to read as separate, restructure it.

**The No-Glass Rule.** No `backdrop-blur` on content surfaces and no translucent panels. The only gradient is the orange hero (One-Hero Rule). The only blur allowed is on the fixed header and bottom navigation, where content scrolls underneath; white overlays (`bg-white/30`) are allowed inside the hero only.

## 6. Shapes

Radius base 10px (`--radius: 0.625rem`).
- `rounded-md` (8px): inputs, small buttons, thumbnails.
- `rounded-lg` (10px): buttons, the rare container, photo tiles.
- `rounded-xl` (14px): dialogs, sheets, count tiles.
- `rounded-card` (16px): dashboard cards and the hero (`Card` component default).
- `rounded-full`: chips, avatars, step dots.

**The Modest-Corner Rule.** Content containers never exceed `rounded-card` (16px). `rounded-2xl`/`rounded-3xl` are not used.

## 7. Components

### Buttons
- **Primary:** brand fill, ink text, 36px high (44px on BES primary actions), `rounded-lg`. Hover `brand-hover`. Focus ring 3px brand at 50%.
- **Secondary (ink):** `bg-ink text-white`, for the second action next to a primary, or the only action where orange would be too loud (an overdue task).
- **Outline:** white, `border-border`, ink text; hover `bg-muted`.
- **Filter chip** (`components/ui/filter-chip.tsx`): full pill, 36px (44px touch area on BES), white with border; selected = `bg-ink text-white`. Used for kind/preset/filter toggles, never for actions.
- **Ghost:** transparent; hover `bg-muted`. Navigation and secondary actions.
- **Destructive:** red text on `bg-red-50`; solid red only inside a confirmation dialog.
- Labels are verbs ("Kirim Checklist", "Setujui", "Minta Revisi").

### Chips
Full pill, Label type, color + text per the Two-Signal Rule. Same 12px label size inside list rows; nothing smaller.

### Cards / Containers
**The One-Box Rule.** A screen section gets at most one bordered container, and only when it groups a single object the user acts on (the work-permit card, a review decision panel, a form step). Never a box inside a box. Lists, stats and history are flat rows. Container: `bg-card border border-border rounded-card p-4`, no shadow. On dashboards, cards sit on `bg-canvas`. Icon squares in card headers and rows use `bg-brand-soft text-brand-strong`.

### Inputs / Fields
`border-input`, white background, `rounded-md`, 36px (44px on BES forms). Focus: brand ring. Error: red border + message under the field. Search inputs carry a leading search icon.

### Navigation
- **BES bottom nav:** fixed, white at 90% with blur, top border; four items with icon + 12px label; active item `bg-brand-soft text-brand-strong`.
- **Reviewer sidebar:** ink background, white text, active item is a brand pill with ink text; collapsible; sheet on mobile.

### Activity Row (signature component)
Flat row: 36px tonal icon square (`rounded-lg`), report number in Geist Mono, object and location, status chip, actor and relative time; `border-b border-border`, `hover:bg-muted/40`.

## 8. Do's and Don'ts

### Do:
- **Do** use tokens for every color; add a token before using a new value.
- **Do** keep BES screens flat and divided by rows.
- **Do** show status with color and label from the shared helpers.
- **Do** use Geist Mono for codes and numbers that are read character by character.
- **Do** provide skeleton, empty, error and success states for every list and action.
- **Do** keep motion to 150–200ms state changes and respect `prefers-reduced-motion`.

### Don't:
- **Don't** wrap every section in a bordered, shadowed card, and never nest cards.
- **Don't** use glassmorphism, glow, decorative blur, or any gradient other than the one orange hero.
- **Don't** use radius above `rounded-card` (16px) on content containers.
- **Don't** use orange for decoration, headings, inactive states, or problem states (use red).
- **Don't** put white text on a brand fill or the hero; use ink.
- **Don't** use blue, purple or indigo for roles or info boxes.
- **Don't** add a second typeface or a display size above 1.5rem.
- **Don't** use a colored left border thicker than 1px as an accent.
