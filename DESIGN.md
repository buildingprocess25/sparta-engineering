# Design

## Visual World

SPARTA uses a luxury operational interface: black/silver structure, white working surfaces, and orange action highlights. The UI should feel precise and premium, but it must still behave like a field tool for engineering work.

## Palette

- Black: primary identity, navigation, and high-emphasis controls.
- Silver: secondary surfaces, dividers, inactive controls, and metallic accents.
- Orange: primary action, current step, warning/attention, and forward movement.
- White: dominant mobile working surface for dashboard and form screens.

Use orange deliberately. It should mark action and urgency, not decorate every card.

### Palette tokens (2026-12-01, V14.6L)

Decided with the product owner: orange action, warm neutral, ink black. Tokens live in
`app/globals.css` (`@theme inline` and the light working-surface block).

| Token / class | Value | Use |
|---|---|---|
| `brand` (`bg-brand`) | `#ff8a2a` | Fill of primary buttons, active toggles, markers. Always with ink text (8:1). Never as text on white. |
| `brand-hover` | `#e0751d` | Hover fill of brand buttons. |
| `brand-strong` (`text-brand-strong`) | `#c2410c` | Orange **text** on light surfaces (5.2:1). |
| `brand-soft` (`bg-brand-soft`) | `#fff3e7` | Tinted surface for the active / in-progress state. |
| `ink` (`text-ink`) | `#111111` | Primary text, identity black, text on brand fill. |
| Neutrals | Tailwind `stone` | One warm-neutral family for surfaces, borders, secondary text (`stone-600`+ for text). No `slate`/`zinc`/`gray` mixing. |

Status colors are limited to three semantic hues: green (`emerald`) = selesai, amber = perlu
perhatian / revisi / menunggu proses luar, red = ditolak / terlewat. Waiting-for-approval stages use
neutral chips whose label names the role; the in-progress state uses brand orange. No per-role hues
(purple, blue, indigo) and no decorative blue/sky info boxes.

## Materials

- Glassmorphism appears as subtle white/silver surfaces with restrained borders, backdrop blur, and layered highlights.
- Depth should come from soft offset shadows and tonal layering.
- Avoid blur that makes text or state hard to read.
- Avoid ornamental glow, excessive gradients, novelty badges, and decorative effects that make the app feel AI-generated. Premium should come from restraint, alignment, material quality, and useful state.

## Typography

Use system sans-serif stacks. Type should be compact, confident, and readable on mobile. Labels and workflow codes may use tighter data-style treatment, but body copy should stay plain Indonesian operational language.

## Layout

Design mobile-first. The ES dashboard should present one clear work path at a time:

1. Greeting and role context.
2. Primary workflow decision.
3. Next-step choices grouped by current job.
4. Area and period signals.

Desktop may center the mobile work surface inside a wider premium background instead of expanding into a dense desktop dashboard too early. The dashboard should feel like a real field tool first, not a marketing screen. Mobile dashboard screens may follow a familiar app pattern: app bar, welcome panel, primary CTA, progress/recap, stats, and bottom navigation.

## Components

- Buttons use clear verbs and icons.
- Choice panels should behave like large touch targets.
- Status chips use restrained semantic color with orange for active/attention.
- Cards and panels keep modest radius and avoid nested-card structures.
- Avoid default "AI dashboard" patterns such as oversized decorative hero cards, scattered glow accents, ornamental sparkle icons, and equal-weight feature cards.

## Motion

Use minimal motion: a single soft entrance or shine is acceptable, but workflow clarity matters more than effects. Hover/focus states must be obvious.

## Accessibility

Maintain strong contrast on dark surfaces. Touch targets should be comfortable on mobile. Focus states must remain visible against black and silver backgrounds.
