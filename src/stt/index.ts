import fs from "fs";
import path from "path";
import os from "os";
import OpenAI from "openai";
import { config } from "../config";
import { createLogger } from "../config/logger";

const log = createLogger("STT");

const TEMP_DIR = path.join(os.tmpdir(), "voice-msgs");
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

function getSTTClient(): OpenAI {
  return new OpenAI({
    apiKey: config.ai.apiKey,
    baseURL: config.ai.baseUrl,
  });
}

export async function transcribeAudio(audioBuffer: Buffer, filename: string): Promise<string> {
  const tempPath = path.join(TEMP_DIR, `${Date.now()}-${Math.random().toString(36).slice(2)}.ogg`);

  try {
    fs.writeFileSync(tempPath, audioBuffer);

    log.info("[STT] Starting transcription");

    const client = getSTTClient();
    const response = await client.audio.transcriptions.create({
      model: "whisper-large-v3-turbo" as any,
      file: new File([audioBuffer], filename, { type: "audio/ogg" }),
      language: "uz",
    } as any);

    const text = response.text?.trim() || "";

    if (!text) {
      log.warn("[STT] Transcription returned empty text");
      throw new Error("Transcription returned empty result");
    }

    log.info(`[STT] Transcription completed`);
    log.info(`[STT] Text: "${text}"`);

    return text;
  } finally {
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    } catch {
      // ignore cleanup errors
    }
  }
}
