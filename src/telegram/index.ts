import { Telegraf, Context } from "telegraf";
import { config } from "../config";
import { createLogger } from "../config/logger";
import { Student } from "../models/Student";
import { Task } from "../models/Task";
import { Activity } from "../models/Activity";
import { getAgentByMention, dispatchTask, processMessage, getAgent, routeMessage, classifyIntent } from "../agents";
import { processPDF, downloadTelegramDocument } from "../pdf";
import { transcribeAudio } from "../stt";
import { getIO } from "../sockets";

const log = createLogger("TELEGRAM");
let bot: Telegraf | null = null;

const LINE = "━━━━━━━━━━━━━━━━━━━━";

function extractMentions(text: string): string[] {
  const mentionRegex = /@(\w+)/g;
  const mentions: string[] = [];
  let match;
  while ((match = mentionRegex.exec(text)) !== null) {
    const mention = match[1].toLowerCase();
    const knownAgents = ["manager", "finance", "attendance", "rating", "education", "notification"];
    if (knownAgents.includes(mention)) {
      mentions.push(mention);
    }
  }
  return mentions;
}

function cleanMessage(text: string): string {
  return text.replace(/@\w+/g, "").trim();
}

async function downloadTelegramFile(fileId: string, botToken: string): Promise<Buffer> {
  const fileUrl = `https://api.telegram.org/file/bot${botToken}/getFile`;
  const response = await fetch(`${fileUrl}?file_id=${fileId}`);
  const data = (await response.json()) as { ok: boolean; result?: { file_path: string } };

  if (!data.ok || !data.result) {
    throw new Error("Failed to get file from Telegram");
  }

  const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${data.result.file_path}`;
  const fileResponse = await fetch(downloadUrl);
  const arrayBuffer = await fileResponse.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function processUserMessage(
  ctx: Context,
  text: string,
  source: "text" | "voice" = "text"
): Promise<void> {
  if (!ctx.from) return;

  await ensureStudent(ctx);

  const mentions = extractMentions(text);
  const senderName = ctx.from.first_name || ctx.from.username || "Unknown";
  const username = ctx.from.username;
  const userId = ctx.from.id;

  log.info(`Message from ${senderName} (${userId}) [${source}]: ${text}`);

  await Activity.create({
    action: source === "voice" ? "telegram_voice_message" : "telegram_message",
    entity: "Telegram",
    description: `${source === "voice" ? "Voice" : "Message"} from ${senderName}: ${text.substring(0, 100)}`,
  });

  try {
    const cleanText = cleanMessage(text);

    if (mentions.length === 0 && !text.startsWith("/")) {
      const intent = classifyIntent(text);
      log.info(`[ROUTER] Intent detected: ${intent}`);
      log.info(`[ROUTER] Routing request to ${intent.toUpperCase()}`);
      const response = await routeMessage(text, userId, username, senderName);
      await ctx.reply(response, { parse_mode: "HTML" });
      getIO()?.emit("agent:message", { mentions: [intent], command: text, sender: senderName });
      return;
    }

      const responses = await processMessage(
        mentions,
        cleanText || text,
        userId,
        senderName,
        username
      );

    for (const response of responses) {
      await ctx.reply(response, { parse_mode: "HTML" });
    }

    getIO()?.emit("agent:message", { mentions, command: cleanText, sender: senderName });
  } catch (error) {
    log.error("Message processing error", error);
    await ctx.reply(
      `<b>XATO</b>\n${LINE}\nXoji, hozir bu vazifani bajarishda texnik muammo yuz berdi. Birozdan keyin qayta urinib ko'ring.`,
      { parse_mode: "HTML" }
    );
  }
}

async function ensureStudent(ctx: Context): Promise<void> {
  if (!ctx.from) return;
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const firstName = ctx.from.first_name;

  const existing = await Student.findOne({ telegramUserId: userId });
  if (!existing) {
    await Student.create({
      name: firstName || username || `User_${userId}`,
      telegramUserId: userId,
      username,
      groupId: "default",
    });
    log.info(`Auto-registered student: ${firstName} (${userId})`);
  }
}

