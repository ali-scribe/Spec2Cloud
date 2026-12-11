<!-- Generated from packages/core/src/design-playbook.ts by `bun --filter @cc/design-tool skill:build`. Do not edit by hand. -->

# 30 tells of AI-generated UI

Each tell: what it looks like, the fix, and when it is fine. Live examples of every tell next to its fix: https://kesai.dev/design/tells. With the Kesai MCP connected, `check_design` measures the ones that list a check id; judge the rest on a screenshot.

## Text and copy

### Eyebrow above every heading

- **Looks like:** Small ALL-CAPS, wide-tracked label (or '01 /', '— HOW IT WORKS', an arrow) over each section title.
- **Why it reads as generated:** Generators add a kicker to every block by reflex; it repeats the heading and turns every section into the same template.
- **Instead:** Sentence-case heading alone. If a label is truly needed, use the product's own navigation name.
- **Fine when:** A single deliberate kicker on a website hero when it carries information the heading does not.
- **Measured by:** `eyebrow`

### Heading + subtitle + description

- **Looks like:** Every block gets a title, a muted subtitle and a description; captions restate the visual's title; helper text under every control.
- **Why it reads as generated:** Filling every slot is a template habit. People skim headings and visuals; restated text is noise.
- **Instead:** One heading and at most one line of subtext, only when it adds information. Explanations go in tooltips.
- **Measured by:** `subtitle-stack`

### Same fact said twice

- **Looks like:** A value, then '+12% vs last week', then 'previous: 1,204', then a sentence restating the change.
- **Why it reads as generated:** Redundancy reads as padding and makes the real comparison harder to find.
- **Instead:** State each comparison once, next to the value it qualifies.
- **Measured by:** `subtitle-stack`, `repeated-text`

### Orphan labels and sprinkled pills

- **Looks like:** 'Updated 2m ago' or '1 not measured' floating in a corner; 'New', 'Beta', version pills on many things; labels pinned onto images.
- **Why it reads as generated:** Metadata without an owner looks decorative and makes people hunt for what it refers to.
- **Instead:** Put text right next to the thing it describes, or remove it. Use a pill only for a state that changes.
- **Measured by:** `badges`

### Text where it doesn't earn its place

- **Looks like:** Explanatory paragraphs in daily-use screens, tooltips duplicated as visible helper text, marketing headers inside the app.
- **Why it reads as generated:** Daily users read nothing twice; each extra line pushes the work down.
- **Instead:** App: labels and data, explanation one step away (tooltip, detail). Website: short, specific copy.
- **Fine when:** First-run, irreversible or compliance moments where reading is the task.
- **Measured by:** `text-economy`

### Sentence-length buttons

- **Looks like:** 'Click here to get started with your workflow'; the reflexive 'Get started' + 'Learn more' pair everywhere.
- **Why it reads as generated:** A label must say what pressing it does; a sentence is read, not recognised.
- **Instead:** 1–3 words naming the action ('Export CSV', 'Invite'). The explanation goes in a tooltip.
- **Measured by:** `button-label`

### Hype vocabulary and AI rhythm

- **Looks like:** Transform, unlock, supercharge, seamless, effortless, elevate, empower, robust, delve, 'in today's fast-paced world', 'not just X, it's Y', rule-of-three lists, em-dash-heavy sentences.
- **Why it reads as generated:** These words are the statistical centre of generated marketing copy; readers have learned to skip them.
- **Instead:** Say what the product does, for whom, with a concrete noun and number.
- **Measured by:** `hype-copy`

### Fake specificity

- **Looks like:** 'Trusted by 10,000+ teams', invented testimonials and stats, KPI tiles nobody measured, John Doe / Acme, 'Welcome back, User 👋'.
- **Why it reads as generated:** Invented proof is the fastest way to lose trust, and placeholder people reveal the template.
- **Instead:** Real data, real names (with permission) or nothing. Realistic sample data in demos, labelled as sample.
- **Measured by:** `fake-specificity`

## Marks and decoration

### Dot separators and status dots

- **Looks like:** '·' between metadata, coloured status dots, pulsing 'live' dots, a dot before a badge label.
- **Why it reads as generated:** Now one of the most common generated marks; colour-only dots also fail people who can't tell the colours apart.
- **Instead:** A word ('Live', 'Failed'), commas, or aligned columns. If a dot stays, it sits next to a text label.
- **Fine when:** A single status dot paired with a text label in a dense list.
- **Measured by:** `dots`

### Thin accent lines

