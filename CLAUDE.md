# LinkedIn Agentic Skills — Claude Code & Cross-Runtime Instructions

When working on any LinkedIn drafting, planning, repurposing, engagement, or reach analysis task in this repository:

1. **Load the matching skill first** from `skills/<skill-name>/SKILL.md` and follow its referenced files under `references/`.
2. **Apply visual, approval, and anti-duplication rules** from `rules/AGENTS.md`:
   - Generate code-rendered HTML/CSS/SVG visuals (`scripts/render_png.ps1` on Windows or `scripts/render_png.sh` on macOS/Linux) for technical diagrams, code cards, whiteboard sketches, and carousels (Styles 1–4).
   - Follow the **Two-Part Approval Gate** (Post Approve + Image Approve) before any publish action, or route drafts through `scripts/telegram_approval.mjs send-draft`.
   - Read and update `post-log.md` in the user's memory/data folder (`./linkedin-memory/post-log.md` or `~/.gemini/config/plugin_data/linkedin-skills/post-log.md`) so topics and hooks never repeat.
   - Read the user's personal `voice-profile.md` and `story-bank.md` from their memory folder (`./linkedin-memory/` or `LINKEDIN_MEMORY_DIR`) without ever committing filled personal files or `.env` secrets to Git.
