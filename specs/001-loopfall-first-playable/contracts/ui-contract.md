# Contract: User Interface

What the player can do, and how, independent of styling. It traces to spec FR-025 to FR-032 and
AC9 and AC10.

## Screens

Title → level briefing → round (board + Ledger + actions + feedback) → level summary → … →
session summary. Error screen for content and loading failures (names the round; offers Retry).

## Controls

| Control | Pointer | Keyboard | Available when |
| --- | --- | --- | --- |
| Crown island | Click the island's crown target | Focus the island, Enter or Space; or the Ledger radio group | Phase `root` or `failure` |
| Set port role | Click the gate (cycles unset → root → designated → blocked) | Focus the gate, Enter or Space cycles; or the Ledger `<select>` | Phases after `root` |
| Hint | Button | Button | Always; tier 1, then tier 2 |
| Worked solution | Button (after tier 2) | Button | Always; read-only side panel (FR-017a) |
| Submit | Button | Button | Until solved; then disabled |
| Next | Button | Button | Only after solved |
| Restart | Button → confirm dialog (Confirm / Cancel) | Same; Escape = Cancel | Always |
| View toggle | Illustrated ↔ schematic | Button | Always; forced to schematic if art is unavailable |
| Map / Ledger toggle | Button | Button | Always; Ledger is the default below 720 px wide |

## Focus order (AC9, FR-027)

Title → map/Ledger toggle → view toggle → islands by Bridge ID → each island's ports by Port ID →
Hint → Solution → Submit → Next → Restart. After Submit, focus moves to the feedback heading;
after Next, to the new briefing heading. Focus is always visible (2 px minimum outline with 3:1
contrast).

## Accessible names

- Island: "Aerie, priority 4096, MAC 02:00:00:00:00:0a, crowned root" (state appended).
- Gate: "Bastion port 128.2 toward Cinder, role Designated" (or "no role").
- Ledger: a `<table>` with caption, grouped by island; values in monospaced text.

## Feedback (AC10, FR-028)

An `aria-live="polite"` region with a heading ("Correct" or "Not yet"), the explanation, and any
consequence lines. It stays until the player acts. Roles are always text plus an icon (lantern,
pennant, portcullis with ear) plus a shape; never colour alone.

## Result display (AC2, AC3, AC13, FR-012)

- **Correct:** the board switches to the `lit` state: forwarding links solid and heavier with a
  "Forwarding" label, the root shows its crown, and each blocked end shows "Blocked, still hears
  BPDUs". In the illustrated view, messenger birds play on top of this (static under reduced
  motion).
- **Incorrect:** every wrong gate or wrongly crowned island is marked "Wrong" on the board and in
  the Ledger, without its expected role. The feedback explains only the first wrong step in
  election order, and only that step's correct role is named. Correct roles for every port appear
  only in the worked solution, which is recorded as assistance (C2, C3).
- **Consequences** (Levels 3 and 4 only): storm on loop links, dimmed "Unreachable" islands, or
  the AC13 sentence, each with text.
- Markings and the `lit` state clear when the player changes a choice or presses Next.

## Motion (FR-030, FR-031)

Birds, storm, dimming and falls take at most 1.5 s and never block input; the Level 4 fall is
skippable. Under `prefers-reduced-motion: reduce`, each becomes its static variant plus a caption
with the same information, and idle bobbing and cloud drift stop.

## Layout (SC-010)

- **1280×720**: map about 60% of the width; Ledger and actions beside it; feedback below.
  Submit, Hint and Next are visible without scrolling the page.
- **360 px wide**: Ledger is the main view; the map is optional. Dense values scroll inside a
  labelled region; the action bar stays visible.
