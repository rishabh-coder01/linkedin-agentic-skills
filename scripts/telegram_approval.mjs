import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

function resolveDataDir() {
  if (process.env.LINKEDIN_DATA_DIR) {
    return path.resolve(process.env.LINKEDIN_DATA_DIR);
  }
  const antigravityDataDir = path.join(
    os.homedir(),
    ".gemini",
    "config",
    "plugin_data",
    "linkedin-skills"
  );
  if (fs.existsSync(antigravityDataDir)) {
    return antigravityDataDir;
  }
  return path.join(REPO_ROOT, "linkedin-memory");
}

function resolveAgentApiPath() {
  if (process.env.ANTIGRAVITY_AGENTAPI) {
    return path.resolve(process.env.ANTIGRAVITY_AGENTAPI);
  }
  const binName = process.platform === "win32" ? "agentapi.bat" : "agentapi";
  return path.join(os.homedir(), ".gemini", "antigravity", "bin", binName);
}

const DATA_DIR = resolveDataDir();
const ENV_PATH = path.join(DATA_DIR, ".env");
const REPO_ENV_PATH = path.join(REPO_ROOT, ".env");
const PENDING_PATH = path.join(DATA_DIR, "pending-draft.json");
const OFFSET_PATH = path.join(DATA_DIR, "telegram-offset.txt");
const RULES_PATH = path.join(REPO_ROOT, "rules", "AGENTS.md");
const VOICE_RULES_PATH = path.join(REPO_ROOT, "references", "voice-rules.md");
const AGENTAPI_CMD = resolveAgentApiPath();

function parseEnvFile(filePath, env) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!env[key]) env[key] = val;
  }
}

function loadEnv() {
  const env = { ...process.env };
  // Load from data dir first, then fall back to repo-root .env
  parseEnvFile(ENV_PATH, env);
  if (REPO_ENV_PATH !== ENV_PATH) {
    parseEnvFile(REPO_ENV_PATH, env);
  }
  return env;
}

function saveEnvKey(key, value) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const lines = fs.existsSync(ENV_PATH)
    ? fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/).filter((l) => l.trim() !== "")
    : [];
  const filtered = lines.filter((l) => !l.trim().startsWith(`${key}=`));
  filtered.push(`${key}=${value}`);
  fs.writeFileSync(ENV_PATH, filtered.join("\n") + "\n", "utf8");
}

