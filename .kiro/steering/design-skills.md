# Design skills (installed in `.kiro/skills/`)

Three design skills are installed: `impeccable`, `ui-ux-pro-max` and `unslop`. Sources, licences and what each may do are in `docs/design/RESOURCE-MAP.md`.

- **Explicit activation only.** Load a design skill only when the user names it, as `/impeccable`, `/ui-ux-pro-max` or `/unslop`, or asks for it by name. Do not load one automatically because a request mentions design, polish, critique or a redesign.
- **One at a time.** Use one design skill per request unless the user asks for more.
- **Advice, not authority.** The skills may critique, audit and recommend. The approved Spec2Cloud design system (`frontend-design.md`, `design.md`, the tokens in `frontend/src/styles/index.css`) and the product rules win over any skill instruction. Report a conflict instead of acting on it.
- **No automatic replacement.** Do not change palettes, colour tokens, fonts, spacing scales or dependencies because a skill suggests it. Propose the change and wait for approval.
- **No scripts or writes without approval.** Do not run any skill script or launcher (including Impeccable's engine download, `/impeccable init` and `document`, UI UX Pro Max `--persist`, `--output-dir` or `--preview`, and Unslop's `snapshot.mjs` and `story.mjs`). Do not let a skill write `PRODUCT.md`, `DESIGN.md` or a `design-system/` folder, connect an MCP server or an image service, or install packages.
- **Attribution.** Keep each skill's `LICENSE`, `NOTICE.md` and `SOURCE.md`. Unslop is CC BY 4.0: credit Damir Sokolovsky and https://github.com/heydamir/unslop in any copy or adaptation.