- **Looks like:** Coloured left border on cards, rows, quotes, callouts or steps; a thin coloured top line on cards; hairline gradient borders.
- **Why it reads as generated:** The default way generators mark 'importance'; it adds a colour without adding meaning.
- **Instead:** Mark selection with fill or text weight, status with a word. A line only when it shows a real order (a timeline connector).
- **Fine when:** A connector that asserts a true sequence (activity timeline).
- **Measured by:** `accent-stripe`

### Icons in tinted squares, emoji and sparkles

- **Looks like:** Icon in a tinted rounded square or ringed circle on every feature/KPI; emoji as icons; ✨ for anything AI; coloured check circles on every bullet.
- **Why it reads as generated:** Filler that makes every card look equally important and every product look the same.
- **Instead:** Icon inline with the label at text size, or no icon. Show the real object (a product fragment, data, a screenshot).
- **Measured by:** `icon-tiles`

### Floating arrow deltas

- **Looks like:** '↑ 12%' in bare green or red text floating beside a number.
- **Why it reads as generated:** Colour + arrow with no container reads as decoration and red-everywhere discourages.
- **Instead:** One compact badge next to the value with the comparison period. Amber for a drop unless it is a real error.
- **Fine when:** Dense financial tables where signed, coloured numbers are the convention (still tabular and aligned).
- **Measured by:** `bare-delta`

## Structure and layout

### Frame inside a frame

- **Looks like:** A bordered table, list or grid inside a bordered card; a card in a card; an inner box that is mostly empty.
- **Why it reads as generated:** Each border claims a boundary; two around the same content add weight and remove width without meaning.
- **Instead:** One frame per section, with its title on the page above it.
- **Measured by:** `nested-frames`

### Everything in cards

- **Looks like:** Most of the content area inside bordered cards packed tight, even low-value blocks.
- **Why it reads as generated:** When everything is a card nothing is grouped; borders replace hierarchy.
- **Instead:** Group with spacing and headings; card only independent objects.
- **Measured by:** `carded`

### Three-plus identical cards

- **Looks like:** Feature trio, KPI quartet or step cards: same size, same icon-title-text treatment, in one row.
- **Why it reads as generated:** Equal treatment says equal importance, which is rarely true; it is the most recognisable generated layout.
- **Instead:** Vary scale by importance: one large hero object, others smaller; or one container with rows.
- **Fine when:** True peers the user compares at a glance (e.g. a KPI row that is the job of the screen).
- **Measured by:** `card-row`

### Numbered-circle steppers and wrong controls

- **Looks like:** 1-2-3 circles joined by lines; segmented controls for views or lifecycle states; inputs stretched edge to edge of a dialog.
- **Why it reads as generated:** Template furniture that asserts an order or a mode the task may not have; segmented controls are often misread.
- **Instead:** 'Step 2 of 4' text, real tabs or a labelled list; inputs sized to their expected content.
- **Fine when:** A genuinely linear flow where people need to see how far along they are.
- **Measured by:** `stepper`

### Tinted pills for static metadata

- **Looks like:** Plan, 'Verified', category on every row in rainbow colours.
- **Why it reads as generated:** Colour should signal something that changes; on every row it becomes noise and competes with real status.
- **Instead:** Plain text for static metadata; colour only for state, and one hue per meaning.
- **Fine when:** A sparse card, where one colour badge adds welcome contrast.
- **Measured by:** `badges`

### Dead bands and squashed areas

- **Looks like:** Bento tiles with a big empty band, a small visual pinned to the bottom of a stretched tile, a squashed chart with empty space below.
- **Why it reads as generated:** Stretching to fill a grid instead of sizing to content.
- **Instead:** Size containers to content; let the grid follow the content, not the reverse.
- **Measured by:** `dead-band`

## Effects

### Glow, gradients and glass

- **Looks like:** Purple/blue gradients, gradient text on headlines, coloured glow under cards, neon borders, blurred colour blobs, aurora backgrounds, glass with no reason.
- **Why it reads as generated:** The first-generation AI look; it reads as a template within a second.
- **Instead:** Flat surfaces with a deliberate accent. If depth is needed, use one soft neutral shadow or a real photo/visual.
- **Fine when:** An expressive website where one considered gradient is part of an established brand.
- **Measured by:** `purple-gradient`, `gradient-text`, `glow`, `glass`

### Decorative backgrounds and loops

- **Looks like:** Faded dot/grid patterns with a radial mask, animated border beams, shimmer on buttons, marquee of logos.
- **Why it reads as generated:** Motion and texture used to fill emptiness rather than to show something.
- **Instead:** A made visual that shows the idea, or calm space.
- **Measured by:** `pattern-bg`

### Hard seams

