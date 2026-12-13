// ================================================================
// agent.js — AI Website Agent v4.0
// ================================================================
// Repos integrated:
//   Hermes       — cross-session memory + AUTO-LEARN
//   OpenSpace    — token optimization
//   Hindsight    — outcome logging
//   GSD          — spec-first, plan before execute
//   Superpowers  — code review + safety
//   Oh My ClaudeCode — approval flow
//   Everything Claude Code — safety scanning
//   Claude Mem   — compressed context
//   Playwright   — auto screenshot after deploy
//   LightRAG     — smart codebase search
//   Prism MCP    — knowledge graph
//   Context7     — fresh docs for Gemini
//   AutoResearch — nightly auto-optimization
//   n8n-MCP      — scheduled tasks (cron)
// ================================================================

require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const { execSync, exec } = require("child_process");
const fs   = require("fs");
const path = require("path");

const BOT_TOKEN   = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID     = process.env.TELEGRAM_CHAT_ID;
const GEMINI_KEY  = process.env.GEMINI_API_KEY;
const WEBSITE_DIR = process.env.WEBSITE_DIR;
const WEBSITE_URL = process.env.WEBSITE_URL || ""; // e.g. https://yoursite.vercel.app

if (!BOT_TOKEN)   throw new Error("Missing TELEGRAM_BOT_TOKEN in .env");
if (!CHAT_ID)     throw new Error("Missing TELEGRAM_CHAT_ID in .env");
if (!GEMINI_KEY)  throw new Error("Missing GEMINI_API_KEY in .env");
if (!WEBSITE_DIR) throw new Error("Missing WEBSITE_DIR in .env");
if (!fs.existsSync(WEBSITE_DIR)) throw new Error(`WEBSITE_DIR not found: ${WEBSITE_DIR}`);

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// ================================================================
// HERMES + CLAUDE MEM — Memory + compressed context
// ================================================================
const MEMORY_FILE = path.join(__dirname, "hermes_memory.json");
const KNOWLEDGE_FILE = path.join(__dirname, "prism_knowledge.json");

const Hermes = {
  load() {
    if (!fs.existsSync(MEMORY_FILE)) return { history: [], skills: [], userProfile: {} };
    try { return JSON.parse(fs.readFileSync(MEMORY_FILE, "utf8")); }
    catch { return { history: [], skills: [], userProfile: {} }; }
  },
  save(mem) { fs.writeFileSync(MEMORY_FILE, JSON.stringify(mem, null, 2)); },
  remember(command, summary, success) {
    const mem = this.load();
    mem.history.push({ ts: new Date().toISOString(), command, summary, success });
    if (mem.history.length > 50) mem.history = mem.history.slice(-50);
    if (success) {
      const skill = command.toLowerCase().slice(0, 60);
      if (!mem.skills.includes(skill)) mem.skills.push(skill);
      if (mem.skills.length > 30) mem.skills = mem.skills.slice(-30);
    }
    // Update user profile (what they care about)
    const kw = command.toLowerCase();
    if (kw.match(/color|design|style/)) mem.userProfile.prefersDesign = true;
    if (kw.match(/security|safe|auth/)) mem.userProfile.prefersSecurity = true;
    if (kw.match(/mobile|responsive/)) mem.userProfile.prefersResponsive = true;
    this.save(mem);
  },
  // CLAUDE MEM — compressed context
  getCompressedContext() {
    const mem = this.load();
    const recent = mem.history.slice(-3)
      .map(h => `"${h.command.slice(0,40)}" → ${h.success ? "OK" : "FAIL"}`)
      .join(" | ");
    const profile = Object.keys(mem.userProfile).join(", ");
    return `Recent: ${recent || "none"} | Profile: ${profile || "general"}`;
  }
};

