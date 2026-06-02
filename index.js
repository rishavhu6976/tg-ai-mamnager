// index.js -- TG AI Secretary v2 (Ollama + All Upgrades)

const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const { NewMessage } = require("telegram/events");
const input = require("input");
const fs = require("fs");

const config = require("./config");
const { StateManager } = require("./state");
const { Memory } = require("./memory");
const { FileRouter } = require("./fileRouter");
const { PriorityForwarder } = require("./forwarder");
const { AIEngine } = require("./aiEngine");
const { CallHandler } = require("./callHandler");
const { DigestScheduler } = require("./digest");
const { AutoFollowup } = require("./autoFollowup");
const { SpamFilter } = require("./spamFilter");

const SESSION_FILE = "./data/session.json";

async function getSession() {
  if (fs.existsSync(SESSION_FILE)) {
    const d = JSON.parse(fs.readFileSync(SESSION_FILE));
    return new StringSession(d.session);
  }
  return new StringSession("");
}

async function main() {
  const session = await getSession();
  const client = new TelegramClient(session, config.API_ID, config.API_HASH, {
    connectionRetries: 5,
  });

  await client.start({
    phoneNumber: async () => await input.text("Phone number: "),
    password: async () => await input.text("2FA password (leave blank if none): "),
    phoneCode: async () => await input.text("OTP code: "),
    onError: (err) => console.error("[AUTH ERROR]", err),
  });

  // Save session
  fs.writeFileSync(SESSION_FILE, JSON.stringify({ session: client.session.save() }));

  const me = await client.getMe();
  console.log(`[OK] Logged in as @${me.username || me.firstName}`);

  // Init all modules
  const state = new StateManager();
  const memory = new Memory();
  const fileRouter = new FileRouter(client, config.FILE_MAP);
  const ai = new AIEngine();
  const forwarder = new PriorityForwarder(client, config.NOTIFY_ACCOUNT, state);
  const spam = new SpamFilter();
  const digest = new DigestScheduler(client, config.NOTIFY_ACCOUNT, state, memory);
  const followup = new AutoFollowup(client, memory, config);
  const callHandler = new CallHandler(client, config.NOTIFY_ACCOUNT, state);

  // Register call handler
  callHandler.register();

  // Start background schedulers
  digest.start();
  followup.start();

  // ── INCOMING MESSAGE HANDLER ─────────────────────────────────────────────
  client.addEventHandler(async (event) => {
    try {
      const msg = event.message;
      if (!msg?.text) return;

      const senderId = msg.senderId?.toString();
      const chatId = msg.chatId?.toString();
      const text = msg.text.trim();

      // Skip own messages
      if (senderId === me.id?.toString()) return;

      const isDM = await isDMChat(client, chatId);
      const isMention = isOwnerMention(text, me.username);

      if (!isDM && !isMention) return;

      // Spam check
      if (spam.isSpam(text, senderId)) {
        console.log(`[SPAM] Blocked from ${senderId}`);
        return;
      }

      const senderName = await getSenderName(client, senderId);
      console.log(`[MSG] ${isDM ? "DM" : "GC"} | ${senderName}: ${text.slice(0, 60)}`);

      // Track read receipt
      memory.markReceived(senderId, senderName, text);

      // Store incoming message in memory
      memory.addMessage(senderId, "user", text);

      // Check file triggers
      const fileMatch = fileRouter.matchFile(text);
      if (fileMatch) {
        await fileRouter.sendFile(msg.chatId, fileMatch);
        digest.trackFile();
        memory.addMessage(senderId, "assistant", `[Sent file: ${fileMatch.label}]`);
      }

      // AI analysis with conversation history
      const history = memory.getHistory(senderId);
      const analysis = await ai.analyze(text, { isDM, senderName, history });

      console.log(`[AI] ${senderName} | Intent: ${analysis.intent} | P${analysis.priority}`);

      // Send reply
      if (analysis.replyText) {
        await client.sendMessage(msg.chatId, { message: analysis.replyText });
        memory.addMessage(senderId, "assistant", analysis.replyText);
        memory.markReplied(senderId);
      }

      // Track stats and forward
      digest.trackMsg(analysis.priority);
      await forwarder.route({
        senderName,
        senderId,
        chatId,
        originalText: text,
        intent: analysis.intent,
        priority: analysis.priority,
        priorityReason: analysis.priorityReason,
        chatType: isDM ? "DM" : "GC",
      });

    } catch (err) {
      console.error("[HANDLER ERROR]", err.message);
    }
  }, new NewMessage({}));

  // ── OWNER COMMAND HANDLER ────────────────────────────────────────────────
  client.addEventHandler(async (event) => {
    const msg = event.message;
    if (!msg?.text) return;
    if (msg.senderId?.toString() !== me.id?.toString()) return;

    const text = msg.text.trim();
    const args = text.split(" ");
    const cmd = args[0];

    const reply = (m) => client.sendMessage(msg.chatId, { message: m, parseMode: "markdown" });

    switch (cmd) {
      case ".help":
        await reply(
          `*AI Secretary v2 — Commands*\n\n` +
          `*.busy* — mark yourself busy\n` +
          `*.free* — mark yourself free\n` +
          `*.status* — show full status\n` +
          `*.pending* — view queued messages\n` +
          `*.clearpending* — clear queue\n` +
          `*.schedule <text>* — set schedule note\n` +
          `*.waiting* — who's been waiting longest\n` +
          `*.digest* — send digest now\n` +
          `*.block <userId>* — block a user\n` +
          `*.unblock <userId>* — unblock a user\n` +
          `*.forget <userId>* — clear memory for user\n` +
          `*.digesttime <hour>* — set digest hour (24h IST)\n` +
          `*.help* — this menu`
        );
        break;

      case ".busy":
        state.setBusy(true);
        await reply("🔴 BUSY mode ON. High priority (4-5) still forwards instantly.");
        break;

      case ".free":
        state.setBusy(false);
        await reply("🟢 FREE mode. All messages forwarded normally.");
        break;

      case ".status": {
        const s = state.getStatus();
        const waiting = memory.getWaiting(30);
        await reply(
          `*Secretary Status*\n\n` +
          `Busy: ${s.busy ? "🔴 Yes" : "🟢 No"}\n` +
          `Schedule: ${s.schedule || "Not set"}\n` +
          `Queued: ${s.pendingCount}\n` +
          `Waiting 30m+: ${waiting.length}\n` +
          `Digest at: ${digest.digestHour}:00 IST`
        );
        break;
      }

      case ".schedule":
        if (args.length < 2) { await reply("Usage: .schedule Back after 3PM IST"); break; }
        state.setSchedule(args.slice(1).join(" "));
        await reply(`Schedule set: _${args.slice(1).join(" ")}_`);
        break;

      case ".pending": {
        const p = state.getPending();
        if (!p.length) { await reply("No pending messages."); break; }
        const lines = p.map((x, i) => `${i + 1}. [P${x.priority}] *${x.senderName}*: ${x.intent}`).join("\n");
        await reply(`*Pending Queue (${p.length})*\n\n${lines}`);
        break;
      }

      case ".clearpending":
        state.clearPending();
        await reply("Queue cleared.");
        break;

      case ".waiting": {
        const w = memory.getWaiting(0);
        if (!w.length) { await reply("No one waiting."); break; }
        const lines = w.slice(0, 10).map((x) => `• *${x.senderName}* — ${x.waitMins}m: "${x.lastMsg.slice(0, 40)}"`).join("\n");
        await reply(`*Waiting (longest first)*\n\n${lines}`);
        break;
      }

      case ".digest":
        await digest.sendDigest();
        await reply("Digest sent.");
        break;

      case ".digesttime":
        if (!args[1] || isNaN(args[1])) { await reply("Usage: .digesttime 21"); break; }
        digest.setDigestHour(parseInt(args[1]));
        await reply(`Digest time set to ${args[1]}:00 IST`);
        break;

      case ".block":
        if (!args[1]) { await reply("Usage: .block <userId>"); break; }
        spam.blockUser(args[1]);
        await reply(`Blocked \`${args[1]}\``);
        break;

      case ".unblock":
        if (!args[1]) { await reply("Usage: .unblock <userId>"); break; }
        spam.unblockUser(args[1]);
        await reply(`Unblocked \`${args[1]}\``);
        break;

      case ".forget":
        if (!args[1]) { await reply("Usage: .forget <userId>"); break; }
        memory.clearSender(args[1]);
        await reply(`Memory cleared for \`${args[1]}\``);
        break;
    }
  }, new NewMessage({}));

  console.log("[OK] AI Secretary v2 running. Type .help in any chat.");
  await client.run();
}

// ── Helpers ────────────────────────────────────────────────────────────────
async function isDMChat(client, chatId) {
  try {
    const entity = await client.getEntity(chatId);
    return entity.className === "User";
  } catch { return false; }
}

function isOwnerMention(text, username) {
  if (!username) return false;
  return text.toLowerCase().includes(`@${username.toLowerCase()}`);
}

async function getSenderName(client, senderId) {
  try {
    const e = await client.getEntity(senderId);
    return e.firstName || e.username || senderId;
  } catch { return senderId; }
}

main().catch(console.error);
