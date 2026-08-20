import { getAgent, managerAgent } from "./index";
import { config } from "../config";
import { getAIProvider } from "../ai/provider";
import { createLogger } from "../config/logger";

const log = createLogger("ROUTER");

export type AgentId =
  | "finance"
  | "attendance"
  | "rating"
  | "education"
  | "notification"
  | "manager";

interface IntentPattern {
  patterns: RegExp[];
  agent: AgentId;
  label: string;
}

const INTENT_PATTERNS: IntentPattern[] = [
  {
    agent: "notification",
    label: "notification/reminder",
    patterns: [
      /eslat\s*(ma)?/i,
      /eshlatma/i,
      /remind/i,
      /reminder/i,
      /notify/i,
      /notification/i,
      /xabar\s*ber/i,
      /xabar\s*yubor/i,
      /xabar\s*ber/i,
      /keyin\s*(yoz|ber|eslat|xabar)/i,
      /minut\s*(dan|o'?tgach|keyin)\s*(.*\s*)?(yoz|ber|eslat|xabar)/i,
      /daqiqa\s*(dan|o'?tgach|keyin)\s*(.*\s*)?(yoz|ber|eslat|xabar)/i,
      /\d+\s*(minut|daqiq|dakika|minute|min)\s*(dan|o'?tgach|keyin)/i,
      /soat\s*\d+\s*(da|dan)/i,
      /ertaga\s*(soat\s*\d+|kechasi|tongi)/i,
      /bugun\s*soat\s*\d+/i,
      /\d+\s*(soat|hour)\s*(dan|o'?tgach|keyin)/i,
      /birozdan\s*keyin/i,
      /keyinroq/i,
      /keyinchalik/i,
      /tez\s*roq/i,
      /yoz\s*vor/i,
      /ber\s*vor/i,
      /yozib\s*qo/i,
      /xabar\s*ber\s*vor/i,
    ],
  },
  {
    agent: "finance",
    label: "finance/money",
    patterns: [
      /pul/i,
      /foyda/i,
      /foyda\s*(qildik|oldik|bor|yoq|tushdi|qancha)/i,
      /daromad/i,
      /daromad\s*(qancha|bor|nechchi)/i,
      /xarajat/i,
      /moliya/i,
      /moliyaviy/i,
      /balans/i,
      /balance/i,
      /income/i,
      /expense/i,
      /transaction/i,
      /tranzaksiya/i,
      /to[']?lov/i,
      /to[']?lash/i,
      /qarz/i,
      /kassa/i,
      /budget/i,
      /byudjet/i,
      /money/i,
      /cash/i,
      /kirim/i,
      /chiqim/i,
      /oylik\s*(daromad|xarajat|hisobot)/i,
      /hisobot.*moliya/i,
      /moliya.*hisobot/i,
      /necha\s*pul/i,
      /qancha\s*pul/i,
      /pul\s*tushdi/i,
      /pul\s*qancha/i,
    ],
  },
  {
    agent: "attendance",
    label: "attendance/davomat",
    patterns: [
      /davomat/i,
      /attendance/i,
      /keldi/i,
      /kelmadi/i,
      /present/i,
      /absent/i,
      /late/i,
      /excused/i,
      /darsga\s*kelmadi/i,
      /darsga\s*keldimi/i,
      /kelmadimi/i,
      /keldimi/i,
      /necha\s*nafar\s*keldi/i,
      /necha\s*nafar\s*kelmadi/i,
      /foiz.*davomat/i,
      /davomat.*foiz/i,
      /mark\s*attendance/i,
      /roll\s*call/i,
      /check\s*in/i,
      /kirish.*chiqish/i,
    ],
  },
  {
    agent: "rating",
    label: "rating/coins",
    patterns: [
      /reyting/i,
      /reting/i,
      /rating/i,
      /coin/i,
      /coins/i,
      /coinlar/i,
      /ranking/i,
      /leaderboard/i,
      /eng\s*yaxshi/i,
      /eng\s*yuqori/i,
      /eng\s*past/i,
      /top\s*student/i,
      /top\s*\d/i,
      /reward/i,
      /mukofot/i,
      /jazo/i,
      /penalty/i,
      /coin\s*(qo[']?sh|ol|yech|ber)/i,
      /nechanchi\s*o[']?rinda/i,
      /nechinchi\s*o[']?rinda/i,
      /qaysi\s*o[']?rinda/i,
      /yaxshi\s*o[']?quvchi/i,
      /past\s*baho/i,
      /eng\s*past\s*baho/i,
    ],
  },
  {
    agent: "education",
    label: "education/dars",
    patterns: [
      /dars/i,
      /darslar/i,
      /kurs/i,
      /kurslar/i,
      /ta[']?lim/i,
      /baho/i,
      /baholar/i,
      /score/i,
      /education/i,
      /academic/i,
      /mentor/i,
      /guruh/i,
      /jadval/i,
      /schedule/i,
      /lesson/i,
      /lessons/i,
      /course/i,
      /courses/i,
      /subject/i,
      /topic/i,
      /topics/i,
      /talaba/i,
      /o[']?quvchi.*baho/i,
      /baho.*o[']?quvchi/i,
      /progress/i,
      /performance/i,
      /weak/i,
      /kuchsiz/i,
      /talim/i,
      /o[']?quv\s*jadval/i,
      /dars\s*jadval/i,
      /bugun\s*qanday\s*dars/i,
      /qaysi\s*dars/i,
      /qanday\s*dars/i,
    ],
  },
];

const GREETING_PATTERNS: RegExp[] = [
  /^(salom|hello|hi|hey|assalomu\s*alaykum|alaykum\s*assalom|yaxshimisiz|qanday\s*yuribsiz|qalaysan|qandaysan|nima\s*yangilik|yaxshimisan|morning|good\s*morning|good\s*evening|good\s*afternoon|tinchlik|savob|rahmat|tashakkur|okies|ok|thx|thanks|thank\s*you|eyw|ey)/i,
];

function isGreeting(message: string): boolean {
  const trimmed = message.trim().toLowerCase();
  return GREETING_PATTERNS.some((p) => p.test(trimmed)) && trimmed.length < 60;
}

export function classifyIntent(message: string): AgentId {
  const lower = message.toLowerCase().trim();

  if (isGreeting(lower)) {
    return "manager";
  }

  let bestMatch: AgentId = "manager";
  let bestScore = 0;

  for (const intent of INTENT_PATTERNS) {
    let score = 0;
    for (const pattern of intent.patterns) {
      if (pattern.test(lower)) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = intent.agent;
    }
  }

  return bestMatch;
}

async function classifyIntentWithLLM(message: string): Promise<AgentId | null> {
  if (!config.ai.enabled) return null;

  try {
    const provider = getAIProvider();
    const classificationPrompt = `You are an intent classifier for a multi-agent system. Classify the user message into exactly ONE of these categories:

- finance: Money, income, expenses, balance, transactions, budget, financial reports
- attendance: Student attendance, present/absent, who came/didn't come
- rating: Student rankings, coins, leaderboard, rewards, top students
- education: Lessons, courses, schedules, scores, grades, academic performance
- notification: Reminders, scheduled messages, alerts, "remind me", time-based tasks
- manager: General questions, greetings, unclear requests, multi-domain requests

User message: "${message}"

Respond with ONLY the category name (one word, lowercase). Nothing else.`;

    const result = await (provider as any).completeSimple({
      systemPrompt: "You are a precise intent classifier. Respond with only one word.",
      userMessage: classificationPrompt,
      temperature: 0,
      maxTokens: 10,
    });

    const cleaned = result.trim().toLowerCase();
    const validAgents: AgentId[] = ["finance", "attendance", "rating", "education", "notification", "manager"];

    if (validAgents.includes(cleaned as AgentId)) {
      return cleaned as AgentId;
    }
    return null;
  } catch (error) {
    log.error("LLM intent classification failed", error);
    return null;
  }
}

export async function routeMessage(
  message: string,
  userId: number,
  username?: string,
  senderName?: string
): Promise<string> {
  const keywordIntent = classifyIntent(message);

  log.info(`[ROUTER] Message: "${message.substring(0, 80)}"`);
  log.info(`[ROUTER] Keyword intent: ${keywordIntent}`);

  if (keywordIntent !== "manager") {
    log.info(`[ROUTER] Intent detected: ${keywordIntent}`);
    log.info(`[ROUTER] Routing request to ${keywordIntent.toUpperCase()}`);
    const agent = getAgent(keywordIntent);
    if (agent) {
      try {
        return await agent.handleMessage(message, userId, username, senderName);
      } catch (error) {
        log.error(`[ROUTER] Error from ${keywordIntent} agent, falling back to manager`, error);
        return managerAgent.handleMessage(message, userId, username, senderName);
      }
    }
  }

  if (keywordIntent === "manager") {
    const llmIntent = await classifyIntentWithLLM(message);
    if (llmIntent && llmIntent !== "manager") {
      log.info(`[ROUTER] LLM intent override: ${llmIntent}`);
      log.info(`[ROUTER] Routing request to ${llmIntent.toUpperCase()}`);
      const agent = getAgent(llmIntent);
      if (agent) {
        try {
          return await agent.handleMessage(message, userId, username, senderName);
        } catch (error) {
          log.error(`[ROUTER] Error from ${llmIntent} agent, falling back to manager`, error);
          return managerAgent.handleMessage(message, userId, username, senderName);
        }
      }
    }
  }

  log.info(`[ROUTER] Routing request to MANAGER (general/fallback)`);
  return managerAgent.handleMessage(message, userId, username, senderName);
}
