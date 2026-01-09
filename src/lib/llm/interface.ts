export interface LLMProvider {
	/**
	 * Generates a summary of the transcript and streams it chunk by chunk.
	 */
	streamSummary(
		transcript: string,
		onChunk: (chunk: string) => void,
	): Promise<string>;
}

export type LLMType = "openai" | "gemini";

export interface LLMSettings {
	type: LLMType;
	openaiKey?: string;
	geminiKey?: string;
	geminiModel?: string;
}
