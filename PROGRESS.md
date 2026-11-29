# Progress

## Works
- Tasks 1-4 done; Task 4 polish code written. Last verified run (before polish): pytest 85 passed, ruff clean.
- Chrome CDP check at 1280px (before the final layout edits): Dark and Light palettes render; System follows the OS preference; no KPI value wraps; "Known monthly cost" hero and partial notice show for Lahore Food Rescue.
- Polish code: exact model label (never blank), Rs. 0 "known part only" wording, stale-result tag with Clear/Load offline recovery, inputs disabled during generation, full-width cost table, README rewritten, UI hook text updated.

## In progress
- Waiting for the user to run pytest and ruff on the polished code, and to choose theme option A (follow OS) or B (Dark only).

## Broken / open
- The terminal stopped responding mid-task; pytest/ruff for the polish are NOT verified.
- Dark is not the first theme for visitors whose OS is light: Streamlit starts in "System" and has no API to force Dark while keeping Light/System.
- Where Streamlit 1.67 exposes the manual theme switch was not found (viewer menu showed only Print and Record screen).
