// digest.js — Daily summary digest sent to owner at scheduled time

class DigestScheduler {
  constructor(client, notifyAccount, state, memory) {
    this.client = client;
    this.notifyAccount = notifyAccount;
    this.state = state;
    this.memory = memory;
    this.digestHour = 21; // 9 PM IST default
    this.stats = { totalMsgs: 0, filessent: 0, callsDeclined: 0, highPriority: 0 };
    this._interval = null;
  }

  setDigestHour(hour) {
    this.digestHour = hour;
  }

  trackMsg(priority) {
    this.stats.totalMsgs++;
    if (priority >= 4) this.stats.highPriority++;
  }

  trackFile() {
    this.stats.filessent++;
  }

  trackCall() {
    this.stats.callsDeclined++;
  }

  start() {
    // Check every minute if it's digest time
    this._interval = setInterval(async () => {
      const now = new Date();
      const istHour = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).getHours();
      const istMin = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })).getMinutes();

      if (istHour === this.digestHour && istMin === 0) {
        await this.sendDigest();
      }
    }, 60000);

    console.log(`[✓] Digest scheduler started (sends at ${this.digestHour}:00 IST)`);
  }

  stop() {
    if (this._interval) clearInterval(this._interval);
  }

  async sendDigest() {
    const pending = this.state.getPending();
    const waiting = this.memory.getWaiting(30); // waiting > 30 mins

    const waitingLines = waiting.slice(0, 5).map(
      (w) => `  • ${w.senderName} — ${w.waitMins}m ago: "${w.lastMsg.slice(0, 50)}..."`
    ).join("\n") || "  None";

    const pendingLines = pending.slice(0, 5).map(
      (p) => `  • [P${p.priority}] ${p.senderName}: ${p.intent}`
    ).join("\n") || "  None";

    const msg =
      `📊 *Daily Digest*\n` +
      `${new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}\n\n` +
      `📨 Messages handled: ${this.stats.totalMsgs}\n` +
      `🚨 High priority: ${this.stats.highPriority}\n` +
      `📁 Files sent: ${this.stats.filesent}\n` +
      `📞 Calls declined: ${this.stats.callsDeclined}\n` +
      `📋 In queue: ${pending.length}\n\n` +
      `⏳ *Still Waiting (30m+):*\n${waitingLines}\n\n` +
      `📋 *Pending Queue:*\n${pendingLines}`;

    await this.client.sendMessage(this.notifyAccount, {
      message: msg,
      parseMode: "markdown",
    });

    // Reset daily stats
    this.stats = { totalMsgs: 0, filesent: 0, callsDeclined: 0, highPriority: 0 };
    console.log("[DIGEST] Daily digest sent");
  }
}

module.exports = { DigestScheduler };
