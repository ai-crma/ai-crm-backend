# Telegram Multi-Agent AI Management System — Backend

A production-ready backend for a Telegram group-based multi-agent AI system where specialized agents (Manager, Finance, Attendance, Rating, Education, Notification) collaborate to manage an educational organization.

## Table of Contents

1. [Installation](#installation)
2. [Environment Variables](#environment-variables)
3. [MongoDB Setup](#mongodb-setup)
4. [Telegram Bot Setup](#telegram-bot-setup)
5. [Telegram Group Setup](#telegram-group-setup)
6. [AI API Configuration](#ai-api-configuration)
7. [Starting the Backend](#starting-the-backend)
8. [Running Tests](#running-tests)
9. [API Endpoints](#api-endpoints)
10. [Architecture](#architecture)
11. [Agent System](#agent-system)
12. [PDF Workflow](#pdf-workflow)
13. [Security](#security)

---

## Installation

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your configuration
npm run dev
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (default: 3000) |
| `NODE_ENV` | No | development / production |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret for JWT signing |
| `JWT_EXPIRES_IN` | No | Token expiry (default: 7d) |
| `TELEGRAM_BOT_TOKEN` | Yes | Bot token from @BotFather |
| `TELEGRAM_GROUP_ID` | Yes | Numeric Telegram group ID |
| `ADMIN_TELEGRAM_IDS` | Yes | Comma-separated Telegram user IDs |
| `AI_ENABLED` | No | true/false (default: false) |
| `OPENAI_API_KEY` | No | OpenAI API key |
| `AI_MODEL` | No | Model name (default: gpt-4o-mini) |
| `AI_BASE_URL` | No | OpenAI-compatible API base URL |
| `PDF_MAX_SIZE_MB` | No | Max PDF size (default: 10) |
| `FRONTEND_URL` | No | Frontend URL for CORS |

## MongoDB Setup

### Local MongoDB

```bash
# Install MongoDB Community Edition
# Start MongoDB service
mongod --dbpath /data/db

# Default URI: mongodb://localhost:27017/telegram-multiagent
```

### MongoDB Atlas

1. Go to https://cloud.mongodb.com
2. Create a free cluster
3. Get the connection string
4. Set `MONGODB_URI` in `.env`

## Telegram Bot Setup

1. Open Telegram and search for **@BotFather**
2. Send `/newbot`
3. Choose a name: `Multi-Agent System Bot`
4. Choose a username: `yourname_multiagent_bot`
5. Copy the **bot token** → set as `TELEGRAM_BOT_TOKEN`
6. Send `/setcommands` to BotFather:
   ```
   start - Start the bot
   report - Generate daily report
   status - System status
   help - Show help
   ```

## Telegram Group Setup

1. Create a Telegram group
2. Add the bot to the group
3. Make the bot an **admin** with these permissions:
   - Read messages
   - Send messages
   - Delete messages (optional)
4. Get the group ID:
   - Add `@raw_data_bot` to the group
   - It will show the group ID (negative number like `-1001234567890`)
   - Set as `TELEGRAM_GROUP_ID`
5. Get your Telegram user ID:
   - Search for `@userinfobot` on Telegram
   - Set your ID in `ADMIN_TELEGRAM_IDS`

## AI API Configuration

The AI layer is optional. The system works without AI using rule-based logic.

### OpenAI

```
AI_ENABLED=true
OPENAI_API_KEY=sk-your-key-here
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
```

### OpenAI-compatible APIs (Groq, Together, etc.)

```
AI_ENABLED=true
OPENAI_API_KEY=your-api-key
AI_MODEL=model-name
AI_BASE_URL=https://api.groq.com/openai/v1
```

### Disable AI

```
AI_ENABLED=false
```

## Starting the Backend

```bash
# Development (with hot reload)
npm run dev

# Production
npm run build
npm start
```

Server runs at `http://localhost:3000`

Health check: `GET /health`

## Running Tests

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Type checking
npm run lint
```

Tests use `mongodb-memory-server` — no external MongoDB needed.

## API Endpoints

### Authentication

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | No | Login |
| POST | `/api/auth/register` | No | Register |
| GET | `/api/auth/me` | Yes | Get current user |

### Dashboard

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/dashboard/overview` | Yes | Dashboard overview |
| GET | `/api/dashboard/students` | Yes | Student list |
| GET | `/api/dashboard/attendance` | Yes | Today's attendance |
| GET | `/api/dashboard/rating` | Yes | Top students |
| GET | `/api/dashboard/finance` | Yes | Financial summary |
| GET | `/api/dashboard/tasks` | Yes | Recent tasks |
| GET | `/api/dashboard/agents` | Yes | All agents |
| GET | `/api/dashboard/activity` | Yes | Recent activity |

### Students

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/students` | Yes | List students |
| GET | `/api/students/:id` | Yes | Get student |
| POST | `/api/students` | Yes | Create student |
| PATCH | `/api/students/:id` | Yes | Update student |
| DELETE | `/api/students/:id` | Yes | Delete student |

### Attendance

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/attendance` | Yes | List attendance |
| POST | `/api/attendance` | Yes | Mark attendance |
| GET | `/api/attendance/report` | Yes | Attendance report |

### Coins

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/coins` | Yes | Coin transactions |
| POST | `/api/coins` | Yes | Add coins |
| GET | `/api/coins/ranking` | Yes | Student rankings |

### Finance

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/finance` | Yes | List transactions |
| POST | `/api/finance` | Yes | Add transaction |
| GET | `/api/finance/report` | Yes | Finance report |

### Agents & Tasks

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/agents` | Yes | List agents |
| GET | `/api/agents/:id` | Yes | Get agent |
| GET | `/api/agents/:id/tasks` | Yes | Agent tasks |
| GET | `/api/tasks` | Yes | List tasks |
| GET | `/api/tasks/:id` | Yes | Get task |
| POST | `/api/tasks` | Yes | Create task |
| PATCH | `/api/tasks/:id` | Yes | Update task |

### Documents

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/documents` | Yes | List documents |
| GET | `/api/documents/:id` | Yes | Get document |

## Architecture

```
src/
  config/       — App configuration, database, logger
  models/       — Mongoose schemas (10 models)
  controllers/  — Request handlers
  routes/       — Express route definitions
  middleware/    — Auth, validation, rate limiting, error handling
  agents/       — Agent system
    shared/     — BaseAgent, tools
    manager/    — Orchestrator agent
    finance/    — Financial agent
    attendance/ — Attendance agent
    rating/     — Rating/coins agent
    education/  — Education agent
    notification/ — Notification agent
  ai/           — AI provider abstraction
  telegram/     — Telegram bot integration
  pdf/          — PDF processing
  sockets/      — Socket.IO realtime
  utils/        — Helpers, pagination, errors
  tests/        — Jest tests
```

## Agent System

### Agents

| Agent | Emoji | Role |
|---|---|---|
| Manager | 👑 | Orchestrator, coordinates all agents |
| Finance | 💰 | Financial transactions and reports |
| Attendance | 📚 | Student attendance tracking |
| Rating | 🏆 | Coins, rankings, rewards |
| Education | 🎓 | Academic performance analysis |
| Notification | 🔔 | System notifications |

### Agent Interface

Each agent implements:
- `id` — Unique identifier
- `name` — Display name
- `role` — Description
- `emoji` — Telegram icon
- `systemPrompt` — AI instructions
- `canHandle(intent)` — Intent matching
- `executeTask(task)` — Task execution
- `communicate()` — Inter-agent messaging
- `formatTelegramMessage()` — Telegram output

### Task Flow

1. User sends message in Telegram group
2. Bot receives message, identifies mentions
3. Manager Agent processes the command
4. Manager creates subtasks for relevant agents
5. Agents execute their tasks
6. Results flow back through Manager
7. Final response sent to Telegram group
8. All activity tracked in MongoDB
9. Realtime events emitted via Socket.IO

## PDF Workflow

1. User uploads PDF to Telegram group
2. Bot downloads PDF (size-validated)
3. PDF text extracted via `pdf-parse`
4. Document metadata stored in MongoDB
5. Manager Agent receives the document
6. Manager delegates analysis to agents:
   - Attendance Agent → attendance data
   - Rating Agent → scores/coins
   - Education Agent → academic data
7. Agents return analysis results
8. Manager compiles final report
9. Report sent to Telegram group

## Security

- All secrets via environment variables
- JWT authentication for dashboard APIs
- Rate limiting on all endpoints
- Telegram admin commands restricted by numeric user ID
- PDF file size limits and MIME type validation
- No secrets in logs
- No filesystem paths exposed publicly
- Socket.IO authentication required
- Input validation with Zod schemas

## Socket.IO Events

Connect with authentication token:
```javascript
const socket = io("http://localhost:3000", {
  auth: { token: "your-jwt-token" }
});
```

Events:
- `agent:message` — Agent communication
- `agent:status` — Agent status change
- `task:created` — New task
- `task:updated` — Task updated
- `task:completed` — Task completed
- `student:updated` — Student updated
- `attendance:updated` — Attendance updated
- `rating:updated` — Rating updated
- `finance:updated` — Finance updated
- `document:uploaded` — Document uploaded
- `document:processed` — Document processed
- `notification:new` — New notification
