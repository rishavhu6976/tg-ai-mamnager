# TG AI Secretary v2

AI-powered Telegram userbot that manages DMs and GC mentions. Fully free (Ollama).

## Features
- Monitor DMs + GC @mentions
- Auto-send files on keyword match (wp, rates, resume, etc)
- AI analyzes intent and priority (1-5 stars) using Ollama
- Auto-decline calls + notify you + DM the caller
- Conversation memory per sender (context-aware replies)
- Priority routing to your 2nd account (4-5 instant, 1-3 checks busy)
- Spam filter (keywords + patterns + manual block)
- Daily digest at 9PM IST (customizable)
- Auto follow-up if no reply after 2hrs
- Read receipt tracking (who's waiting longest)

## Setup

```bash
# 1. Install Ollama on VPS
curl -fsSL https://ollama.com/install.sh | sh
ollama pull llama3

# 2. Install deps
npm install

# 3. Configure
cp .env.example .env
nano .env

# 4. Add files
mkdir -p files
# Put wp.pdf, rates.pdf, resume.pdf in ./files/

# 5. Run (first time = login)
node index.js

# 6. Keep alive
pm2 start index.js --name secretary
pm2 save && pm2 startup
```

## Owner Commands
Run from your own account in any chat:

| Command | Description |
|---|---|
| .busy | Mark busy (queues low-priority) |
| .free | Mark free |
| .status | Full status dashboard |
| .pending | View queued messages |
| .clearpending | Clear queue |
| .schedule <text> | Set schedule note |
| .waiting | Who's been waiting longest |
| .digest | Send daily digest now |
| .digesttime <hour> | Change digest hour (24h IST) |
| .block <userId> | Block a user |
| .unblock <userId> | Unblock |
| .forget <userId> | Clear AI memory for user |
| .help | Command list |

## Priority System
| Stars | Behavior |
|---|---|
| 5 - Urgent | Instant forward always |
| 4 - High | Instant forward always |
| 3 - Medium | Forward if free, queue if busy |
| 2 - Low | Forward if free, queue if busy |
| 1 - Minimal | Always queued |

## Model Recommendations
| VPS RAM | Model |
|---|---|
| 4GB | qwen2.5:3b or mistral |
| 8GB+ | llama3 (best JSON output) |
