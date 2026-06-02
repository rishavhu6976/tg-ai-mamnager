// autoFollowup.js — Auto follow-up if sender gets no reply after X hours

class AutoFollowup {
  constructor(client, memory, config) {
    this.client = client;
    this.memory = memory;
    this.followupAfterMins = config.FOLLOWUP_AFTER_MINS || 120; // 2 hours default
    this._interval = null;
  }

  start() {
    // Check every 15 minutes
    this._interval = setInterval(async () => {
      await this._checkAndFollowup();
    }, 15 * 60000);
    console.log(`[✓] Auto follow-up active (triggers after ${this.followupAfterMins}m)`);
  }

  stop() {
    if (this._interval) clearInterval(this._interval);
  }

  async _checkAndFollowup() {
    const waiting = this.memory.getWaiting(this.followupAfterMins);
    for (const w of waiting) {
      try {
        await this.client.sendMessage(w.senderId, {
          message: `Hey! Just checking in — I noticed your message earlier. I'll get back to you as soon as possible! 🙏`,
        });
        this.memory.markReplied(w.senderId);
        console.log(`[FOLLOWUP] Sent to ${w.senderName}`);
      } catch (err) {
        console.error(`[FOLLOWUP ERROR] ${w.senderId}:`, err.message);
      }
    }
  }
}

module.exports = { AutoFollowup };
