import type { LLMProvider } from "./interface";

export class OpenAIProvider implements LLMProvider {
	constructor(private apiKey: string) {}

	async streamSummary(
		transcript: string,
		onChunk: (chunk: string) => void,
	): Promise<string> {
		const response = await fetch("https://api.openai.com/v1/chat/completions", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${this.apiKey}`,
			},
			body: JSON.stringify({
				model: "gpt-4o-mini",
				messages: [
					{
						role: "system",
						content:
							"あなたはYouTube動画の要約専門AIです。提供されたトランスクリプトから内容を要点3つ程度で、日本語のMarkdown形式で要約してください。挨拶や『承知いたしました』等の前置説明は一切排し、直ちに要約内容から開始してください。釣りタイトルの場合は最後にその旨を指摘してください。",
					},
					{
						role: "user",
						content: transcript,
					},
				],
				stream: true,
			}),
		});

		if (!response.ok) {
			const error = await response.json();
			throw new Error(error.error?.message || "OpenAI API error");
		}

		const reader = response.body?.getReader();
		if (!reader) throw new Error("Failed to get reader");

		const decoder = new TextDecoder();
		let fullText = "";

		while (true) {
			const { done, value } = await reader.read();
			if (done) break;

			const chunk = decoder.decode(value);
			const lines = chunk.split("\n");

			for (const line of lines) {
				if (line.startsWith("data: ")) {
					const data = line.slice(6);
					if (data === "[DONE]") break;

					try {
						const json = JSON.parse(data);
						const content = json.choices[0].delta?.content || "";
						if (content) {
							fullText += content;
							onChunk(content);
						}
					} catch (_e) {
						// Ignore parse errors for incomplete chunks
					}
				}
			}
		}

		return fullText;
	}
}
