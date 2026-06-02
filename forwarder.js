// forwarder.js — Routes messages to notify account based on priority

const config = require("./config");

class PriorityForwarder {
  constructor(client, notifyAccount, state) {
    this.client = client;
    this.notifyAccount = notifyAccount;
    this.state = state;
  }

  async route({ senderName, senderId, chatId, originalText, intent, priority, priorityReason, chatType }) {
    const stars = "⭐".repeat(priority);
    const isInstant = priority >= config.INSTANT_PRIORITY_MIN;

    if (isInstant) {
      // Always forward instantly for high priority
      await this._forward({
        urgency: "🚨 INSTANT",
        senderName,
        senderId,
        chatId,
        originalText,
        intent,
        priority,
        stars,
        priorityReason,
        chatType,
        tag: isInstant ? "HIGH PRIORITY" : "NORMAL",
      });
    } else {
      // Check owner status
      const status = this.state.getStatus();

      if (!status.busy) {
        // Owner is free — still forward but mark as normal
        await this._forward({
          urgency: "📬 NORMAL",
          senderName,
          senderId,
          chatId,
          originalText,
          intent,
          priority,
          stars,
          priorityReason,
          chatType,
          tag: "NORMAL",
        });
      } else {
        // Owner is busy — queue it
        this.state.addPending({
          senderName,
          senderId,
          chatId,
          originalText,
          intent,
          priority,
          stars,
          priorityReason,
          chatType,
          timestamp: new Date().toISOString(),
        });

        // Send a condensed "queued" notification
        const schedule = status.schedule ? `\n📅 Schedule: ${status.schedule}` : "";
        const msg =
          `📦 *QUEUED MSG* (Owner Busy)\n\n` +
          `👤 ${senderName} | ${chatType}\n` +
          `${stars} P${priority} — ${intent}\n` +
          `📝 Reason: ${priorityReason}` +
          schedule;

        await this._sendToNotify(msg);
      }
    }
  }

  async _forward({ urgency, senderName, senderId, chatId, originalText, intent, priority, stars, priorityReason, chatType, tag }) {
    const deepLink = `tg://user?id=${senderId}`;
    const msg =
      `${urgency} — *${tag}*\n\n` +
      `👤 *From:* ${senderName} (\`${senderId}\`)\n` +
      `💬 *Via:* ${chatType}\n` +
      `${stars} *Priority ${priority}/5*\n\n` +
      `🎯 *Intent:* ${intent}\n` +
      `📌 *Reason:* ${priorityReason}\n\n` +
      `📨 *Original Message:*\n_${originalText.slice(0, 300)}${originalText.length > 300 ? "..." : ""}_\n\n` +
      `🔗 [Open Chat](${deepLink})`;

    await this._sendToNotify(msg);
  }

  async _sendToNotify(message) {
    try {
      await this.client.sendMessage(this.notifyAccount, {
        message,
        parseMode: "markdown",
        linkPreview: false,
      });
    } catch (err) {
      console.error("[FORWARD ERROR]", err.message);
    }
  }
}

module.exports = { PriorityForwarder };
