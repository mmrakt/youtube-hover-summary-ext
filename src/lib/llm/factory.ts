import { GeminiProvider } from "./gemini";
import type { LLMProvider, LLMSettings } from "./interface";
import { OpenAIProvider } from "./openai";

export function createLLMProvider(settings: LLMSettings): LLMProvider {
	switch (settings.type) {
		case "openai":
			if (!settings.openaiKey) {
				throw new Error("OpenAI API Key is not set.");
			}
			return new OpenAIProvider(settings.openaiKey);
		case "gemini":
			if (!settings.geminiKey) {
				throw new Error("Gemini API Key is not set.");
			}
			return new GeminiProvider(settings.geminiKey, settings.geminiModel);
		default:
			throw new Error(`Unsupported LLM type: ${settings.type}`);
	}
}
