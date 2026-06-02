// config.js -- TG AI Secretary v2

module.exports = {
  // Telegram API (https://my.telegram.org/apps)
  API_ID: parseInt(process.env.TG_API_ID || "0"),
  API_HASH: process.env.TG_API_HASH || "",

  // Secondary account to receive all notifications
  NOTIFY_ACCOUNT: process.env.NOTIFY_ACCOUNT || "@yoursecretaryaccount",

  // Ollama (install free: https://ollama.com)
  OLLAMA_HOST: process.env.OLLAMA_HOST || "http://localhost:11434",
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || "llama3",

  // Auto follow-up after X minutes of no reply
  FOLLOWUP_AFTER_MINS: parseInt(process.env.FOLLOWUP_AFTER_MINS || "120"),

  // 4+ stars = instant forward even if owner is busy
  INSTANT_PRIORITY_MIN: 4,

  // Your name
  OWNER_NAME: process.env.OWNER_NAME || "J",

  // File triggers -- add your files to ./files/ folder
  FILE_MAP: [
    {
      keywords: ["wp", "work profile", "portfolio", "your work", "what do you do"],
      file: "./files/wp.pdf",
      label: "Work Profile",
      caption: "Here's my work profile!",
    },
    {
      keywords: ["rate", "pricing", "charges", "cost", "fees", "how much"],
      file: "./files/rates.pdf",
      label: "Rates",
      caption: "Here are my rates!",
    },
    {
      keywords: ["resume", "cv"],
      file: "./files/resume.pdf",
      label: "Resume",
      caption: "Here's my resume!",
    },
    // Add more entries as needed
  ],
};