async function tgCall(token, method, body, isForm = false) {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const res = await fetch(url, {
    method: "POST",
    headers: isForm ? undefined : { "Content-Type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Telegram ${method} failed: ${JSON.stringify(data)}`);
  }
  return data.result;
}

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

function getOffset() {
  return fs.existsSync(OFFSET_PATH)
    ? Number(fs.readFileSync(OFFSET_PATH, "utf8").trim()) || 0
    : 0;
}

function setOffset(nextOffset) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(OFFSET_PATH, String(nextOffset), "utf8");
}

function updatePending(fields) {
  if (!fs.existsSync(PENDING_PATH)) return null;
  const pending = JSON.parse(fs.readFileSync(PENDING_PATH, "utf8"));
  Object.assign(pending, fields, { updated_at: new Date().toISOString() });
  fs.writeFileSync(PENDING_PATH, JSON.stringify(pending, null, 2), "utf8");
  return pending;
}

function triggerAgentRevision() {
  if (!fs.existsSync(AGENTAPI_CMD)) return false;
  const prompt =
    `Process the pending Telegram action in ${PENDING_PATH}. Read that file, apply the requested image regeneration or user_feedback edit following ${RULES_PATH} and ${VOICE_RULES_PATH}, verify any new PNG with read_file, save the updated draft text to a file, and send the updated draft/visual back to Telegram using \`node ${__filename} send-draft\`.`;

  if (process.platform === "win32") {
    const child = spawn(
      "cmd.exe",
      ["/c", AGENTAPI_CMD, "new-conversation", "--", prompt],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
  } else {
    const child = spawn(
      AGENTAPI_CMD,
      ["new-conversation", "--", prompt],
      { detached: true, stdio: "ignore" }
    );
    child.unref();
  }
  return true;
}

async function publishTextViaPublora(env, content) {
  const apiKey = env.PUBLORA_API_KEY;
  const platformId = env.LINKEDIN_PLATFORM_ID;
  if (!apiKey || !platformId) return null;

  const res = await fetch("https://api.publora.com/api/v1/create-post", {
    method: "POST",
    headers: {
      "x-publora-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content,
      platforms: [platformId],
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Publora HTTP ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function processUpdates(env, updates, { autoAct = false } = {}) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  let nextOffset = getOffset();
  let lastDecision = null;

  for (const u of updates) {
    nextOffset = Math.max(nextOffset, u.update_id + 1);
    let decision = null;

    if (u.callback_query && String(u.callback_query.from?.id) === String(chatId)) {
      const action = u.callback_query.data;
      try {
        await tgCall(token, "answerCallbackQuery", {
          callback_query_id: u.callback_query.id,
          text: `Recorded: ${action}`,
        });
      } catch {
        // Ignore expired callback query IDs.
      }
      decision = { status: action, source: "button", raw: action };
    } else if (u.message && String(u.message.chat?.id) === String(chatId) && u.message.text) {
      const text = u.message.text.trim();
      if (text === "/start" || text.toLowerCase() === "hi") continue;
      const lower = text.toLowerCase();
      if (lower.includes("no image") && lower.includes("approve")) {
        decision = { status: "approve_text_only", source: "text", raw: text };
      } else if (lower.includes("post approve") && lower.includes("image approve")) {
        decision = { status: "approve_both", source: "text", raw: text };
      } else if (lower.includes("regen")) {
        decision = { status: "regen_image", source: "text", raw: text };
      } else {
        decision = { status: "feedback", source: "text", raw: text };
      }
    }

    if (!decision) continue;
    lastDecision = decision;

    const pending = updatePending({
      status: decision.status,
      decision_at: new Date().toISOString(),
      user_feedback: decision.source === "text" ? decision.raw : undefined,
    });

    if (decision.status === "approve_text_only") {
      if (autoAct && env.PUBLORA_API_KEY && env.LINKEDIN_PLATFORM_ID && pending?.post_text) {
        try {
          const pub = await publishTextViaPublora(env, pending.post_text);
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: `Published text-only post via Publora! (${pub.postGroupId || "ok"})`,
          });
        } catch (err) {
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: `Approved (Text Only), but Publora publish failed: ${err.message}`,
          });
        }
      } else {
        await tgCall(token, "sendMessage", {
          chat_id: chatId,
          text: `Approved (Text Only, no image). Ready to publish from your agent—or copy-paste from above to LinkedIn.`,
        });
      }
    } else if (decision.status === "approve_both") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `Approved (Post + Image)! Marked ready to publish with the image attached.`,
      });
    } else if (decision.status === "regen_image" || decision.status === "feedback") {
      const started = autoAct ? triggerAgentRevision() : false;
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: started
          ? `Got it (${decision.status})—updating your draft/visual in the background and I'll send the new version here shortly.`
          : `Got it (${decision.status})—saved in ${PENDING_PATH} for your agent to process.`,
      });
    } else if (decision.status === "reject") {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `Held! Reply here anytime with edits you want and I'll save them for revision.`,
      });
    }
  }

  setOffset(nextOffset);
  return lastDecision;
}

async function cmdInit(env) {
  const token = getArg("--token") || env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Missing TELEGRAM_BOT_TOKEN (pass --token or set in .env)");

  const me = await tgCall(token, "getMe", {});
  const updates = await tgCall(token, "getUpdates", { limit: 20 });
  const msgs = updates.filter((u) => u.message?.chat?.id);
  if (msgs.length === 0) {
    console.log(JSON.stringify({ status: "waiting_for_start", bot_username: me.username }));
    return;
  }
  const latest = msgs[msgs.length - 1];
  const chatId = String(latest.message.chat.id);
  const lastUpdateId = updates[updates.length - 1].update_id;

  saveEnvKey("TELEGRAM_BOT_TOKEN", token);
  saveEnvKey("TELEGRAM_CHAT_ID", chatId);
  setOffset(lastUpdateId + 1);

  await tgCall(token, "sendMessage", {
    chat_id: chatId,
    text: `Connected! I will send your LinkedIn drafts and visuals here for Post Approve + Image Approve.`,
  });

  console.log(JSON.stringify({ status: "connected", bot_username: me.username, chat_id: chatId, env_path: ENV_PATH }));
}

