---
inclusion: always
---

# Design: high-end, haunting, every effect has a job

Feel: a candlelit séance room meets a premium product site (think award-winning
portfolio sites). Dark, cinematic, smooth 60fps, never cheesy.

## Palette and type
- Background: near-black violet-blue `#07060b`, surfaces `#100e18`, lines `#2a2540`.
- Accent: candle amber `#f4b860`; spirit glow: pale cyan `#9fe8ff` used sparingly.
- Text: bone `#ece6da`, muted `#9a93a8`.
- Display: an elegant high-contrast serif (letters of the board, headings).
  Body: clean sans. Numbers: tabular.

## Signature interactions
- **Cursor:** custom planchette cursor with a soft light trail; grows over interactive
  elements. Hidden on touch devices.
- **Fog:** WebGL noise fog that drifts and parts around the cursor.
- **Candles:** flicker; brighten when the cursor is near.
- **Ouija board:** letters glow on hover; planchette glides letter to letter to spell answers.
- **Scroll story (landing):** sections reveal on scroll; counters count up; a thin
  animated arrow invites scrolling; parallax on the board.
- **Heartbeat:** EKG line draws itself left to right; flatline tone in the colour shift.
- **The site rises:** archived homepage fades in desaturated, slight flicker, vignette.
- **Hover:** cards lift with a faint glow; buttons have a light sweep.

## Rules
- Animations 150–600ms for UI, longer only for set pieces. Ease-out curves.
- `prefers-reduced-motion`: no fog motion, no trail, instant reveals.
- WCAG AA contrast for text. Visible focus rings. Everything keyboard accessible.
- No skulls, gore, jump scares or stock-horror fonts.
