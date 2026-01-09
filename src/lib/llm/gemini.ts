import type { LLMProvider } from "./interface";

export class GeminiProvider implements LLMProvider {
	constructor(
		private apiKey: string,
		private model: string = "gemini-1.5-flash",
	) {}

	async streamSummary(
		transcript: string,
		onChunk: (chunk: string) => void,
	): Promise<string> {
		const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:streamGenerateContent?alt=sse&key=${this.apiKey}`;

		const response = await fetch(url, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				contents: [
					{
						parts: [
							{
								text: `以下のYouTube動画のトランスクリプトを読み、内容を簡潔に（要点3つ程度で）要約してください。

## 制約事項:
- 言語: 日本語
- フォーマット: Markdown形式
- 挨拶や説明（「承知しました」「要約します」等）は厳禁です
- 直ちに要約内容から書き始めてください
- もし内容とタイトルが著しく乖離している（釣りタイトル）場合は、要約の最後にその旨を指摘してください

## トランスクリプト:
${transcript}`,
							},
						],
					},
				],
			}),
		});

		if (!response.ok) {
			const error = await response.json();
			throw new Error(error.error?.message || "Gemini API error");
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
					try {
						const json = JSON.parse(line.slice(6));
						const content = json.candidates[0].content.parts[0].text || "";
						if (content) {
							fullText += content;
							onChunk(content);
						}
					} catch (_e) {
						// Ignore parse errors
					}
				}
			}
		}

		return fullText;
	}
}