async function cmdSendDraft(env) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("Telegram not initialized. Run init first.");

  const postFile = getArg("--post-file");
  const imagePath = getArg("--image");
  const title = getArg("--title") || "Scheduled LinkedIn Draft";
  if (!postFile || !fs.existsSync(postFile)) throw new Error("Missing valid --post-file");

  const postText = fs.readFileSync(postFile, "utf8").trim();

  if (imagePath && fs.existsSync(imagePath)) {
    const form = new FormData();
    const bytes = fs.readFileSync(imagePath);
    const ext = path.extname(imagePath).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
    form.append("chat_id", chatId);
    form.append("caption", `Visual preview for: ${title}`);
    form.append("photo", new Blob([bytes], { type: ext }), path.basename(imagePath));
    await tgCall(token, "sendPhoto", form, true);
  }

  const keyboard = imagePath && fs.existsSync(imagePath)
    ? {
        inline_keyboard: [
          [
            { text: "Post + Image Approve", callback_data: "approve_both" },
            { text: "Post Only (No Image)", callback_data: "approve_text_only" },
          ],
          [
            { text: "Regenerate Image", callback_data: "regen_image" },
            { text: "Hold / Edit", callback_data: "reject" },
          ],
        ],
      }
    : {
        inline_keyboard: [
          [
            { text: "Post Approve", callback_data: "approve_text_only" },
            { text: "Hold / Edit", callback_data: "reject" },
          ],
        ],
      };

  const header = `[${title}]\n\n`;
  const footer = `\n\n---\nTwo-Part Approval:\n1) Post + Image Approve\n2) Post Only (No Image)\nOr reply with edits.`;
  const fullMsg = `${header}${postText}${footer}`.slice(0, 4096);

  const sent = await tgCall(token, "sendMessage", {
    chat_id: chatId,
    text: fullMsg,
    reply_markup: keyboard,
  });

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(
    PENDING_PATH,
    JSON.stringify(
      {
        title,
        post_text: postText,
        image_path: imagePath || null,
        message_id: sent.message_id,
        created_at: new Date().toISOString(),
        status: "pending",
      },
      null,
      2
    ),
    "utf8"
  );

  console.log(JSON.stringify({ status: "sent", message_id: sent.message_id, pending_path: PENDING_PATH }));
}

async function cmdCheckApproval(env) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("Telegram not initialized.");

  const updates = await tgCall(token, "getUpdates", {
    offset: getOffset(),
    limit: 50,
    allowed_updates: ["message", "callback_query"],
  });
  if (updates.length === 0) {
    console.log(JSON.stringify({ status: "pending" }));
    return;
  }
  const decision = await processUpdates(env, updates, { autoAct: false });
  console.log(JSON.stringify(decision || { status: "pending" }));
}

async function cmdWatch(env) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("Telegram not initialized.");
  console.log(`Watching Telegram for button taps and replies (data dir: ${DATA_DIR})...`);

  while (true) {
    try {
      const freshEnv = loadEnv();
      const updates = await tgCall(freshEnv.TELEGRAM_BOT_TOKEN, "getUpdates", {
        offset: getOffset(),
        limit: 50,
        timeout: 25,
        allowed_updates: ["message", "callback_query"],
      });
      if (updates.length > 0) {
        await processUpdates(freshEnv, updates, { autoAct: true });
      }
    } catch (err) {
      console.error("Watch loop error:", err.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

const cmd = process.argv[2];
const env = loadEnv();

try {
  if (cmd === "init") await cmdInit(env);
  else if (cmd === "send-draft") await cmdSendDraft(env);
  else if (cmd === "check-approval") await cmdCheckApproval(env);
  else if (cmd === "watch") await cmdWatch(env);
  else throw new Error("Usage: node telegram_approval.mjs <init|send-draft|check-approval|watch>");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