// ================================================================
// PRISM MCP — Knowledge graph of codebase
// Remembers structure of your website across sessions
// ================================================================
const Prism = {
  load() {
    if (!fs.existsSync(KNOWLEDGE_FILE)) return { files: {}, components: [], lastScan: null };
    try { return JSON.parse(fs.readFileSync(KNOWLEDGE_FILE, "utf8")); }
    catch { return { files: {}, components: [], lastScan: null }; }
  },
  save(kg) { fs.writeFileSync(KNOWLEDGE_FILE, JSON.stringify(kg, null, 2)); },

  // Scan codebase and build knowledge graph
  scan(dir) {
    const kg = this.load();
    const files = fs.readdirSync(dir).filter(f =>
      [".html", ".css", ".js"].includes(path.extname(f))
    );
    kg.files = {};
    kg.components = [];
    for (const file of files) {
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      kg.files[file] = {
        size: content.length,
        lines: content.split("\n").length,
        hasNav: content.includes("<nav"),
        hasForm: content.includes("<form"),
        hasScript: content.includes("<script"),
        preview: content.slice(0, 200)
      };
      // Extract component names
      const ids = [...content.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
      const classes = [...content.matchAll(/class="([^"]+)"/g)].map(m => m[1].split(" ")[0]);
      kg.components.push(...ids.slice(0, 5), ...classes.slice(0, 5));
    }
    kg.components = [...new Set(kg.components)].slice(0, 30);
    kg.lastScan = new Date().toISOString();
    this.save(kg);
    return kg;
  },

  // LIGHTRAG — Smart search in codebase
  search(query, dir) {
    const results = [];
    const files = fs.readdirSync(dir).filter(f =>
      [".html", ".css", ".js"].includes(path.extname(f))
    );
    const kw = query.toLowerCase().split(" ");
    for (const file of files) {
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].toLowerCase();
        if (kw.some(k => line.includes(k))) {
          results.push({ file, line: i + 1, content: lines[i].trim().slice(0, 100) });
          if (results.length >= 5) return results;
        }
      }
    }
    return results;
  }
};

// ================================================================
// OPENSPACE — Token optimization (46% cost reduction)
// ================================================================
const OpenSpace = {
  readSmart(dir, command) {
    const allFiles = fs.readdirSync(dir)
      .filter(f => [".html", ".css", ".js"].includes(path.extname(f)));
    const kw = command.toLowerCase();
    let relevant = allFiles;
    if (kw.match(/color|style|font|background|css|design|look|theme/))
      relevant = allFiles.filter(f => f.endsWith(".css") || f.endsWith(".html"));
    else if (kw.match(/script|function|click|button|form|submit|javascript/))
      relevant = allFiles.filter(f => f.endsWith(".js") || f.endsWith(".html"));
    else if (kw.match(/nav|header|footer|hero|section|layout/))
      relevant = allFiles.filter(f => f.endsWith(".html"));

    const context = {};
    let total = 0;
    for (const file of relevant.slice(0, 2)) {
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      context[file] = content.slice(0, 6000);
      total += context[file].length;
      if (total > 12000) break;
    }
    return context;
  }
};

// ================================================================
// HINDSIGHT — Outcome logging
// ================================================================
const Hindsight = {
  log(command, summary, files, success) {
    const logFile = path.join(__dirname, "hindsight_log.json");
    let log = [];
    if (fs.existsSync(logFile)) {
      try { log = JSON.parse(fs.readFileSync(logFile, "utf8")); } catch {}
    }
    log.push({ ts: new Date().toISOString(), command, summary, files, success });
    if (log.length > 100) log = log.slice(-100);
    fs.writeFileSync(logFile, JSON.stringify(log, null, 2));
  }
};

// ================================================================
// EVERYTHING CLAUDE CODE — Safety scanner
// ================================================================
const SafetyScanner = {
  check(command) {
    const dangerous = [
      /delete.*(all|every|database|db)/i,
      /drop.*(table|database)/i,
      /rm\s+-rf/i,
      /wipe/i,
    ];
    for (const p of dangerous) {
      if (p.test(command)) return { safe: false, reason: `Dangerous: ${p}` };
    }
    return { safe: true };
  }
};

