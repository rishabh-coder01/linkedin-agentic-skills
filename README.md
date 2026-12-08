<p align="center">
  <img src="assets/linkedin-skills-hero.png" alt="13 LinkedIn agentic skills for Antigravity, Claude Code, and Codex — MIT licensed" width="900" />
</p>

# LinkedIn Agentic Skills (Antigravity + Claude Code + Codex)

<p align="center">
  <img src="https://img.shields.io/badge/Antigravity-Compatible-1E40AF" alt="Antigravity Compatible">
  <img src="https://img.shields.io/badge/Claude_Code-Compatible-D97757?logo=anthropic&logoColor=white" alt="Claude Code Compatible">
  <img src="https://img.shields.io/badge/Codex-Compatible-111827" alt="Codex Compatible">
  <img src="https://img.shields.io/badge/Skills-13-0F766E" alt="13 Skills">
  <img src="https://img.shields.io/badge/License-MIT-22C55E.svg" alt="MIT License">
</p>

**Cross-runtime LinkedIn content & analytics automation pipeline** built for **Antigravity**, **Claude Code**, **Claude Desktop**, and **Codex**.

Key capabilities:
1. **Cross-Runtime Portability** — works natively as an Antigravity plugin (`plugin.json` + `rules/AGENTS.md`) **and** as a Claude Code / Codex plugin (`.claude-plugin/plugin.json` + `CLAUDE.md` + one-command setup scripts).
2. **13th Skill: `linkedin-reach-analytics`** — diagnoses breakout vs. underperforming posts using your own median impressions, 360Brew-weighted signal quality (`Saves 5x`, `Substantive Comments 3x`, `Reposts 2x`, `Likes 1x`), hook formulas (`F1–F20`), and format benchmarks from CSV/XLSX exports, pasted metrics, or live browser inspection.
3. **Deterministic `@2x` Code-Rendered Visuals** — `scripts/render_png.ps1` (Windows) and `scripts/render_png.sh` (macOS/Linux) render clean HTML/CSS/SVG technical diagrams, Excalidraw-style sketches, dark-slate IDE code cards, and carousel slides via headless Chrome/Edge/Chromium with zero AI text garbling.
4. **Telegram Human-in-the-Loop Approval Gate** — `scripts/telegram_approval.mjs` sends drafts + rendered images to your Telegram with inline buttons (`Post + Image Approve`, `Post Only`, `Regenerate Image`, `Hold / Edit`), tracks state in `pending-draft.json`, publishes **Post + Image** or **Text-Only** live via the **Official LinkedIn REST API** (or Publora fallback), auto-updates `post-log.md`, supports `notify` alerts, and triggers background revisions via Antigravity `agentapi`.
5. **Post History & Anti-Duplication Log** — tracks published posts, hooks, and 7-day calendars in `post-log.md` (stored outside the repo in user memory/plugin data) so agents never repeat topics or angles.

---

## Architecture Overview

```mermaid
flowchart LR
    A["Post Log & Voice Memory<br/>(post-log.md, voice-profile.md, story-bank.md)"] --> B["13 Agent Skills<br/>(Antigravity / Claude Code / Codex)"]
    B --> C["Draft + Judge Rubric<br/>(linkedin-humanizer --mode judge)"]
    B --> D["Visual Pipeline<br/>(HTML/CSS/SVG -> render_png @2x PNG)"]
    C --> E["Two-Part Approval Gate<br/>(Chat or Telegram Bot)"]
    D --> E
    E -->|"Post + Image / Post Only"| F["Publish via LinkedIn REST API / Publora"]
    E -->|"Regenerate / Feedback"| G["Revision Loop<br/>(pending-draft.json + agentapi)"]
    G --> B
    F --> H["Reach Audit Loop<br/>(linkedin-reach-analytics -> Next Week Plan)"]
    H --> A
```

---

## Quickstart (Works on Antigravity, Claude Code & Codex)

### 1. Clone the repository

```bash
git clone https://github.com/rishlab/linkedin-agentic-skills.git
cd linkedin-agentic-skills
```

### 2. Run the cross-platform setup script

