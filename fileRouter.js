// fileRouter.js — Keyword-triggered file sender

const fs = require("fs");

class FileRouter {
  constructor(client, fileMap) {
    this.client = client;
    this.fileMap = fileMap;
  }

  matchFile(text) {
    const lower = text.toLowerCase();
    for (const entry of this.fileMap) {
      for (const keyword of entry.keywords) {
        if (lower.includes(keyword.toLowerCase())) {
          return entry;
        }
      }
    }
    return null;
  }

  async sendFile(chatId, fileEntry) {
    const { file, caption, label } = fileEntry;

    if (!fs.existsSync(file)) {
      console.warn(`[FILE] File not found: ${file} (${label})`);
      // Send a text fallback
      await this.client.sendMessage(chatId, {
        message: `${caption}\n\n_(File will be available soon)_`,
        parseMode: "markdown",
      });
      return;
    }

    try {
      await this.client.sendFile(chatId, {
        file,
        caption,
        forceDocument: false,
      });
    } catch (err) {
      console.error(`[FILE ERROR] ${label}:`, err.message);
      await this.client.sendMessage(chatId, {
        message: caption,
      });
    }
  }
}

module.exports = { FileRouter };
