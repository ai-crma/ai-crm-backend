const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

export function toTashkentString(date: Date): string {
  const tashkentMs = date.getTime() + TASHKENT_OFFSET_MS;
  return new Date(tashkentMs).toISOString().replace("T", " ").replace(/\.\d{3}Z/, "");
}

export function toTashkentDate(date: Date): Date {
  return new Date(date.getTime() + TASHKENT_OFFSET_MS);
}

export function tashkentNow(): Date {
  return toTashkentDate(new Date());
}

export function tashkentHour(): number {
  return tashkentNow().getUTCHours();
}

export function tashkentMinute(): number {
  return tashkentNow().getUTCMinutes();
}

export function formatTashkentDateTime(date: Date): string {
  const d = toTashkentDate(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hour = String(d.getUTCHours()).padStart(2, "0");
  const minute = String(d.getUTCMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute} (Toshkent)`;
}

export function tashkentDayOfWeek(): number {
  return tashkentNow().getUTCDay();
}

export function parseRelativeTime(input: string, referenceDate?: Date): Date | null {
  const now = referenceDate || new Date();
  const lower = input.toLowerCase().trim();

  const minutesMatch = lower.match(/(\d+)\s*(daqiqa|minut|минут)/);
  if (minutesMatch) {
    const minutes = parseInt(minutesMatch[1], 10);
    return new Date(now.getTime() + minutes * 60 * 1000);
  }

  const hoursMatch = lower.match(/(\d+)\s*(soat|chas|час)/);
  if (hoursMatch) {
    const hours = parseInt(hoursMatch[1], 10);
    return new Date(now.getTime() + hours * 60 * 60 * 1000);
  }

  const daysMatch = lower.match(/(\d+)\s*(kun|день|дней)/);
  if (daysMatch) {
    const days = parseInt(daysMatch[1], 10);
    return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  }

  return null;
}

const DAY_NAMES_UZ: Record<string, number> = {
  dushanba: 1, seshanba: 2, chorshanba: 3, payshanba: 4,
  juma: 5, shanba: 6, yakshanba: 0,
};

const DAY_NAMES_RU: Record<string, number> = {
  понедельник: 1, вторник: 2, среда: 3, четверг: 4,
  пятница: 5, суббота: 6, воскресенье: 0,
};

function getNextWeekday(targetDay: number, now: Date): Date {
  const tashkent = toTashkentDate(now);
  const currentDay = tashkent.getUTCDay();
  let daysAhead = targetDay - currentDay;
  if (daysAhead <= 0) daysAhead += 7;
  const result = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  return result;
}

export function parseTimeExpression(
  input: string,
  referenceDate?: Date
): { date: Date; display: string } | null {
  const now = referenceDate || new Date();
  const lower = input.toLowerCase().trim();

  const timeMatch = lower.match(/(\d{1,2})[:\s.](\d{2})/);
  const hour = timeMatch ? parseInt(timeMatch[1], 10) : null;
  const minute = timeMatch ? parseInt(timeMatch[2], 10) : 0;

  if (hour !== null && (hour < 0 || hour > 23 || minute < 0 || minute > 59)) {
    return null;
  }

  let baseDate = new Date(now.getTime());

  if (lower.includes("ertaga") || lower.includes("завтра") || lower.includes("tomorrow")) {
    baseDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  } else if (lower.includes("bugun") || lower.includes("сегодня") || lower.includes("today")) {
    baseDate = new Date(now.getTime());
  } else {
    for (const [name, dayNum] of Object.entries(DAY_NAMES_UZ)) {
      if (lower.includes(name)) {
        baseDate = getNextWeekday(dayNum, now);
        break;
      }
    }
    for (const [name, dayNum] of Object.entries(DAY_NAMES_RU)) {
      if (lower.includes(name)) {
        baseDate = getNextWeekday(dayNum, now);
        break;
      }
    }
  }

  const relative = parseRelativeTime(input, now);
  if (relative && hour === null) {
    return {
      date: relative,
      display: formatTashkentDateTime(relative),
    };
  }

  if (hour !== null) {
    const tashkentBase = toTashkentDate(baseDate);
    tashkentBase.setUTCHours(hour, minute, 0, 0);
    const resultUTC = new Date(tashkentBase.getTime() - TASHKENT_OFFSET_MS);

    if (resultUTC.getTime() <= now.getTime()) {
      if (!lower.includes("ertaga") && !lower.includes("завтра") && !lower.includes("tomorrow")) {
        resultUTC.setDate(resultUTC.getDate() + 1);
      }
    }

    return {
      date: resultUTC,
      display: formatTashkentDateTime(resultUTC),
    };
  }

  return null;
}
