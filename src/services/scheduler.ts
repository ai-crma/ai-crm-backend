import cron from "node-cron";
import { Reminder } from "../models/Reminder";
import { getBot } from "../telegram";
import { createLogger } from "../config/logger";

const log = createLogger("SCHEDULER");

const LINE = "━━━━━━━━━━━━━━━━━━━━";

let schedulerRunning = false;

export function startScheduler(): void {
  if (schedulerRunning) return;
  schedulerRunning = true;

  log.info("Scheduler started — checking reminders every 30 seconds");

  cron.schedule("* * * * *", async () => {
    try {
      await processDueReminders();
    } catch (error) {
      log.error("Scheduler tick error", error);
    }
  });

  processDueReminders().catch((err) => log.error("Initial reminder check failed", err));
}

async function processDueReminders(): Promise<void> {
  const now = new Date();
  const dueReminders = await Reminder.find({
    status: "pending",
    scheduledAtUTC: { $lte: now },
  }).limit(20);

  if (dueReminders.length === 0) return;

  log.info(`Found ${dueReminders.length} due reminder(s)`);

  const bot = getBot();

  for (const reminder of dueReminders) {
    try {
      if (!bot) {
        throw new Error("Telegram bot not available");
      }

      const text =
        `<b>ESLATMA</b>\n${LINE}\n` +
        `${reminder.message}\n\n` +
        `_Vaqt: ${reminder.scheduledAtTashkent} (Toshkent)_`;

      await bot.telegram.sendMessage(reminder.targetUserId, text, { parse_mode: "HTML" });

      reminder.status = "delivered";
      reminder.deliveredAt = new Date();
      await reminder.save();

      log.info(`Reminder delivered to ${reminder.targetUserId} (${reminder.targetUsername || "unknown"})`);
    } catch (error) {
      reminder.retryCount += 1;
      reminder.lastError = (error as Error).message;
      if (reminder.retryCount >= 3) {
        reminder.status = "failed";
        log.error(`Reminder permanently failed after 3 retries: ${reminder.message}`, error);
      } else {
        log.warn(`Reminder delivery failed (retry ${reminder.retryCount}/3): ${reminder.message}`, error);
      }
      await reminder.save();
    }
  }
}

export { processDueReminders };
