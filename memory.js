// memory.js — Per-sender conversation memory + read receipt tracking

const fs = require("fs");
const MEMORY_FILE = "./data/memory.json";

class Memory {
  constructor() {
    this._load();
  }

  _load() {
    try {
      this.data = fs.existsSync(MEMORY_FILE)
        ? JSON.parse(fs.readFileSync(MEMORY_FILE))
        : { conversations: {}, readReceipts: {} };
    } catch {
      this.data = { conversations: {}, readReceipts: {} };
    }
  }

  _save() {
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(this.data, null, 2));
  }

  // Store last N messages per sender for context
  addMessage(senderId, role, text) {
    if (!this.data.conversations[senderId]) {
      this.data.conversations[senderId] = [];
    }
    this.data.conversations[senderId].push({
      role, // "user" or "assistant"
      text: text.slice(0, 300),
      ts: Date.now(),
    });
    // Keep only last 10 messages
    if (this.data.conversations[senderId].length > 10) {
      this.data.conversations[senderId].shift();
    }
    this._save();
  }

  getHistory(senderId) {
    return (this.data.conversations[senderId] || []).map((m) => ({
      role: m.role,
      content: m.text,
    }));
  }

  // Read receipt tracking
  markReceived(senderId, senderName, text) {
    this.data.readReceipts[senderId] = {
      senderName,
      lastMsg: text.slice(0, 100),
      receivedAt: Date.now(),
      replied: false,
    };
    this._save();
  }

  markReplied(senderId) {
    if (this.data.readReceipts[senderId]) {
      this.data.readReceipts[senderId].replied = true;
      this._save();
    }
  }

  // Get senders waiting > X minutes with no reply
  getWaiting(minMinutes = 60) {
    const now = Date.now();
    return Object.entries(this.data.readReceipts)
      .filter(([, v]) => !v.replied && now - v.receivedAt > minMinutes * 60000)
      .map(([id, v]) => ({ senderId: id, ...v, waitMins: Math.floor((now - v.receivedAt) / 60000) }))
      .sort((a, b) => b.waitMins - a.waitMins);
  }

  clearSender(senderId) {
    delete this.data.conversations[senderId];
    delete this.data.readReceipts[senderId];
    this._save();
  }
}

module.exports = { Memory };