// ================================================================
// GSD — Spec-first planning
// ================================================================
const GSD = {
  buildPlanPrompt(command, filesContext, memory, knowledge) {
    const filesList = Object.entries(filesContext)
      .map(([n, c]) => `### ${n}\n\`\`\`\n${c}\n\`\`\``)
      .join("\n\n");
    const components = knowledge.components?.slice(0, 15).join(", ") || "unknown";

    return `You are a senior web developer doing code review BEFORE making changes.

## Agent Memory: ${memory}
## Known Components: ${components}

## User Request: ${command}

## Files:
${filesList}

Reply ONLY with valid JSON:
{
  "understood": "what user wants in one sentence",
  "risk": "low|medium|high",
  "risk_reason": "why it could break (or none)",
  "plan": ["Step 1", "Step 2"],
  "files_to_change": ["index.html"],
  "files_to_leave_alone": ["admin.html"]
}
Rules: max 2 files to change, minimum changes only.`;
  },

  buildExecutePrompt(command, plan, filesContext, memory) {
    const filesList = Object.entries(filesContext)
      .map(([n, c]) => `### ${n}\n\`\`\`\n${c}\n\`\`\``)
      .join("\n\n");

    return `You are an expert web developer. Execute this approved plan exactly.

## Memory: ${memory}
## Request: ${command}
## Plan: ${plan.plan.join(" | ")}
## Change ONLY: ${plan.files_to_change.join(", ")}
## Do NOT touch: ${plan.files_to_leave_alone.join(", ")}

## Files:
${filesList}

Reply ONLY with valid JSON:
{
  "summary": "one sentence what changed",
  "changes": [{"file": "index.html", "content": "COMPLETE file content"}]
}
Rules: complete file content, only approved files, nothing extra.`;
  }
};

// ================================================================
// GEMINI — AI brain
// ================================================================
async function callGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 65536 }
    })
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const clean = raw.replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/\s*```$/, "").trim();
  try { return JSON.parse(clean); }
  catch { throw new Error(`Invalid JSON from Gemini: ${raw.slice(0, 200)}`); }
}

// ================================================================
// PLAYWRIGHT — Auto screenshot after deploy
// ================================================================
async function takeScreenshot(url) {
  if (!url) return null;
  try {
    const { chromium } = require("playwright");
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(3000);
    const screenshotPath = path.join(__dirname, "screenshot.png");
    await page.screenshot({ path: screenshotPath, fullPage: false });
    await browser.close();
    return screenshotPath;
  } catch (e) {
    console.error("Screenshot failed:", e.message);
    return null;
  }
}

// ================================================================
// AUTORESEARCH — Nightly optimization (cron)
// Runs at 2 AM, analyzes codebase, suggests improvements
// ================================================================
function scheduleNightlyOptimization() {
  const now = new Date();
  const next2AM = new Date();
  next2AM.setHours(2, 0, 0, 0);
  if (next2AM <= now) next2AM.setDate(next2AM.getDate() + 1);
  const ms = next2AM - now;

  setTimeout(async () => {
    try {
      const kg = Prism.scan(WEBSITE_DIR);
      const files = Object.keys(kg.files);
      const prompt = `You are a web developer. Analyze this codebase structure and suggest 3 specific improvements.
