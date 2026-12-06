# LinkedIn Skills — Visuals, Style Selection & Approval Rules

## 1. Automatic Image Generation (Code-Rendered Graphics First)
- Whenever drafting a LinkedIn post (via `linkedin-post-writer`, `linkedin-repurposer`, or executing a `linkedin-content-planner` day), **automatically generate a tailored visual** and save it in your working output or conversation artifact directory — do not wait for the user to ask each time.
- Exception: For pure personal stories or short contrarian takes where text-only clearly performs better, skip the image only if appropriate and state why (or generate a minimal conceptual illustration if visual scroll-stopping power helps).
- **Default renderer for technical graphics (zero distortion + real fonts):** For Styles 1–4 (diagrams, Before-vs-After cards, Excalidraw-style SVG sketches, dark-slate IDE code cards, and multi-slide carousel cards), author clean self-contained HTML/CSS/SVG using real typography (`Instrument Serif` / `Plus Jakarta Sans` / `Space Grotesk` / `JetBrains Mono`, with system fallbacks like `Segoe UI` / `Consolas` / `SF Pro`) and render to crisp `@2x` PNG using the bundle's headless browser script:
  - **Windows (PowerShell):**
    `powershell -ExecutionPolicy Bypass -File "<bundle-root>/scripts/render_png.ps1" -HtmlPath "<html_path>" -OutPngPath "<png_path>" -Width 1080 -Height 1350`
  - **macOS / Linux:**
    `bash "<bundle-root>/scripts/render_png.sh" "<html_path>" "<png_path>" 1080 1350`
- Only use an AI image generator (or `lib.illustrate` / Pixfaro) for Style 5 (conceptual/editorial artwork illustrations that cannot be drawn cleanly in HTML/CSS/SVG).
- Always visually inspect every generated image before presenting it to verify typography crispness, layout balance, padding, and zero text clipping.

## 2. Select the Best Visual Style for Each Post
Choose the style that best fits the post's goal and subject rather than using one generic template:

1. **Stripe / Linear Editorial Technical Diagram** *(Best for: ETL architectures, Before-vs-After comparisons, system workflows)*
   - Warm alabaster/ivory canvas (`#F8F7F4`), crisp `1px` structured cards, subtle elevation, bold modern editorial headline + clean technical `JetBrains Mono`-style badge pills (`STAGING`, `ODS`, `MERGE`, `DAX`), rich slate/teal/coral contrast.
2. **Hand-Drawn Excalidraw / Whiteboard Sketch** *(Best for: debugging war stories, mental models, "how it actually works" explainers)*
   - Warm off-white notebook paper, authentic ink marker strokes, bold hand-lettered display titles, organic highlighter sweeps (amber/sky/emerald) — feels human and practitioner-made.
3. **Dark-Slate IDE / Code & Metric Card** *(Best for: SQL tips, PySpark optimizations, DAX snippets, query-log breakdowns)*
   - Polished dark terminal/IDE card (`#0B1120`) with crisp syntax-highlighted monospace code, callout arrows highlighting the exact fix, and clean performance badges.
4. **Multi-Slide Carousel Cards (2–4 images or 6–9 slides)** *(Best for: checklists, interview vs. production cheat sheets, step-by-step migration guides)*
   - Cohesive editorial slide system with `<12` words per slide, oversized display numbers, strong typographic hierarchy, and clean margins.
5. **Minimalist Conceptual Editorial Artwork** *(Best for: career reflections, awards, personal milestones, contrarian takes)*
   - High-craft 2D/isometric editorial illustration (magazine cover / Stripe Press aesthetic) with minimal or zero text overlay, letting the visual metaphor stop the scroll.

## 3. Professional Typography Requirements (Mandatory When Image Has Text)
- Never settle for plain/default-looking text. Use **deliberate typographic hierarchy**:
  - **Headline:** High-contrast, tight-tracked modern display grotesque (e.g., Space Grotesk / Plus Jakarta Sans / Inter Display style) or crisp editorial serif-sans pairing.
  - **Technical Labels & Code Terms:** Clean `JetBrains Mono` / monospace badge pills and code labels.
  - **Body / Subtitles:** Balanced medium-weight sans-serif with generous line height, aligned margins, and high contrast.

## 4. Author Profile Context (Read From User Memory)
- Read the user's own `voice-profile.md` and `story-bank.md` from their memory folder (`./linkedin-memory/`, `LINKEDIN_MEMORY_DIR`, or `~/.gemini/config/plugin_data/linkedin-skills/`) before drafting.
- If no filled profile exists yet (`filled: no` or absent), fall back to `references/voice-rules.md` and ask the user for missing specifics rather than inventing background details.
- Never invent unverified company/project numbers; keep real experience accurate and use `[placeholder]` only when asking the user for a specific figure.

## 5. Two-Part Approval Gate (Mandatory Before Publishing)
- Whenever presenting a drafted LinkedIn post and its generated visual, **always ask for two explicit approvals** (either inline in chat or via `scripts/telegram_approval.mjs`):
  1. **Post Approve** — confirm (or edit) the post copy.
  2. **Image Approve** — confirm (or regenerate/skip) the generated image.
- **Publishing behavior:**
  - Never publish unless **Post** is explicitly approved.
  - If **Post is approved** and **Image is approved** → publish with the image attached.
  - If **Post is approved** and **Image is NOT approved** (and no replacement is requested) → publish **text-only with no image**.

## 6. Post History Log & Anti-Duplication
- Always check `post-log.md` in the user's data/memory folder (`./linkedin-memory/post-log.md` or `~/.gemini/config/plugin_data/linkedin-skills/post-log.md`, initialized from `memory.example/post-log.md`) before proposing new topics, building a content plan, or drafting a post so you **never duplicate** a previously posted topic, hook, or angle.
- After any post is approved or published, update `post-log.md` in that user memory/data folder (never commit personal logs to git) with the date, status, URL (if published), pillar, format, visual style, hook, and topic summary, and mark any completed calendar item as `Done`.