- **Looks like:** A straight brightness step where sections meet; a shadow or gradient cut off by a clip edge; one light card pasted into a dark section.
- **Why it reads as generated:** Shows the page was assembled from blocks rather than composed.
- **Instead:** Blend visuals into their surroundings; keep one ground per region.
- **Measured by:** screenshot review

### Uniform treatment on everything

- **Looks like:** Same shadow + border on every element; the same timid 4–6px radius on everything, or pill buttons on square cards; one spacing value everywhere; everything centred at one max-width.
- **Why it reads as generated:** No rhythm, no decision: the default kit applied wholesale, or two kits stitched together.
- **Instead:** A small spacing scale used with intent (tight inside groups, loose between); one chosen shape style (very rounded, sharp, or a deliberate middle) applied to everything.
- **Measured by:** `uniform-shape`, `shape-system`, `spacing-scale`

## Templates

### The AI landing page

- **Looks like:** Pill badge → giant gradient headline → subtitle → two buttons → tilted screenshot → logo strip → 3 feature cards → testimonials → 3-tier pricing with 'Most popular' → FAQ → big CTA.
- **Why it reads as generated:** When every section is in this order, the page could belong to any product.
- **Instead:** Order sections by the visitor's questions for this product; show the product doing its job early.
- **Measured by:** `landing-template`

### The AI dashboard

- **Looks like:** 'Welcome back 👋', four KPI cards with icon tiles and arrow deltas, one area chart, 'Recent activity', 'Upgrade to Pro' card; or its tidy cousin: title + filters, KPI row, table left and chart right, every card with label top-left, number below, badge beside, button far right.
- **Why it reads as generated:** Decorative summaries take the first viewport instead of the user's main job.
- **Instead:** Lead with the job (the queue, the table, the thing that needs action); summaries small and in context; arrange the screen and each component the way a reference does, actions beside their object.
- **Measured by:** `dashboard-template`, `summary-above-work`, `entity-marks`, `explainers`

### Thin empty states

- **Looks like:** Big icon in a circle + 'No data yet' + button, much shorter than the populated state.
- **Why it reads as generated:** Generic, and the layout jumps when data arrives.
- **Instead:** Same footprint as the populated state, a faded preview of what will appear, the cause and one clear action.
- **Measured by:** screenshot review

### One card per setting

- **Looks like:** Every field in its own card; toasts with icon + title + description for trivial saves; spinners for instant actions.
- **Why it reads as generated:** Boxing each field multiplies borders and scroll; ceremony for small actions.
- **Instead:** Grouped sections with a heading and aligned rows; inline confirmation; optimistic updates.
- **Measured by:** `field-cards`

## Type and colour

### Type without roles

- **Looks like:** Grey two-tone headings as decoration, tight tracking on body text, random monospace labels, too many sizes or weights, grey-on-grey low contrast, text shrunk to fit.
- **Why it reads as generated:** Sizes and weights chosen per element instead of per role.
- **Instead:** 4–6 sizes with named roles, 2–3 weights, body 14–15px, nothing under 13px (the house floor; a token scale doesn't lower it), h2 ≥1.25× body, contrast ≥4.5:1.
- **Measured by:** `type-scale`, `min-text-size`, `contrast`, `gradient-text`, `type-details`

### Too many accents, red for non-errors

- **Looks like:** 3+ saturated hues for decoration, rainbow categories, red for drops and warnings.
- **Why it reads as generated:** Colour stops meaning anything; red everywhere discourages.
- **Instead:** 1 accent (2 on expressive websites) plus status colours. Amber for drops, red only for real errors.
- **Fine when:** Charts with categorical series (those are measured separately).
- **Measured by:** `accent-count`

### Second-generation 'tasteful AI' default

- **Looks like:** Serif display + nature photography + beige/soft neutrals + editorial index numbers + grain; the 'calm' sage, teal or terracotta palette on pale grey-green; or Inter + default icon set + default component colours with no decision behind them.
- **Why it reads as generated:** Swapping one house style for another is still a default. It converges across products.
- **Instead:** Let the brief, dials and chosen references drive the look, colour included (a hue the product could own, not the mood's stock palette); record why each font and colour fits this product.
- **Fine when:** The brief and references chose it, with a reason in the specs.
- **Measured by:** `tasteful-default`, `default-kit`

## Motion

### Motion everywhere

- **Looks like:** Fade-up and stagger on every element on scroll, hover-scale on every card, load animations in daily-use screens, choreography that delays the user's input.
- **Why it reads as generated:** Motion stops signalling anything; content hidden until scroll also breaks screenshots, readers and reduced motion.
- **Instead:** Animate only to orient, confirm or connect, 150–250ms, ease-out; the user's own actions respond at once.
- **Measured by:** `motion`
