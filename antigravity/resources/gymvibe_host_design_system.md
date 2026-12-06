---
name: "GymVibe Host — Design System"
description: "Dark-first, high-energy audio console design system for gym and live event music hosts with customizable theme accents."
---

## Overview

GymVibe Host is a dark-first, high-energy control console built for fitness instructors, gym floor managers, and live event DJs. Its visual language pairs an obsidian broadcast backdrop (`#080B0E`) and slate-charcoal cards (`#12171E`) with crisp geometric typography, tabular telemetry for BPM and vote counts, and a modular accent system led by **Verde Eléctrico** (`#10B981`).

The interface feels like modern pro-audio hardware: grounded, legible under bright gym lighting or dim club spots, and immediately scannable so a host can manage playback, moderate crowd-voted tracks, or share the room QR code in a single glance.

## Colors

The palette preserves the exact dark surfaces and theme accent colors specified for GymVibe Host, supported by neutral tonal steps for borders, secondary text, and elevated controls.

- **Background (`canvas-bg`):** `#080B0E` — Deep obsidian canvas that eliminates glare and lets album art and live status indicators stand out.
- **Card Surface (`surface`):** `#12171E` — Primary card container for the player, theme customizer, vote queue, and session history.
- **Default Accent (`verde-electrico`):** `#10B981` — High-energy electric green used for active playback states, primary CTAs, and live status badges, paired with `#002113` (`on-verde-electrico`) for high-contrast text.
- **Event Theme Presets:** `fuego-red` (`#EF4444`), `fuego-orange` (`#F97316`), `cyber-pink` (`#EC4899`), `cyber-violet` (`#8B5CF6`), and `solar-yellow` (`#EAB308`) power one-click room theming.

```yaml
colors:
  canvas-bg: "#080B0E"
  surface: "#12171E"
  surface-container-low: "#171C23"
  surface-container: "#1E242D"
  surface-container-high: "#2C3138"
  on-surface: "#EDF1FB"
  on-surface-variant: "#A7ABB5"
  outline: "#42474F"
  outline-variant: "#2C3138"
  verde-electrico: "#10B981"
  on-verde-electrico: "#002113"
  verde-container: "#003824"
  on-verde-container: "#6FFBBE"
  fuego-red: "#EF4444"
  fuego-orange: "#F97316"
  cyber-pink: "#EC4899"
  cyber-violet: "#8B5CF6"
  solar-yellow: "#EAB308"
  on-solar-yellow: "#251A00"
  error: "#FF5449"
  on-error: "#410002"
  error-container: "#690005"
  on-error-container: "#FFDAD6"
  neutral-10: "#171C23"
  neutral-20: "#2C3138"
  neutral-30: "#42474F"
  neutral-70: "#A7ABB5"
  neutral-95: "#EDF1FB"
```

## Typography

A three-role Google Fonts system balances athletic display punch with scannable UI labels and precision audio telemetry:

- **Headline (`Wix Madefor Display`):** Geometric, confident letterforms for venue titles, track names, and section headers.
- **Body (`Radio Canada Big`):** Clean neo-grotesque clarity for artist names, requester badges, and control labels.
- **Mono (`Spline Sans Mono`):** Tabular, crisp monospace for BPM readouts, track timecodes, room PINs, and vote counters.

```yaml
typography:
  display-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Radio Canada Big"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Radio Canada Big"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Radio Canada Big"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Radio Canada Big"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Radio Canada Big"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

The dashboard uses a **12-column responsive CSS Grid** constrained to a `1440px` maximum width on desktop, collapsing cleanly to a single-column stack on mobile viewports. A strict `4px` / `8px` spacing rhythm keeps dense audio controls aligned without crowding.

- **Header:** Full-width top bar anchoring venue identity, live broadcast badge, QR/PIN modal trigger, and room settings.
- **Primary Workspace:** Asymmetric 12-column split on desktop (`lg:col-span-5` for the Main Player & Session History stack, `lg:col-span-7` for the Live Vote Queue), with the Theme Customizer strip positioned cleanly above or alongside the deck for instant brand switching.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface stepping paired with subtle low-contrast borders (`outline-variant` `#2C3138`)**, avoiding heavy drop shadows on dark backgrounds. The base canvas (`#080B0E`) recedes behind primary cards (`#12171E`), while nested interactive rows, progress tracks, and hover states step up to `surface-container-low` (`#171C23`) and `surface-container` (`#1E242D`).

## Shapes

Rounded, tactile hardware geometry balances modern web polish with approachable touch targets for tablet and desktop hosts.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, immediate, and restrained. Button presses, theme preset switches, and queue actions respond within `120ms` using `ease-out` curves, while modals and drawers enter smoothly over `220ms`. Progress bars and volume sliders update smoothly without layout shifts.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

All interface copy is written in energetic, direct **Spanish** suited for gym staff and event hosts:

- **Tone:** Confident, concise, and action-oriented (e.g., *"En Vivo y Transmitiendo"*, *"Mostrar Código QR"*, *"Reanudar cola"*).
- **Capitalisation:** Title case for venue names, track titles, and theme names; sentence case for status descriptions and secondary actions.
- **Telemetry Formatting:** Always use `tabular-nums` for BPM (`128 BPM`), track timecodes (`02:14 / 03:45`), vote counts (`+14`), and room PINs (`PIN: 4829`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html`: `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html`: `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html`: `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **List** → `@components/list.html`: `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
