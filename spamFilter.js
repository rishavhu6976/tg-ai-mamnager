// spamFilter.js — Block spam/unwanted messages silently

const SPAM_KEYWORDS = [
  "earn money", "make $", "investment opportunity", "crypto signal",
  "click here", "free gift", "winner", "congratulations you have",
  "work from home", "binary trading", "join our group for",
  "100% profit", "guaranteed returns", "buy followers",
  "promote your channel", "advertisement", "collab for promo",
];

const SPAM_PATTERNS = [
  /http[s]?:\/\/bit\.ly/i,
  /t\.me\/joinchat/i,
  /earn \$\d+/i,
  /\+\d{10,}/,  // phone number spam
];

class SpamFilter {
  constructor() {
    this.customBlocked = new Set(); // user-added blocked IDs
  }

  isSpam(text, senderId) {
    if (this.customBlocked.has(String(senderId))) return true;

    const lower = text.toLowerCase();
    for (const kw of SPAM_KEYWORDS) {
      if (lower.includes(kw)) return true;
    }
    for (const pat of SPAM_PATTERNS) {
      if (pat.test(text)) return true;
    }
    return false;
  }

  blockUser(userId) {
    this.customBlocked.add(String(userId));
  }

  unblockUser(userId) {
    this.customBlocked.delete(String(userId));
  }

  isBlocked(userId) {
    return this.customBlocked.has(String(userId));
  }
}

module.exports = { SpamFilter };
