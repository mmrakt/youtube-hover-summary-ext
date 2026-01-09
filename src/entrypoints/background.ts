import { storage } from "@wxt-dev/storage";
import { createLLMProvider } from "@/lib/llm/factory";
import type { LLMSettings } from "@/lib/llm/interface";
import { fetchTranscript } from "@/lib/youtube";

declare const chrome: any;

export default defineBackground(() => {
	// Setup Declarative Net Request rules to spoof headers
	// This fixes the 403 Forbidden error by making requests look like they come from YouTube
	chrome.declarativeNetRequest.updateDynamicRules(
		{
			removeRuleIds: [1], // Remove existing rules to avoid duplicates
			addRules: [
				{
					id: 1,
					priority: 1,
					action: {
						type: "modifyHeaders",
						requestHeaders: [
							{
								header: "Origin",
								operation: "set",
								value: "https://www.youtube.com",
							},
							{
								header: "Referer",
								operation: "set",
								value: "https://www.youtube.com/",
							},
						],
					},
					condition: {
						urlFilter: "youtubei/v1", // Target YouTube internal API
						resourceTypes: ["xmlhttprequest"],
					},
				},
			],
		},
		() => {
			if (chrome.runtime.lastError) {
				console.error(
					"[Background] DNR Rules Update Failed:",
					chrome.runtime.lastError,
				);
			} else {
				console.log("[Background] DNR Rules Updated Successfully");
			}
		},
	);

	chrome.runtime.onConnect.addListener((port) => {
		console.log("[Background] New connection attempt:", port.name);
		if (port.name !== "summary-stream") return;

		port.onMessage.addListener(async (msg: { videoId: string }) => {
			console.log("[Background] Received message on summary-stream:", msg);
			const { videoId } = msg;

			try {
				console.log("[Background] Received summary request for:", videoId);
				// 1. Check Cache
				const cacheKey = `local:summary:${videoId}` as const;
				const cached = await storage.getItem<string>(cacheKey);

				if (cached) {
					console.log("[Background] Cache hit for:", videoId);
					port.postMessage({ type: "CHUNK", text: cached });
					port.postMessage({ type: "DONE" });
					return;
				}

				// 2. Fetch Transcript
				console.log("[Background] Fetching transcript for:", videoId);
				port.postMessage({ type: "STATUS", text: "Fetching transcript..." });

				// Execute youtubei.js in the background script to avoid CSP issues
				const transcript = await fetchTranscript(videoId);

				if (!transcript) {
					throw new Error("Failed to fetch transcript (empty response).");
				}
				console.log(
					"[Background] Transcript fetched successfully via background script.",
				);

				// 3. Get LLM Settings
				const settings = await storage.getItem<LLMSettings>("local:settings");
				if (!settings) {
					console.error("[Background] LLM Settings not found.");
					throw new Error(
						"LLM Settings not found. Please set your API key in the options page.",
					);
				}

				// 4. Stream Summary
				console.log("[Background] Starting stream summary...");
				port.postMessage({ type: "STATUS", text: "AI Thinking..." });
				const provider = createLLMProvider(settings);

				const fullSummary = await provider.streamSummary(
					transcript,
					(chunk) => {
						port.postMessage({ type: "CHUNK", text: chunk });
					},
				);

				// 5. Save to Cache
				await storage.setItem(cacheKey, fullSummary);
				console.log("[Background] Summary saved to cache.");
				port.postMessage({ type: "DONE" });
			} catch (error) {
				console.error("[Background] error:", error);
				const message =
					error instanceof Error ? error.message : "Unknown error occurred.";
				port.postMessage({
					type: "ERROR",
					message: message,
				});
			}
		});
	});
});