**Windows (PowerShell — no admin needed):**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
```
*(Pass `-Antigravity`, `-Claude`, or `-All` — defaults to `-All`.)*

**macOS / Linux:**
```bash
chmod +x ./scripts/setup.sh
./scripts/setup.sh
```
*(Pass `--antigravity`, `--claude`, or `--all` — defaults to `--all`.)*

What setup does automatically:
- Creates `./linkedin-memory/post-log.md` and `.env` (from templates, gitignored).
- Links `.claude/skills/*` to `skills/*` so **Claude Code** discovers all 13 skills automatically when you open this folder.
- Links `~/.gemini/config/plugins/linkedin-skills` to this repo (if not already present) and initializes `~/.gemini/config/plugin_data/linkedin-skills/post-log.md` for **Antigravity**.

### 3. Optional Python dependencies (for Publora / Apify / Pixfaro CLI helpers)

```bash
pip install -r requirements.txt
```

> Everything works in **draft-only + local PNG rendering mode** with zero API keys. Only add keys to `.env` for the optional integrations you want.

---

## Setup Guides by Runtime

### Antigravity
1. Run `scripts/setup.ps1 -Antigravity` (or `scripts/setup.sh --antigravity`), **or** copy this folder to `~/.gemini/config/plugins/linkedin-skills`.
2. Antigravity automatically loads `plugin.json`, `rules/AGENTS.md`, and all 13 skills under `skills/`.
3. Keep personal files (`post-log.md`, `.env`, `pending-draft.json`, `voice-profile.md`) inside `~/.gemini/config/plugin_data/linkedin-skills/` so they stay outside the repo.

### Claude Code (CLI / VS Code / JetBrains)
- **Local clone:** Run `scripts/setup.ps1 -Claude` (Windows) or `scripts/setup.sh --claude` (macOS/Linux), then open this directory in Claude Code. `CLAUDE.md` and `.claude/skills/*` activate all 13 skills and the visual/approval rules automatically.
- **Plugin marketplace:**
  ```
  /plugin marketplace add rishlab/linkedin-agentic-skills
  /plugin install linkedin-skills@linkedin-skills
  ```

### Claude Desktop / claude.ai (Web)
1. Open **Customize → Plugins → Add → Add marketplace → Add from a repository**.
2. Paste `rishlab/linkedin-agentic-skills` and sync.
3. Install from **Discover** and verify it is enabled under **Yours**.

### Codex CLI & Other Agents (`skills` CLI)
```bash
npx skills add rishlab/linkedin-agentic-skills
```
Or sync the Codex package via `python3 scripts/sync_codex_marketplace.py`.

---

## What Was Added & How to Use It

### 1. `linkedin-reach-analytics` (13th Skill)
Ask your agent:
> `"Analyze my LinkedIn content reach from this CSV export"`
> `"Why did my last post flop compared to my previous 10 posts?"`

- Computes **your own baseline** first (median impressions, engagement rate, comment rate, and `Reach Multiple = post_impressions / median_impressions`).
- Flags **Breakouts (`>= 2.0x` median)** and **Underperformers (`<= 0.5x` median)**.
- Weights signal quality (`Saves 5x`, `Substantive Comments 3x`, `Reposts 2x`, `Likes 1x`) and audits hook formulas (`F1–F20`), the 210-char fold, format multipliers, and link penalties.
- Outputs concrete next-week angles to feed into `linkedin-post-writer` and `linkedin-content-planner`.

### 2. Local `@2x` Code-Rendered Visual Pipeline (`render_png.ps1` / `render_png.sh`)
Instead of relying on AI image models that garble SQL, code, and architecture labels, `rules/AGENTS.md` routes technical graphics (Styles 1–4) through headless Chrome/Edge/Chromium at `--force-device-scale-factor=2`:

| Style | Best for | Renderer |
|---|---|---|
| **1. Stripe / Linear Editorial Diagram** | ETL pipelines, system workflows, Before-vs-After | `render_png` (HTML/CSS/SVG) |
| **2. Excalidraw / Whiteboard Sketch** | Debugging war stories, mental models | `render_png` (HTML/SVG) |
| **3. Dark-Slate IDE / Code Card** | SQL, PySpark, DAX snippets, query diffs | `render_png` (HTML/CSS) |
| **4. Multi-Slide Carousel Cards** | Checklists, interview vs. production guides | `render_png` (HTML/CSS) |
| **5. Minimalist Conceptual Artwork** | Career milestones, contrarian reflections | Image generator / Pixfaro |

Manual CLI test:
```powershell
# Windows
powershell -ExecutionPolicy Bypass -File .\scripts\render_png.ps1 -HtmlPath .\diagram.html -OutPngPath .\diagram.png -Width 1080 -Height 1350
```
```bash
# macOS / Linux
bash ./scripts/render_png.sh ./diagram.html ./diagram.png 1080 1350
```
*(Requires Google Chrome, Microsoft Edge, or Chromium installed locally, or set `LINKEDIN_RENDER_BROWSER`.)*

### 3. Telegram Human-in-the-Loop Approval Bot (`scripts/telegram_approval.mjs`)
Approve, reject, regenerate visuals, or reply with edits straight from your phone before anything goes live (requires Node.js 18+):

1. Create a bot via `@BotFather` on Telegram and send `/start` to your bot.
2. Initialize and auto-detect your `TELEGRAM_CHAT_ID`:
   ```bash
   node scripts/telegram_approval.mjs init --token <YOUR_BOT_TOKEN>
   ```
3. Send a draft + optional PNG visual for Two-Part Approval:
   ```bash
   node scripts/telegram_approval.mjs send-draft --title "Tue Post" --post-file ./draft.txt --image ./diagram.png
   ```
4. Check approval once, send a status notification, or run the background watcher:
   ```bash
   node scripts/telegram_approval.mjs check-approval
   node scripts/telegram_approval.mjs notify --message "Weekly reach audit ready"
   node scripts/telegram_approval.mjs watch
   ```
- In `watch` mode:
  - **Post + Image Approve** or **Post Only (No Image)** publishes live via the **Official LinkedIn REST API** (`/rest/images` + `/rest/posts`) when `LINKEDIN_ACCESS_TOKEN` is set, auto-resolves `LINKEDIN_PERSON_URN`, prevents duplicate publishes, and logs the live URL + `**Done**` status to `post-log.md`. (Falls back to Publora text-only if only `PUBLORA_API_KEY` + `LINKEDIN_PLATFORM_ID` are configured.)
  - **Pre-checks token expiry:** `send-draft` warns you right in the Telegram preview if your 60-day `LINKEDIN_ACCESS_TOKEN` returns `HTTP 401`, and `watch` reloads `.env` dynamically so token updates take effect with zero restart.
  - **Regenerate Image** or any **text reply** updates `pending-draft.json` and triggers Antigravity background revision if `agentapi` is available (or holds the feedback in `pending-draft.json` for your agent).
- Override storage path anytime with `LINKEDIN_DATA_DIR=/path/to/dir` (defaults to `~/.gemini/config/plugin_data/linkedin-skills` if it exists, otherwise `./linkedin-memory`).

---

## All 13 Skills

| Skill | What it does |
|---|---|
| **Post Writer** | Drafts posts using 20 2026 hook formulas (`F1–F20`) + founder angles, offers 2–3 hooks on different ideas, marks `[MY TAKE]`, supports `--mode transcript` and `--mode pair` |
| **Reach Analytics** *(New)* | Audits CSV/XLSX exports, pasted post stats, or live creator analytics using median reach multiples, 360Brew signal weights, and hook/format diagnostics |
| **Comment Drafter** | Drafts a tailored comment on any LinkedIn post from its URL |
| **Reply Handler** | Drafts replies to individual comments or sweeps a full thread (handling LinkedIn's 2-level thread flattening) |
| **Humanizer & Post Audit** | Strips AI tells (vocabulary density, reveal bridges, stacked triads), builds your personal rubric (`--mode rubric-setup`), judges drafts (`--mode judge`), and learns from your edits (`--mode learn`) |
| **Hook Extractor** | Reverse-engineers the hook formula from any viral post into a reusable blank template |
| **Content Planner** | Builds a 7-day LinkedIn content plan with pillars, formats, hooks, posting times, and comment targets |
| **Thread Monitor** | Tracks your recent comments for author replies in the 6–24h momentum window |
| **Engager Analytics** | Pulls likers and commenters on any post and segments them by ICP fit (peer / aspirational / prospect) |
| **Profile Optimizer** | Rewrites Headline, About, Featured, and Experience for 2026 conversion patterns |
| **Employee Advocacy** | Builds a 14-day team advocacy playbook with governance and ROI tracking |
| **Repurposer** | Converts tweets, threads, YouTube videos, blogs, or newsletters into native LinkedIn posts |
| **Interviewer** | Interviews you to build a lasting Story Bank (`roles`, `numbers`, `scars`, `positions`) used across all drafting skills |

---

## Optional Integrations (LinkedIn API, Apify, Publora, Pixfaro)

### Direct publishing via Official LinkedIn REST API (`LINKEDIN_ACCESS_TOKEN`)
*(Optional — skip this if you prefer to copy-paste drafts manually or use Publora below.)*

1. **Create a LinkedIn Developer App:**
   - Open the [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps) and sign in with your LinkedIn account.
   - Click **Create app**.
   - Enter an **App name** (e.g. `My LinkedIn Assistant`), select a **LinkedIn Page** you manage *(if you don't have one yet, click **Create a new LinkedIn Page** to make a simple personal/creator page first)*, upload any small square logo, accept the terms, and click **Create app**.
2. **Enable the two required free API products:**
   - Inside your new app, open the **Products** tab.
   - Click **Request access** on **Share on LinkedIn** (grants `w_member_social` to publish posts & images).
   - Click **Request access** on **Sign In with LinkedIn using OpenID Connect** (grants `openid` and `profile` so the script can look up your profile ID).
   - Both are typically approved within seconds.
3. **Check Auth settings:**
   - Open the **Auth** tab and confirm `openid`, `profile`, and `w_member_social` are listed under **OAuth 2.0 scopes**.
   - Under **OAuth 2.0 settings → Authorized redirect URLs**, add `https://localhost` if no redirect URL is set yet.
4. **Generate your access token:**
   - Open the [LinkedIn OAuth Token Generator](https://www.linkedin.com/developers/tools/oauth/token-generator).
   - Select your app, check **`openid`**, **`profile`**, and **`w_member_social`**, and click **Request access token** (approve the prompt if asked).
5. **Save the token in `.env`:**
   - Copy the token and add it to your `.env` file:
     ```env
     LINKEDIN_ACCESS_TOKEN=paste_your_token_here
     ```
   - Leave `LINKEDIN_PERSON_URN` unset—`telegram_approval.mjs` automatically looks it up via `/v2/userinfo` and saves it to `.env` on your first publish.
6. **60-day token refresh:**
   - LinkedIn access tokens expire after **60 days**. When yours expires, `send-draft` alerts you right inside Telegram—just generate a new token in Step 4 and paste it into `.env` (no restart needed in `watch` mode).

### Read LinkedIn data with Apify (`APIFY_TOKEN`)
Four skills (`Comment Drafter`, `Reply Handler`, `Hook Extractor`, `Engager Analytics` / `Thread Monitor`) can fetch posts, comments, and engagers automatically with `APIFY_TOKEN` in `.env` (or via the Apify MCP connector). Without it, they fall back cleanly to asking you to paste the post/comment text.

### Auto-publish with Publora (`PUBLORA_API_KEY` + `LINKEDIN_PLATFORM_ID`)
1. Create a free account at [app.publora.com](https://app.publora.com/signup) and connect your LinkedIn channel.
2. Copy your `LINKEDIN_PLATFORM_ID` (`linkedin-...`) and API key (`sk_...`) into `.env`.
3. Every skill still enforces the **Two-Part Approval Gate** before publishing.

### AI illustrations with Pixfaro (`PIXFARO_TOKEN`)
For Style 5 editorial illustrations or server-side quote-cards when you don't want local HTML/PNG rendering, add `PIXFARO_TOKEN=pf_live_...` to `.env`.

---

## Voice Rules & Personal Memory

- Never commit personal profiles, API keys, or post logs to Git.
- Keep your filled `voice-profile.md`, `story-bank.md`, `rubric.md`, `post-log.md`, and `gold/` posts in `./linkedin-memory/` (for standalone/Claude Code) or `~/.gemini/config/plugin_data/linkedin-skills/` (for Antigravity).
- Verify repo hygiene before pushing changes:
  ```bash
  python3 scripts/check_no_secrets.py
  python3 scripts/check_frontmatter.py
  python3 scripts/check_markdown_references.py
  python3 scripts/selftest.py
  ```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `render_png` fails with "Chrome/Edge not found" | Install Chrome, Edge, or Chromium, or set `LINKEDIN_RENDER_BROWSER` to the browser executable path. |
| `telegram_approval.mjs init` returns `waiting_for_start` | Open your bot in Telegram, press **Start** (or send `/start`), then re-run `init`. |
| Skills don't activate in Claude Code on Windows | Run `powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1 -Claude` to create `.claude\skills\*` directory junctions without admin privileges. |
| Skills don't load in Antigravity | Run `scripts/setup.ps1 -Antigravity` (or `setup.sh --antigravity`), or copy the folder to `~/.gemini/config/plugins/linkedin-skills`. |
| `"Publora API key not provided"` | Ensure `.env` exists in the repo root (or `LINKEDIN_DATA_DIR`) with `PUBLORA_API_KEY` and `LINKEDIN_PLATFORM_ID`. |
| `"400 reactionType"` error | Publora uses `PRAISE` (not `CELEBRATE`) and `INTEREST` (not `INSIGHTFUL`). The bundled clients map these automatically. |

---

## License

MIT License — see [`LICENSE`](LICENSE).
