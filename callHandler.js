// callHandler.js — Auto-handle incoming Telegram calls

const { UpdatePhoneCall } = require("telegram/events");

class CallHandler {
  constructor(client, notifyAccount, state) {
    this.client = client;
    this.notifyAccount = notifyAccount;
    this.state = state;
  }

  register() {
    // Listen for incoming calls via raw updates
    this.client.addEventHandler(async (update) => {
      try {
        const call = update?.phoneCall;
        if (!call) return;

        const callClass = call.className || "";

        // Incoming call request
        if (callClass === "PhoneCallRequested") {
          await this._handleIncoming(call);
        }
      } catch (err) {
        console.error("[CALL ERROR]", err.message);
      }
    });

    console.log("[✓] Call handler registered");
  }

  async _handleIncoming(call) {
    const userId = call.adminId || call.participantId;
    const status = this.state.getStatus();

    console.log(`[CALL] Incoming from userId: ${userId}`);

    let callerName = String(userId);
    try {
      const entity = await this.client.getEntity(userId);
      callerName = entity.firstName || entity.username || String(userId);
    } catch {}

    // Decline the call (hang up) by discarding it
    try {
      await this.client.invoke(
        new (require("telegram/tl").Api.phone.DiscardCall)({
          peer: new (require("telegram/tl").Api.InputPhoneCall)({
            id: call.id,
            accessHash: call.accessHash,
          }),
          duration: 0,
          reason: new (require("telegram/tl").Api.PhoneCallDiscardReasonBusy)(),
          connectionId: BigInt(0),
        })
      );
    } catch (e) {
      // Decline may fail if call already ended, that's fine
    }

    // Notify owner
    const busyTag = status.busy ? "🔴 You were BUSY" : "📵 Auto-declined";
    const msg =
      `📞 *Missed Call*\n\n` +
      `👤 ${callerName} (\`${userId}\`)\n` +
      `${busyTag}\n` +
      `🕐 ${new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}\n\n` +
      `_Reply to them if needed_ → tg://user?id=${userId}`;

    await this.client.sendMessage(this.notifyAccount, {
      message: msg,
      parseMode: "markdown",
    });

    // Also send the caller a message
    try {
      await this.client.sendMessage(userId, {
        message: `Hey! Sorry I missed your call. I'm currently unavailable. Please drop me a message and I'll get back to you! 🙏`,
      });
    } catch {}

    console.log(`[CALL] Declined + notified for ${callerName}`);
  }
}

module.exports = { CallHandler };
