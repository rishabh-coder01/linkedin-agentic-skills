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
const POST_LOG_PATH = path.join(DATA_DIR, "post-log.md");
const RULES_PATH = path.join(REPO_ROOT, "rules", "AGENTS.md");
const VOICE_RULES_PATH = path.join(REPO_ROOT, "references", "voice-rules.md");
const AGENTAPI_CMD = resolveAgentApiPath();

function parseEnvFile(filePath, env, { overwrite = false } = {}) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (overwrite || !env[key]) {
      env[key] = val;
    }
  }
}

function loadEnv() {
  const env = { ...process.env };
  // Load repo-root .env as defaults, then let DATA_DIR/.env overwrite so token refreshes apply live
  if (REPO_ENV_PATH !== ENV_PATH) {
    parseEnvFile(REPO_ENV_PATH, env, { overwrite: false });
  }
  parseEnvFile(ENV_PATH, env, { overwrite: true });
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

function appendToPostLog({ title, url, text, imagePath, methodLabel = "Official API" }) {
  if (!fs.existsSync(POST_LOG_PATH)) return;
  let md = fs.readFileSync(POST_LOG_PATH, "utf8");
  const today = new Date().toISOString().slice(0, 10);
  const firstLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" ");
  const formatDesc = imagePath
    ? `Text + Visual (${path.basename(imagePath)})`
    : "Text-only (no image)";
  const entry = [
    `### ${today} — ${title}`,
    `- **Status:** Published (Public / ${methodLabel})`,
    `- **URL:** ${url}`,
    `- **Format:** ${formatDesc}`,
    `- **Hook:** \`${firstLines}\``,
    "",
  ].join("\n");

  const markers = [
    "## Published Posts (New — Tracked Live)",
    "## Published Posts",
  ];
  const matchedMarker = markers.find((m) => md.includes(m));
  if (matchedMarker) {
    md = md.replace(matchedMarker, `${matchedMarker}\n\n${entry}`);
  } else {
    md = `${entry}\n${md}`;
  }

  // Mark matching calendar row Done if date matches today (YYYY-MM-DD)
  const rowRegex = new RegExp(`(\\|[^\\n]*${today}[^\\n]*\\|\\s*)Planned(\\s*\\|)`, "i");
  md = md.replace(rowRegex, "$1**Done**$2");

  fs.writeFileSync(POST_LOG_PATH, md, "utf8");
}

function candidateLinkedInVersions() {
  const now = new Date();
  const versions = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    versions.push(`${y}${m}`);
  }
  return versions;
}

async function resolvePersonUrn(env, token) {
  if (env.LINKEDIN_PERSON_URN) return env.LINKEDIN_PERSON_URN;
  const res = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`LinkedIn userinfo HTTP ${res.status}: ${await res.text()}`);
  }
  const info = await res.json();
  if (!info.sub) throw new Error("LinkedIn userinfo missing sub");
  const urn = `urn:li:person:${info.sub}`;
  saveEnvKey("LINKEDIN_PERSON_URN", urn);
  return urn;
}