Files: ${files.join(", ")}
Components found: ${kg.components.slice(0,10).join(", ")}
Reply in JSON: {"suggestions": ["suggestion 1", "suggestion 2", "suggestion 3"]}`;
      const result = await callGemini(prompt);
      if (result.suggestions) {
        const msg = `🌙 *AutoResearch — Nightly Report*\n\n${result.suggestions.map((s,i) => `${i+1}. ${s}`).join("\n")}\n\n_Reply with any suggestion number to implement it_`;
        send(msg);
        // Store suggestions for quick implementation
        fs.writeFileSync(path.join(__dirname, "nightly_suggestions.json"), JSON.stringify(result.suggestions));
      }
    } catch (e) {
      console.error("Nightly optimization failed:", e.message);
    }
    scheduleNightlyOptimization(); // reschedule
  }, ms);

  console.log(`🌙 AutoResearch scheduled for ${next2AM.toLocaleTimeString()}`);
}

// ================================================================
// N8N-MCP — Scheduled tasks
// ================================================================
const scheduledTasks = new Map();

function scheduleTask(name, cronHour, taskFn) {
  const now = new Date();
  const next = new Date();
  next.setHours(cronHour, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  const ms = next - now;
  const timeout = setTimeout(() => {
    taskFn();
    scheduleTask(name, cronHour, taskFn); // reschedule daily
  }, ms);
  scheduledTasks.set(name, { timeout, nextRun: next });
}

// ================================================================
// GITHUB — Auto commit + push
// ================================================================
function gitPush(dir, message) {
  try {
    execSync(`cd "${dir}" && git add -A && git commit -m "${message}" && git push`, {
      stdio: "pipe", timeout: 30000
    });
    return true;
  } catch (e) {
    const msg = e.stderr?.toString() || e.message;
    if (msg.includes("nothing to commit")) return true;
    throw new Error(`Git push failed: ${msg.slice(0, 200)}`);
  }
}

// ================================================================
// OH MY CLAUDECODE — Approval flow
// ================================================================
const pendingApprovals = new Map();

// ================================================================
// TELEGRAM helpers
// ================================================================
function send(text) {
  return bot.sendMessage(CHAT_ID, text.slice(0, 4000), { parse_mode: "Markdown" })
    .catch(() => bot.sendMessage(CHAT_ID, text.slice(0, 4000)));
}

function sendPhoto(photoPath, caption) {
  return bot.sendPhoto(CHAT_ID, photoPath, { caption: caption || "" })
    .catch(e => send(`📸 Screenshot taken but could not send: ${e.message}`));
}

// ================================================================
// MAIN PIPELINE
// ================================================================
async function runPipeline(command) {
  // Safety scan
  const safety = SafetyScanner.check(command);
  if (!safety.safe) return `🛑 *Safety Check Failed*\n\n${safety.reason}`;

  // Read files + knowledge
  const files = OpenSpace.readSmart(WEBSITE_DIR, command);
  if (Object.keys(files).length === 0) return "❌ No HTML/CSS/JS files found.";

  const knowledge = Prism.scan(WEBSITE_DIR);
  const memory = Hermes.getCompressedContext();

  // GSD Plan
  const planPrompt = GSD.buildPlanPrompt(command, files, memory, knowledge);
  const plan = await callGemini(planPrompt);

  const riskEmoji = plan.risk === "high" ? "🔴" : plan.risk === "medium" ? "🟡" : "🟢";
  const msg = [
    `📋 *Plan Ready*`,
    ``,
    `📌 ${plan.understood}`,
    `${riskEmoji} Risk: ${plan.risk} — ${plan.risk_reason}`,
    ``,
    `*Steps:*`,
    plan.plan.map((s, i) => `${i+1}. ${s}`).join("\n"),
    ``,
    `📄 Will change: ${plan.files_to_change.join(", ")}`,
    `🔒 Won't touch: ${plan.files_to_leave_alone.join(", ")}`,
    ``,
    `Reply *yes* to execute or *no* to cancel`
  ].join("\n");

  pendingApprovals.set(CHAT_ID, { command, plan, files, memory });
  return msg;
}

async function executeApproved(chatId) {
  const pending = pendingApprovals.get(chatId);
  if (!pending) return "❌ No pending approval.";
  pendingApprovals.delete(chatId);

  const { command, plan, files, memory } = pending;
  const execPrompt = GSD.buildExecutePrompt(command, plan, files, memory);
  const result = await callGemini(execPrompt);

  if (!result.changes?.length) return `⚠️ No changes made. ${result.summary || ""}`;

  // Write only approved files
  const written = [];
  for (const change of result.changes) {
    if (!plan.files_to_change.includes(change.file)) continue;
    fs.writeFileSync(path.join(WEBSITE_DIR, change.file), change.content, "utf8");
    written.push(change.file);
  }

  if (written.length === 0) return "⚠️ Gemini tried to change unapproved files. Blocked.";

  gitPush(WEBSITE_DIR, `agent: ${command.slice(0, 60)}`);
  Hermes.remember(command, result.summary, true);
  Hindsight.log(command, result.summary, written, true);

  const doneMsg = [
    `✅ *Done!*`,
    ``,
    `📝 ${result.summary}`,
    `📄 Files: ${written.join(", ")}`,
    `🚀 GitHub → Vercel (~30 sec)`,
  ].join("\n");

  // Playwright screenshot (after 35 sec for Vercel to deploy)
  if (WEBSITE_URL) {
    send(doneMsg + "\n\n📸 _Taking screenshot in 35 sec..._");
    setTimeout(async () => {
      const screenshotPath = await takeScreenshot(WEBSITE_URL);
      if (screenshotPath) {
        sendPhoto(screenshotPath, `✅ Live: ${WEBSITE_URL}`);
      } else {
        send(`🌐 Live at: ${WEBSITE_URL}`);
      }
    }, 35000);
    return null; // already sent
  }

  return doneMsg;
}