export function initTelegramBot(): Telegraf | null {
  if (!config.telegram.botToken) {
    log.warn("TELEGRAM_BOT_TOKEN not set, Telegram bot disabled");
    return null;
  }

  bot = new Telegraf(config.telegram.botToken);

  bot.start((ctx) => {
    const name = ctx.from?.first_name || "Xoji";
    ctx.reply(
      `<b>Multi-Agent AI System</b>\n${LINE}\n` +
      `Assalomu alaykum, <b>${name}</b>!\n\n` +
      `Menga tabiiy tarzda yozing. Men har qanday tilda javob bera olaman.\n\n` +
      `<b>Agentlar:</b>\n` +
      `<code>@manager</code> — Umumiy yordam, hisobotlar\n` +
      `<code>@attendance</code> — Davomat\n` +
      `<code>@rating</code> — Reyting va coinlar\n` +
      `<code>@finance</code> — Moliya\n` +
      `<code>@education</code> — Ta'lim\n` +
      `<code>@notification</code> — Xabarlar\n\n` +
      `<b>Buyruqlar:</b>\n` +
      `/clear <code>&lt;agent&gt;</code> — Suhbat tarixini tozalash\n` +
      `/agents — Barcha agentlar ro'yxati`,
      { parse_mode: "HTML" }
    );
  });

  bot.command("clear", async (ctx) => {
    const args = ctx.message.text.split(" ");
    const agentId = args[1]?.toLowerCase();

    if (!agentId) {
      await ctx.reply(
        `<b>FOYDALANISH:</b>\n<code>/clear &lt;agent&gt;</code>\n\nMasalan: <code>/clear attendance</code>`,
        { parse_mode: "HTML" }
      );
      return;
    }

    const agent = getAgent(agentId);
    if (!agent) {
      await ctx.reply(`Noma'lum agent: ${agentId}\nMavjud agentlar: manager, finance, attendance, rating, education, notification`);
      return;
    }

    await agent.clearConversationHistory(ctx.from.id);
    await ctx.reply(`${agent.displayName} bilan suhbat tarixi tozalandi.`);
  });

  bot.command("agents", async (ctx) => {
    ctx.reply(
      `<b>Agentlar ro'yxati</b>\n${LINE}\n\n` +
      `<code>@manager</code> — Umumiy yordam, hisobotlar, agentlarni boshqarish\n` +
      `<code>@attendance</code> — Davomat tracking, hisobotlar\n` +
      `<code>@rating</code> — Coinlar, reting, leaderboard\n` +
      `<code>@finance</code> — Moliya, balans, xarajatlar\n` +
      `<code>@education</code> — Baholar, academic tahlil\n` +
      `<code>@notification</code> — Xabarlar, ogohlantirishlar`,
      { parse_mode: "HTML" }
    );
  });

  bot.on("document", async (ctx) => {
    const document = ctx.message.document;
    if (!document) return;

    if (document.mime_type !== "application/pdf") {
      ctx.reply("Faqat PDF fayllar qo'llab-quvvatlanadi.");
      return;
    }

    const maxSize = config.pdf.maxSizeMb * 1024 * 1024;
    if (document.file_size && document.file_size > maxSize) {
      ctx.reply(`Fayl haddan tashqari katta. Maksimal hajm: ${config.pdf.maxSizeMb}MB`);
      return;
    }

    try {
      await ctx.reply("PDF qabul qilindi. Qayta ishlanmoqda...");

      const fileName = document.file_name || "document.pdf";
      const mimeType = document.mime_type || "application/pdf";
      const caption = "caption" in ctx.message ? ctx.message.caption : undefined;

      const buffer = await downloadTelegramDocument(document.file_id, fileName, config.telegram.botToken);
      const result = await processPDF(buffer, fileName, mimeType, ctx.from?.username);

      await ctx.reply(`PDF tayyor: ${fileName}\nSahifalar: ${result.pageCount}`);

      const mentions = caption ? extractMentions(caption) : [];
      const senderName = ctx.from?.first_name || ctx.from?.username || "Unknown";
      const extractedText = result.text.substring(0, 4000);

      if (mentions.length > 0) {
        for (const mention of mentions) {
          const agent = getAgentByMention(mention);
          if (agent) {
            const response = await agent.handleMessage(
              `Bu PDF faylni tahlil qil: "${fileName}". Kerakli ma'lumotlarni chiqar. Fayl matni: ${extractedText}`,
              ctx.from.id,
              ctx.from?.username,
              senderName
            );
            await ctx.reply(response, { parse_mode: "HTML" });
          }
        }
      } else {
        const task = await Task.create({
          title: `Analyze PDF: ${fileName}`,
          description: `Analyze uploaded PDF document`,
          createdBy: "telegram",
          assignedAgent: "manager",
          input: {
            action: "analyze_pdf",
            documentId: result.document._id.toString(),
            extractedText,
            fileName,
          },
          status: "pending",
        });

        await dispatchTask(task);

        const agentMentions = ["attendance", "rating", "education"];
        for (const agentId of agentMentions) {
          const subtask = await Task.findOne({ parentTaskId: task._id, assignedAgent: agentId });
          if (subtask) {
            const agent = getAgentByMention(agentId);
            if (agent) {
              const subResult = await agent.executeTask(subtask);
              await ctx.reply(agent.formatTelegramMessage(subResult), { parse_mode: "HTML" });
            }
          }
        }
      }

      await Activity.create({
        action: "pdf_analyzed",
        entity: "Document",
        entityId: result.document._id,
        description: `PDF analyzed: ${fileName}`,
      });

      getIO()?.emit("document:processed", { documentId: result.document._id, fileName: document.file_name });
    } catch (error) {
      log.error("PDF processing error", error);
      await ctx.reply(`PDF qayta ishlashda xatolik: ${(error as Error).message}`);
    }
  });

  bot.on("voice", async (ctx) => {
    const voice = ctx.message.voice;
    if (!voice) return;

    const fileId = voice.file_id;
    const duration = voice.duration;

    log.info(`[TELEGRAM] Voice message received (duration: ${duration}s)`);

    try {
      await ctx.reply("Ovozli xabar qabul qilindi. Qayta ishlanmoqda...");

      const audioBuffer = await downloadTelegramFile(fileId, config.telegram.botToken);

      const transcribedText = await transcribeAudio(audioBuffer, `voice-${fileId}.ogg`);

      await processUserMessage(ctx, transcribedText, "voice");
    } catch (error) {
      log.error("Voice message processing error", error);
      await ctx.reply(
        "Ovozli xabarni tushuna olmadim. Iltimos, yana bir marta yuboring."
      );
    }
  });

  bot.on("text", async (ctx) => {
    const text = ctx.message.text;
    if (!text) return;

    await processUserMessage(ctx, text, "text");
  });

  bot.launch().then(() => {
    log.info("Telegram bot started");
  }).catch((error) => {
    log.error("Telegram bot failed to start", error);
  });

  process.once("SIGINT", () => bot?.stop("SIGINT"));
  process.once("SIGTERM", () => bot?.stop("SIGTERM"));

  return bot;
}

export function getBot(): Telegraf | null {
  return bot;
}
