import OpenAI from "openai";
import { ChatCompletionMessageParam, ChatCompletionTool, ChatCompletionToolChoiceOption } from "openai/resources/chat/completions";
import { config } from "../config";
import { createLogger } from "../config/logger";

const log = createLogger("AI");

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AICompletionOptions {
  systemPrompt: string;
  userMessage: string;
  temperature?: number;
  maxTokens?: number;
  tools?: ToolDefinition[];
  toolChoice?: ChatCompletionToolChoiceOption;
  conversationHistory?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface AIResponse {
  content: string;
  toolCalls: ToolCall[];
  finishReason: string;
}

export interface AIProvider {
  complete(options: AICompletionOptions): Promise<AIResponse>;
  completeSimple(options: Omit<AICompletionOptions, "tools" | "toolChoice">): Promise<string>;
  continueWithToolResults(
    options: AICompletionOptions,
    toolResults: Array<{ toolCallId: string; content: string }>,
    executor: (toolName: string, args: Record<string, unknown>) => Promise<string>
  ): Promise<AIResponse>;
}

export class OpenAIProvider implements AIProvider {
  private client: OpenAI | null = null;

  constructor() {
    if (!config.ai.enabled) {
      log.info("AI is disabled (AI_ENABLED=false)");
      return;
    }
    if (!config.ai.apiKey) {
      log.warn("AI enabled but no API key provided");
      return;
    }
    this.client = new OpenAI({
      apiKey: config.ai.apiKey,
      baseURL: config.ai.baseUrl,
    });
    log.info(`OpenAI provider initialized with model: ${config.ai.model}`);
  }

  async complete(options: AICompletionOptions): Promise<AIResponse> {
    if (!this.client) {
      throw new Error("AI provider not initialized. Check AI_ENABLED and OPENAI_API_KEY.");
    }

    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: options.systemPrompt },
    ];

    if (options.conversationHistory) {
      for (const msg of options.conversationHistory) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: "user", content: options.userMessage });

    const tools: ChatCompletionTool[] | undefined = options.tools?.map((t) => ({
      type: "function" as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const response = await this.client.chat.completions.create({
      model: config.ai.model,
      messages,
      tools,
      tool_choice: options.toolChoice ?? (tools && tools.length > 0 ? "auto" : undefined),
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 2000,
    });

    const choice = response.choices[0];
    if (!choice) {
      throw new Error("No response from AI");
    }

    const message = choice.message;
    const toolCalls: ToolCall[] = [];

    if (message.tool_calls) {
      for (const tc of message.tool_calls) {
        if (tc.type === "function") {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments);
          } catch {
            parsedArgs = { raw: tc.function.arguments };
          }
          toolCalls.push({
            id: tc.id,
            name: tc.function.name,
            arguments: parsedArgs,
          });
        }
      }
    }

    return {
      content: message.content || "",
      toolCalls,
      finishReason: choice.finish_reason || "stop",
    };
  }

  async completeSimple(options: Omit<AICompletionOptions, "tools" | "toolChoice">): Promise<string> {
    const result = await this.complete(options);
    return result.content;
  }

  async continueWithToolResults(
    options: AICompletionOptions,
    toolResults: Array<{ toolCallId: string; content: string }>,
    executor: (toolName: string, args: Record<string, unknown>) => Promise<string>
  ): Promise<AIResponse> {
    if (!this.client) {
      throw new Error("AI provider not initialized.");
    }

    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: options.systemPrompt },
    ];

    if (options.conversationHistory) {
      for (const msg of options.conversationHistory) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: "user", content: options.userMessage });

    const tools: ChatCompletionTool[] | undefined = options.tools?.map((t) => ({
      type: "function" as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const response = await this.client.chat.completions.create({
      model: config.ai.model,
      messages,
      tools,
      tool_choice: "auto",
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 2000,
    });

    let choice = response.choices[0];
    if (!choice) throw new Error("No response from AI");

    let allToolCalls = choice.message.tool_calls || [];
    const allMessages: ChatCompletionMessageParam[] = [...messages, choice.message];

    while (allToolCalls.length > 0) {
      for (const tc of allToolCalls) {
        if (tc.type === "function") {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments);
          } catch {
            parsedArgs = { raw: tc.function.arguments };
          }

          const result = await executor(tc.function.name, parsedArgs);
          allMessages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: result,
          });
        }
      }

      const nextResponse = await this.client.chat.completions.create({
        model: config.ai.model,
        messages: allMessages,
        tools,
        tool_choice: "auto",
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 2000,
      });

      choice = nextResponse.choices[0];
      if (!choice) break;

      allMessages.push(choice.message);
      allToolCalls = choice.message.tool_calls || [];

      if (choice.finish_reason === "stop" || !choice.message.tool_calls) {
        break;
      }
    }

    const finalMessage = allMessages[allMessages.length - 1];
    const finalContent = finalMessage && "content" in finalMessage ? (finalMessage.content as string) || "" : "";

    return {
      content: finalContent,
      toolCalls: [],
      finishReason: choice?.finish_reason || "stop",
    };
  }
}

let providerInstance: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (!providerInstance) {
    providerInstance = new OpenAIProvider();
  }
  return providerInstance;
}
