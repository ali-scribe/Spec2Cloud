# Spec2Cloud design resource map

Checked 2026-11-30 (Task 7A audit, Task 7A.2 install). Licences were read from each repository's licence file or GitHub's licence metadata on that date. Re-check before using a resource, because upstream terms can change.

## Authority order

1. Spec2Cloud product requirements and user needs (`.kiro/steering/product.md`, `.kiro/specs/react-frontend/requirements.md`).
2. The approved Spec2Cloud design system: `.kiro/steering/frontend-design.md` and the tokens in `frontend/src/styles/index.css`. The Streamlit palette in `.kiro/steering/design.md` governs `app.py` only.
3. Impeccable: design-system workflow, critique and refinement.
4. Taste Skill: art direction (reference only, not installed).
5. UI UX Pro Max: design research, patterns and token structure.
6. Hallmark: originality principles (reference only, not installed).
7. Unslop: final anti-pattern review.
8. Component and animation resources: optional implementation references.

No resource may override the approved tokens. A skill may advise; a change to tokens, fonts, layout rules or dependencies needs explicit approval. Activation rules are in `.kiro/steering/design-skills.md`.

## Installed skills

All three were copied byte-for-byte from the pinned commit. No installer, launcher or script was run. Each folder holds the upstream `LICENSE` and a `SOURCE.md` with the commit and the commands that are not approved.