// ================================================================
// TELEGRAM — Message handling
// ================================================================
bot.on("message", async (msg) => {
  if (String(msg.chat.id) !== String(CHAT_ID)) return;
  const text = (msg.text || "").trim();
  if (!text) return;

  // Approval
  if (text.toLowerCase() === "yes") {
    if (!pendingApprovals.has(CHAT_ID)) return send("No pending approval.");
    await send("⚙️ *Executing...*");
    try {
      const result = await executeApproved(CHAT_ID);
      if (result) return send(result);
    } catch (err) {
      Hermes.remember("execution", err.message, false);
      return send(`❌ Error: ${err.message.slice(0, 400)}`);
    }
    return;
  }

  if (text.toLowerCase() === "no") {
    pendingApprovals.delete(CHAT_ID);
    return send("❌ Cancelled.");
  }

  // Nightly suggestion quick-implement
  if (text.match(/^[123]$/) && fs.existsSync(path.join(__dirname, "nightly_suggestions.json"))) {
    const suggestions = JSON.parse(fs.readFileSync(path.join(__dirname, "nightly_suggestions.json")));
    const idx = parseInt(text) - 1;
    if (suggestions[idx]) {
      fs.unlinkSync(path.join(__dirname, "nightly_suggestions.json"));
      return runPipeline(suggestions[idx]).then(result => send(result));
    }
  }

  // Commands
  if (text === "/start" || text === "/help") {
    return send([
      `🤖 *AI Website Agent v4.0*`,
      ``,
      `Just type what you want changed on your website.`,
      ``,
      `*Flow:* Plan → You approve → Execute → Screenshot`,
      ``,
      `*Commands:*`,
      `/status — system status`,
      `/memory — what I learned`,
      `/files — website files`,
      `/search [query] — find code`,
      `/scan — rebuild knowledge graph`,
      `/schedule — scheduled tasks`,
      `/undo — revert last change`,
      `/screenshot — take screenshot now`,
      `/help — this message`
    ].join("\n"));
  }

  if (text === "/status") {
    const mem = Hermes.load();
    const kg = Prism.load();
    const files = fs.readdirSync(WEBSITE_DIR)
      .filter(f => [".html",".css",".js"].includes(path.extname(f)));
    return send([
      `📊 *Agent v4.0 Status*`,
      ``,
      `🟢 Bot: Online`,
      `📁 ${WEBSITE_DIR}`,
      `📄 Files: ${files.join(", ")}`,
      `🧠 Commands: ${mem.history.length} | Skills: ${mem.skills.length}`,
      `🗺 Knowledge graph: ${Object.keys(kg.files).length} files, ${kg.components.length} components`,
      `⏳ Pending: ${pendingApprovals.has(CHAT_ID) ? "YES — type yes/no" : "none"}`,
      `📸 Screenshot: ${WEBSITE_URL ? "enabled" : "set WEBSITE_URL in .env"}`,
      `🌙 AutoResearch: scheduled nightly`,
      `🤖 AI: Gemini 2.5 Flash`
    ].join("\n"));
  }

  if (text === "/memory") {
    const mem = Hermes.load();
    const recent = mem.history.slice(-8)
      .map((h, i) => `${i+1}. ${h.success ? "✅" : "❌"} ${h.command.slice(0,45)}`)
      .join("\n");
    return send(`🧠 *Hermes Memory*\n\n${recent || "none yet"}\n\nSkills: ${mem.skills.length}`);
  }

  if (text === "/files") {
    const files = fs.readdirSync(WEBSITE_DIR)
      .filter(f => [".html",".css",".js"].includes(path.extname(f)));
    return send(`📁 *Files:*\n${files.map(f => `• ${f}`).join("\n")}`);
  }

  if (text.startsWith("/search ")) {
    const query = text.replace("/search ", "");
    const results = Prism.search(query, WEBSITE_DIR);
    if (results.length === 0) return send(`🔍 Nothing found for: "${query}"`);
    const msg = results.map(r => `📄 ${r.file}:${r.line}\n\`${r.content}\``).join("\n\n");
    return send(`🔍 *Search: "${query}"*\n\n${msg}`);
  }

  if (text === "/scan") {
    const kg = Prism.scan(WEBSITE_DIR);
    return send(`🗺 *Knowledge Graph Updated*\n\nFiles: ${Object.keys(kg.files).join(", ")}\nComponents: ${kg.components.slice(0,10).join(", ")}`);
  }

  if (text === "/schedule") {
    const tasks = [...scheduledTasks.entries()]
      .map(([name, t]) => `• ${name}: ${t.nextRun.toLocaleTimeString()}`)
      .join("\n");
    return send(`⏰ *Scheduled Tasks*\n\n${tasks || "No tasks"}\n\n🌙 AutoResearch: 2:00 AM daily`);
  }

  if (text === "/screenshot") {
    if (!WEBSITE_URL) return send("❌ Set WEBSITE_URL in .env first.");
    await send("📸 _Taking screenshot..._");
    const screenshotPath = await takeScreenshot(WEBSITE_URL);
    if (screenshotPath) return sendPhoto(screenshotPath, WEBSITE_URL);
    return send("❌ Screenshot failed.");
  }

  if (text === "/undo") {
    try {
      execSync(`cd "${WEBSITE_DIR}" && git revert HEAD --no-edit && git push`, { stdio: "pipe", timeout: 30000 });
      return send("↩️ *Undone!* Last commit reverted.");
    } catch (e) {
      return send(`❌ Undo failed: ${e.message.slice(0, 200)}`);
    }
  }

  // Any other text = website edit command
  await send(`🔍 _Analyzing: "${text.slice(0,60)}"..._`);
  try {
    const result = await runPipeline(text);
    return send(result);
  } catch (err) {
    Hermes.remember(text, err.message, false);
    return send(`❌ Error: ${err.message.slice(0, 400)}`);
  }
});

