---
inclusion: fileMatch
fileMatchPattern: "app.py"
---
# Design: Spec2Cloud FinOps (dark, Operate mode)

Source: Stitch project `2411417051737197244`, screen `bf6c3a33a6214477b99923b8f9e0a09b`, checked against the real screenshot and HTML. Where the Stitch prose and the rendered HTML disagree, the HTML wins. Skill: `impeccable` (critique, polish) after the first working UI.

## Tokens actually rendered (the earlier prose values were wrong)
- Page `#0f131c`. Cards `#181c24`. Inputs, presets, inner rows `#262a33`. Sidebar-style panels `#181c24`.
- Border `#3c4947` at 30-40% opacity, 1px. Text `#dfe2ee`, muted `#bbcac6`.
- Teal `#4fdbc8` for KPI values, slider and Generate fill (text on it `#003731`); `#14b8a6` for active fills.
- Amber `#ffb95f` for the risk KPI and unknown values. Tags: High `#93000a`/`#ffdad6`, Medium `#ee9800`/`#5b3800`, Low `#353942`/`#dfe2ee`.
- Inter 400/600 for text. JetBrains Mono 400/500 for numbers, presets, labels (11px, uppercase, 0.05em), fixes. Sizes 28/20/16/13/12, KPI value 32.
- Radius is 8px on cards and inputs, 4px on tags (the "0px" in the Stitch prose was not rendered). 8px grid; card padding 24, gap 16.

## Layout (desktop)
- Left column about one third: title "Spec2Cloud", tagline, "Describe your app" box, 3 presets, model select, Generate. Right two thirds: 4 KPI cards, "Monthly users" slider (100 to 100,000, step 500, default 5,000; end labels FYP demo / campus wide / national), Architecture card beside Cost per service, Top 3 traps, footer.
- Use `st.sidebar` for the left column. Footer: "Estimates only, not a quote. Free tier is not guaranteed."

## Drop from the Stitch screen
- Side nav (Cost Calculator, Student Grants, Budgets, Settings), top bar, "Live status", USD/PKR toggle, bell, avatar, "Inspect" buttons, pulse dot, blur and shadow. Reason: extra pages and fake features.
- Decorative icons. Fake latency ("0ms", "~120ms"), "Cloudflare Pages", "Student Grants", "multi-cloud", "Built for Pakistan academic initiatives". Reason: unsupported claims.
- Stitch model list (Gemini 1.5 Pro, Claude, GPT-4o). Use only the configured Gemini IDs.

## Fixes to the Stitch design
- KPI values wrap at 32px ("Rs. 3,450", "2 Warnings"). Use 24px values and a number only; Risks KPI shows the count (always 3).
- Label KPI 3 "Cost after free allowances", never "fully covered". Unknown price shows "unknown" in amber with no bar.
- Architecture uses `st.mermaid_chart` (Stitch drew boxes). Add alt text. Severity tags always carry words.
- Stitch numbers ($12.40, Rs. 3,450, $6.20 and others) are illustrative only. Every shown number comes from Python and `pricing.json`.
- Streamlit theme sets colours; confirm primary-button text contrast (`#003731` on `#4fdbc8`) in task 4, else add 1 CSS rule.
