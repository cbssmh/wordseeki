# Word Seeki Development Log

An ad-free, offline-first word search PWA, the next app after Sudoki. Live at https://cbssmh.github.io/wordseeki/

## Product principles

- Open it any time, solve without instructions, and just leave.
- No timer, ranking, account or ads.
- No features nobody asked for.

## Decisions

| Area | Decision | Why |
|---|---|---|
| Grid | 10 × 12, 12 words | A 13-column book grid gives cells too small for a finger |
| Directions | All 8 | Same as the paper book |
| Selection | Swipe only, snapped to 8 directions | Common in popular apps; tap first/last can be added if swiping is hard on a phone |
| Layout | Board in the middle, word list below | Agreed from the mockup |
| Words | New puzzle each time from a topic pool | Nothing copied from the book |
| Design | Sudoki style with mint background and pink board; Kiki wears round glasses | Same family, told apart at a glance |
| Collection | 3 × 3 picture per topic, one piece per solved puzzle, two pictures per topic | Same as Sudoki, filled separately for Food and Animals |
| Pictures | Plain portraits, one accessory and one background colour each | Easy to tell apart, even as small thumbnails |
| Puzzles solved before the collection | Give no piece | Only a solve counts |
| Confetti | Short burst that fades out | Must not cover the picture |
| Popups | Close on outside tap or Esc; dialog uses `overflow: clip` | With `hidden`, focusing a button scrolled the dialog and the sheet jumped |
| Zoom | Pinch and double-tap zoom turned off | It got in the way of swiping |

## Not verified yet

- Swipe feel and one-handed reach on a real iPhone.
- Safari engine: tests ran in Chromium only.
- Offline launch and status bar on iPhone.
- Collection screens and popups on iPhone.