| Skill | Activate with | Upstream folder | Commit | Licence | Free use | Purpose | Restrictions | Attribution |
|---|---|---|---|---|---|---|---|---|
| Impeccable 4.12.0 | `/impeccable` | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) `.kiro/skills/impeccable/` | `89dd7ea1627fa5a68fc528212293fa9e46ee8972` | Apache-2.0 | Yes, including commercial | Critique, audit, polish, hardening of existing UI | Not approved: engine launcher (`scripts/impeccable`, `impeccable.cmd`; downloads a binary), `npx impeccable install`, `init`, `document`, `live`. No `PRODUCT.md` or `DESIGN.md` writes. | Keep `LICENSE` and `NOTICE.md`; state changes in any modified file. |
| UI UX Pro Max | `/ui-ux-pro-max` | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) `.claude/skills/ui-ux-pro-max/` | `8dcc92c1970fa40d204dcdcce42bda9862371501` | MIT | Yes | UX rules, accessibility checklists, pattern and token-structure research | Not approved: `--persist`, `--output-dir`, `--preview`, `--tokens` output. Palette and Google Fonts suggestions are advice only (the app uses system fonts offline). | Keep the MIT copyright notice. |
| Unslop | `/unslop` | [heydamir/unslop](https://github.com/heydamir/unslop) `skills/unslop/` | `620163eedb3529d9cd23a3994ed8d287d06f760d` | CC BY 4.0 | Yes, including commercial, with credit | Final anti-slop review of a screen | Not approved: `scripts/snapshot.mjs`, `scripts/story.mjs` (Chrome, ffmpeg), Playwright install for the skill, image-generation services or MCP. | Credit Damir Sokolovsky ([@heydamir](https://x.com/heydamir)) and link https://github.com/heydamir/unslop in any copy or adaptation. |

## Reference-only skills (not installed, not approved for install)

| Skill | URL | Licence | Free use | Why not installed |
|---|---|---|---|---|
| Taste Skill 2.5.1 (`design-taste-frontend`) | https://github.com/Leonxlnx/taste-skill (`skills/taste-skill/`) | MIT | Yes | Built for marketing sites: Google Fonts, photo library, shaders, a Claude-only Stop hook, and a broad description that would activate on most UI work. |
| Hallmark 2.0.0 | https://github.com/Nutlope/hallmark (`skills/hallmark/`) | MIT (photos keep their own Wikimedia licences) | Yes | Its floor bans tracked-capital labels (conflicts with HIGH/MEDIUM/LOW severity words), requires a CSS stamp and reads a root `design.md`. |

## Component references (reference only; nothing installed)

Every one ships as copy-paste source or a shadcn registry. Copying a component brings new packages (at least `clsx`/`tailwind-merge`, usually `motion` or `lucide-react`); each package needs approval under the dependency rule. shadcn/ui is not initialised and must not be initialised to reach a registry.

| Library | URL | Licence | Free use | Purpose | Restrictions |
|---|---|---|---|---|---|
| React Bits | https://reactbits.dev, https://github.com/DavidHDev/react-bits | MIT + Commons Clause | Yes inside an app or site | Expressive animated components | Do not sell, sublicense or redistribute the components themselves. |
| Kokonut UI | https://kokonutui.com, https://github.com/kokonut-labs/kokonutui | MIT | Yes | AI chat and agent UI patterns | shadcn registry; uses `motion`, `lucide-react`, shadcn primitives. |
| Cult UI | https://www.cult-ui.com, https://github.com/nolly-studio/cult-ui | MIT | Yes | Distinctive interactive components | shadcn registry; Tailwind and Motion. |
| ReUI | https://reui.io, https://github.com/keenthemes/reui | MIT | Yes | Dashboard and data components | shadcn registry; Radix/Base UI, TanStack Table. |
| Animate UI | https://animate-ui.com, https://github.com/imskyleen/animate-ui | MIT + Commons Clause | Yes inside an app or site | Animated primitives | Do not sell or redistribute the components in their original form. |
| Velora UI | https://velora.colorlib.com, https://github.com/ColorlibHQ/velora-ui | MIT | Yes | Lightweight components and sections | shadcn registry; targets Next.js 16, Tailwind 4, Motion. |

## Animation references (reference only; nothing installed)

Motion follows the bands in `DESIGN-SYSTEM.md` §9 (micro 100–180 ms, functional 180–300 ms, expressive about 300–500 ms, one-shot), with every duration 0 under `prefers-reduced-motion`. The project's own WAAPI and CSS helpers cover the planned motion. No animation library is approved; any addition passes the adoption gate in `.kiro/steering/tech-stack.md`. The last measured entry bundle is 121.67 kB gzip (Vite) / 120.54 kB (Node zlib), 2026-12-10, from `src/test/dist.test.ts`.

| Library | URL | Licence | Free use | Best at | Reduced motion |
|---|---|---|---|---|---|
| Motion | https://motion.dev, https://github.com/motiondivision/motion | MIT | Yes | Everyday React enter, exit and layout transitions | `MotionConfig reducedMotion="user"`, `useReducedMotion` |
| GSAP | https://gsap.com | Proprietary GSAP licence (Webflow) | Yes, including commercial | Timelines, scroll-driven effects | Manual (`matchMedia`) |
| Anime.js | https://animejs.com, https://github.com/juliangarnier/anime | MIT | Yes | Lightweight timelines, SVG | Manual |

GSAP's licence forbids use in tools that compete with Webflow's visual animation builder and forbids removing its notices. That does not affect Spec2Cloud, but it is not open source.

## Approved assets

No library in this map is approved for installation. Assets are approved separately from packages, in `.kiro/steering/tech-stack.md` ("Approved assets").

| Asset | Source | Licence | Use | Status |
|---|---|---|---|---|
| Estimate Serif (renamed subset of Source Serif 4) | Adobe, https://github.com/adobe-fonts/source-serif, release 4.005R | SIL OFL 1.1 | Display only: PKR figure and chapter titles. Rules in `frontend-design.md` | Added 2026-12-12 as `frontend/public/fonts/estimate-serif-600-latin.woff2`; licence in `frontend/public/fonts/OFL.txt`, credit in `THIRD_PARTY_NOTICES.md`. Approval in `tech-stack.md` |

## MCP

No MCP server is configured for design work. The only official integration found is the shadcn MCP server (`npx shadcn@latest mcp`), which reads a project `components.json` and installs components and packages, so it is not used. To inspect a registry component without installing it, read its registry JSON directly (for example `https://kokonutui.com/r/<name>.json`).

## Using third-party code or instructions

- **Selection:** a component may be adapted only if it uses the approved tokens, meets WCAG 2.2 AA, respects reduced motion, adds no unapproved package, and needs no raw HTML injection (ESLint bans it outside `DiagramView.tsx`).
- **Dependencies:** any new npm package needs explicit approval first, as in `.kiro/steering/tech-stack.md` and `vibe-rules.md`.
- **Attribution in code:** put a header comment on each adapted component with its source URL, author, licence and commit, and list it in a `THIRD_PARTY_NOTICES.md` at the repository root when the first one is added.
- **Adapted skill text:** quote or adapt skill instructions only with the licence's credit (Unslop: name and link; Impeccable: keep the Apache notice and mark changes).
