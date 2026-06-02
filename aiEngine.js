// aiEngine.js -- Ollama-powered message analysis with conversation memory

const config = require("./config");

class AIEngine {
  constructor() {
    this.baseURL = config.OLLAMA_HOST || "http://localhost:11434";
    this.model = config.OLLAMA_MODEL || "llama3";
  }

  async analyze(text, { isDM, senderName, history = [] }) {
    const systemPrompt = `You are an AI secretary managing ${config.OWNER_NAME}'s Telegram messages. Your job is to:
1. Understand what the person wants (use conversation history for context)
2. If their purpose is unclear, ask what their work is
3. Rate the priority from 1-5
4. Generate a polite professional reply on behalf of ${config.OWNER_NAME}

Priority:
5 - Urgent: emergency, payment issue, critical bug, immediate deadline
4 - High: important client, job offer, collaboration, time-sensitive
3 - Medium: general work inquiry, new project
2 - Low: casual question, non-urgent
1 - Minimal: spam, chatter, irrelevant

Rules:
- If someone asked for a file, acknowledge it was sent
- Be professional, warm, brief
- Do NOT reveal you are an AI unless directly asked
- Use conversation history to avoid repeating questions

Respond ONLY with raw JSON, no markdown, no extra text:
{"intent":"...","priority":1-5,"priorityReason":"...","needsMoreInfo":true/false,"replyText":"..."}`;

    // Build messages with history
    const messages = [{ role: "system", content: systemPrompt }];

    // Add conversation history
    for (const h of history.slice(-6)) {
      messages.push({ role: h.role, content: h.content });
    }

    messages.push({
      role: "user",
      content: `Message from ${senderName} (via ${isDM ? "DM" : "group mention"}):\n"${text}"`,
    });

    try {
      const res = await fetch(`${this.baseURL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          messages,
          options: { temperature: 0.3 },
        }),
      });

      if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
      const data = await res.json();
      const raw = data.message?.content?.trim() || "";
      const jsonMatch = raw.replace(/```json|```/g, "").match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON in response");
      return JSON.parse(jsonMatch[0]);
    } catch (err) {
      console.error("[AI ERROR]", err.message);
      return {
        intent: "Unknown",
        priority: 2,
        priorityReason: "AI parse error",
        needsMoreInfo: false,
        replyText: `Hey! ${config.OWNER_NAME} got your message and will get back to you soon.`,
      };
    }
  }
}

module.exports = { AIEngine };