async function linkedinRest(token, pathUrl, body) {
  let lastErr = null;
  for (const ver of candidateLinkedInVersions()) {
    const res = await fetch(`https://api.linkedin.com${pathUrl}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Linkedin-Version": ver,
        "X-Restli-Protocol-Version": "2.0.0",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.ok) {
      return {
        status: res.status,
        data: text ? JSON.parse(text) : {},
        restliId: res.headers.get("x-restli-id"),
        version: ver,
      };
    }
    lastErr = `HTTP ${res.status} (${ver}): ${text.slice(0, 300)}`;
    if (!text.includes("NONEXISTENT_VERSION")) {
      throw new Error(lastErr);
    }
  }
  throw new Error(lastErr || "LinkedIn REST call failed");
}

async function waitForImageAvailable(token, ver, mediaUrn) {
  for (let i = 0; i < 15; i++) {
    const res = await fetch(
      `https://api.linkedin.com/rest/images/${encodeURIComponent(mediaUrn)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Linkedin-Version": ver,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.status === "AVAILABLE") return;
      if (data.status === "PROCESSING_FAILED") {
        throw new Error("LinkedIn image processing failed");
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function publishToLinkedIn(env, { text, imagePath }) {
  const token = env.LINKEDIN_ACCESS_TOKEN;
  if (!token) throw new Error("LINKEDIN_ACCESS_TOKEN is not set in .env");
  const authorUrn = await resolvePersonUrn(env, token);

  let mediaUrn = null;
  if (imagePath && fs.existsSync(imagePath)) {
    const initResp = await linkedinRest(token, "/rest/images?action=initializeUpload", {
      initializeUploadRequest: { owner: authorUrn },
    });
    const uploadUrl = initResp.data?.value?.uploadUrl;
    mediaUrn = initResp.data?.value?.image;
    if (!uploadUrl || !mediaUrn) {
      throw new Error("LinkedIn initializeUpload did not return uploadUrl/image URN");
    }

    const bytes = fs.readFileSync(imagePath);
    const contentType =
      path.extname(imagePath).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
      },
      body: bytes,
    });
    if (!putRes.ok) {
      throw new Error(`LinkedIn image PUT HTTP ${putRes.status}: ${await putRes.text()}`);
    }
    await waitForImageAvailable(token, initResp.version, mediaUrn);
  }

  const postPayload = {
    author: authorUrn,
    commentary: text,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  };
  if (mediaUrn) {
    postPayload.content = { media: { id: mediaUrn } };
  }

  const created = await linkedinRest(token, "/rest/posts", postPayload);
  const postUrn = created.restliId || created.data?.id || "";
  const url = postUrn
    ? `https://www.linkedin.com/feed/update/${postUrn}/`
    : "https://www.linkedin.com/feed/";
  return { postUrn, url };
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

function spawnAgentConversation(title, prompt) {
  if (!fs.existsSync(AGENTAPI_CMD)) return false;
  if (process.platform === "win32") {
    const child = spawn(
      "cmd.exe",
      ["/c", AGENTAPI_CMD, "new-conversation", `--title=${title}`, "--", prompt],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
  } else {
    const child = spawn(
      AGENTAPI_CMD,
      ["new-conversation", `--title=${title}`, "--", prompt],
      { detached: true, stdio: "ignore" }
    );
    child.unref();
  }
  return true;
}

function triggerAgentRevision() {
  const prompt =
    `Process the pending Telegram action in ${PENDING_PATH}. Read that file, apply the requested image regeneration or user_feedback edit following ${RULES_PATH} and ${VOICE_RULES_PATH}, verify any new PNG with read_file, save the updated draft text to a file, and send the updated draft/visual back to Telegram using \`node ${__filename} send-draft\`.`;
  return spawnAgentConversation("Revise LinkedIn Draft", prompt);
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

    const currentPending = fs.existsSync(PENDING_PATH)
      ? JSON.parse(fs.readFileSync(PENDING_PATH, "utf8"))
      : null;

    if (
      (decision.status === "approve_both" || decision.status === "approve_text_only") &&
      currentPending?.status === "published"
    ) {
      await tgCall(token, "sendMessage", {
        chat_id: chatId,
        text: `This draft was already published (${currentPending.published_url || "live"}).`,
      });
      continue;
    }

    const pending = updatePending({
      status: decision.status,
      decision_at: new Date().toISOString(),
      user_feedback: decision.source === "text" ? decision.raw : undefined,
    });

    if (decision.status === "approve_text_only" || decision.status === "approve_both") {
      if (autoAct && pending?.post_text && env.LINKEDIN_ACCESS_TOKEN) {
        const useImage = decision.status === "approve_both" ? pending.image_path : null;
        try {
          const result = await publishToLinkedIn(env, {
            text: pending.post_text,
            imagePath: useImage,
          });
          updatePending({ status: "published", published_url: result.url });
          appendToPostLog({
            title: pending.title || "LinkedIn Post",
            url: result.url,
            text: pending.post_text,
            imagePath: useImage,
            methodLabel: "Official API",
          });
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: `Published live to LinkedIn (${useImage ? "Post + Image" : "Text Only"})!\n${result.url}`,
          });
        } catch (err) {
          const isExpired = String(err.message).includes("HTTP 401");
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: isExpired
              ? `LinkedIn access token expired (HTTP 401). Generate a fresh 60-day token at https://www.linkedin.com/developers/tools/oauth/token-generator and update LINKEDIN_ACCESS_TOKEN in ${ENV_PATH} (no restart needed).`
              : `Approved, but LinkedIn API publish failed: ${err.message}`,
          });
        }
      } else if (
        autoAct &&
        decision.status === "approve_text_only" &&
        pending?.post_text &&
        env.PUBLORA_API_KEY &&
        env.LINKEDIN_PLATFORM_ID
      ) {
        try {
          const pub = await publishTextViaPublora(env, pending.post_text);
          const pubRef = pub.postGroupId || "ok";
          updatePending({ status: "published", published_url: pubRef });
          appendToPostLog({
            title: pending.title || "LinkedIn Post",
            url: pubRef,
            text: pending.post_text,
            imagePath: null,
            methodLabel: "Publora",
          });
          await tgCall(token, "sendMessage", {
            chat_id: chatId,
            text: `Published text-only post via Publora! (${pubRef})`,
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
          text: `Approved (${decision.status})! Recorded in pending-draft.json.`,
        });
      }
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

  let tokenNotice = "";
  if (env.LINKEDIN_ACCESS_TOKEN) {
    try {
      const check = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${env.LINKEDIN_ACCESS_TOKEN}` },
      });
      if (check.status === 401) {
        tokenNotice =
          `\n\n[Note] Your LinkedIn API token has expired (HTTP 401). Refresh it at https://www.linkedin.com/developers/tools/oauth/token-generator and update LINKEDIN_ACCESS_TOKEN in ${ENV_PATH} before approving.`;
      }
    } catch {
      // Ignore transient network errors when pre-checking token.
    }
  }

  const header = `[${title}]\n\n`;
  const footer = `\n\n---\nTwo-Part Approval:\n1) Post + Image Approve\n2) Post Only (No Image)\nOr reply with edits.${tokenNotice}`;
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

async function cmdNotify(env) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("Telegram not initialized.");
  const message = getArg("--message");
  if (!message) throw new Error("Missing --message");
  const sent = await tgCall(token, "sendMessage", {
    chat_id: chatId,
    text: message.slice(0, 4096),
  });
  console.log(JSON.stringify({ status: "notified", message_id: sent.message_id }));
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
  else if (cmd === "notify") await cmdNotify(env);
  else if (cmd === "check-approval") await cmdCheckApproval(env);
  else if (cmd === "watch") await cmdWatch(env);
  else throw new Error("Usage: node telegram_approval.mjs <init|send-draft|notify|check-approval|watch>");
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