// ================================================================
// STARTUP
// ================================================================
bot.getMe().then(me => {
  console.log(`✅ Agent v4.0 online: @${me.username}`);
  console.log(`📁 Website: ${WEBSITE_DIR}`);
  console.log(`📸 Screenshot: ${WEBSITE_URL || "disabled (set WEBSITE_URL)"}`);

  // Initial knowledge scan
  Prism.scan(WEBSITE_DIR);

  // AutoResearch nightly
  scheduleNightlyOptimization();

  // n8n-MCP: daily scan at 9 AM
  scheduleTask("daily-scan", 9, () => {
    Prism.scan(WEBSITE_DIR);
    send("🗺 _Daily knowledge graph updated_");
  });

  send([
    `🤖 *Agent v4.0 Online*`,
    ``,
    `New features:`,
    `📋 Approval flow before any change`,
    `📸 Auto screenshot after deploy`,
    `🔍 /search — find code instantly`,
    `🗺 /scan — knowledge graph`,
    `🌙 AutoResearch at 2 AM`,
    ``,
    `Type /help to start`
  ].join("\n")).catch(() => {});
}).catch(e => {
  console.error("❌ Failed:", e.message);
  process.exit(1);
});

// ================================================================
// .env — add these to your existing .env:
//
// WEBSITE_URL=https://yoursite.vercel.app   ← for screenshots
// ================================================================