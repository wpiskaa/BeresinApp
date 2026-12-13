# DESIGN.md - Beresin

Design direction for the **Beresin** frontend web application, derived from `beresin_brand_sheet_v2.png`, `SRS-KJ-003 v1.2`, and the live backend OpenAPI specification (`https://api.serverrafli.my.id/docs/api`).

## Design Read & Dials

Reading this as: hyper-local campus service marketplace web application (mobile-first PWA, desktop web, provider workspace, AI customer service, and admin console) for university students and campus operators, in an Ultra-Calm Utilitarian style, dial **ENERGY 1 / RHYTHM 1 / MOTION 1**.

- **ENERGY 1 (Calm):** Quiet stone-paper surfaces, restrained typography, zero promotional noise.
- **RHYTHM 1 (Uniform & Predictable):** Consistent list rows, clear hairline dividers, predictable form layouts for fast transaction completion.
- **MOTION 1 (Hover & Focus States Only):** Subtle 150ms state transitions on interactive controls, respecting `prefers-reduced-motion: reduce`.

## Brand Identity (`beresin_brand_sheet_v2.png`)

- **Name:** `Beresin`
- **Logo Mark:** Rounded square (`#047857` on light, `#FFFFFF` with `#047857` glyph on dark, `#1C1917` monochrome) holding a bold geometric `B` paired with a bottom-right mint dot (`#6EE7B7`).
- **Identity Motif:** The `#6EE7B7` mint completion dot, representing "tuntas / beres" in the logo mark and used strictly for real live/active system states (never decorative).

## Color Palette (WCAG 2.1 AA Verified)

- `--bg-canvas`: `#FAFAF9` (Kanvas, page ground)
- `--bg-surface`: `#FFFFFF` (Panels, inputs, floating overlays)
- `--bg-subtle`: `#F5F5F4` (Subtle table headers, inactive tabs, disabled controls)
- `--ink-primary`: `#1C1917` (Tinta, 17.49:1 on white, 16.74:1 on canvas)
- `--ink-secondary`: `#57534E` (Tinta 2, 7.63:1 on white, 7.30:1 on canvas)
- `--ink-muted`: `#6B6660` (5.68:1 on white, metadata & placeholders)
- `--brand-primary`: `#047857` (Hijau utama, 5.48:1 with white text, primary CTAs and active navigation only)
- `--brand-hover`: `#064E3B` (Hijau tua, hover/active states)
- `--brand-mint`: `#6EE7B7` (Mint accent strictly for logo mark dot and active status indicator, never text)
- `--border-hairline`: `#E7E5E4` (1px structural dividers)
- `--border-input`: `#D6D3D1` (Form controls)
- `--status-ok-bg`: `#ECFDF5` / `--status-ok-text`: `#047857` (5.21:1)
- `--status-wait-bg`: `#FEF3C7` / `--status-wait-text`: `#92400E` (6.37:1)
- `--status-err-bg`: `#FFE4E6` / `--status-err-text`: `#9F1239` (6.68:1)

## Typography

- **Primary UI Font:** `Plus Jakarta Sans` (humanist-geometric sans designed for Indonesian legibility, single family across display, headings, and body copy).
- **Machine Code Font:** `JetBrains Mono` strictly for 6-character meeting-point codes, OTP codes, and transaction reference IDs.

## Architectural Decisions (R-31)

- **Why this palette:** Two warm stone neutrals keep transaction screens calm and readable in daylight on mid-range Android phones, while one forest green accent guides the primary action without color noise.
- **Why flat hairline lists instead of nested bordered cards:** Removing boxes-inside-boxes increases scan speed on 360px-1440px screens and eliminates visual clutter.
- **Why custom 1.75px SVG icons and zero emojis:** Consistent geometric line icons reinforce trustworthiness for escrow payments and avoid generic AI visuals.
- **Why rectangular 6px-8px radii:** Clear distinction between inputs, buttons, and status tags without pill-shaped uniformity.
- **Why explicit Empty, Loading, and Error states on every data view:** Live backend data may be empty or unreachable; honest states communicate cause and next action without fabricated metrics or reviews.
