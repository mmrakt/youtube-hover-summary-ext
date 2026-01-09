import { Innertube, UniversalCache } from "youtubei.js";

export interface CaptionTrack {
	baseUrl: string;
	name: { simpleText: string };
	vssId: string;
	languageCode: string;
	isTranslatable: boolean;
}

/**
 * Fetches transcript for a given YouTube video ID.
 */
export async function fetchTranscript(videoId: string): Promise<string> {
	try {
		console.log(`[YouTube] Fetching video page: ${videoId}`);

		// In content scripts, browsers restrict setting certain headers (User-Agent, Referer, etc.)
		// and automatically include appropriate session cookies and origin headers.
		const commonHeaders: Record<string, string> = {
			Accept: "*/*",
			"Cache-Control": "no-cache",
		};

		const fetchOptions: RequestInit = {
			method: "GET",
			credentials: "include",
			headers: commonHeaders,
		};

		const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
		let html = "";

		// Optimization: If hovering the current video, use current page's HTML
		if (
			typeof window !== "undefined" &&
			window.location.href.includes(videoId)
		) {
			console.log("[YouTube] Using current page HTML for metadata.");
			html = document.documentElement.innerHTML;
		} else {
			const response = await fetch(videoUrl, fetchOptions);
			if (!response.ok)
				throw new Error(`Failed to fetch video page: ${response.statusText}`);
			html = await response.text();
		}

		// --- Strategy 1: InnerTube API (Via youtubei.js) ---
		try {
			console.log(
				"[YouTube] Attempting InnerTube API extraction (youtubei.js)...",
			);
			const innerTubeTranscript = await fetchTranscriptInnerTube(videoId);
			if (innerTubeTranscript) {
				console.log(
					`[YouTube] InnerTube Success: ${innerTubeTranscript.length} chars`,
				);
				return innerTubeTranscript;
			}
		} catch (e) {
			console.warn(
				"[YouTube] InnerTube API failed, falling back to timedtext...",
				e,
			);
		}

		// --- Strategy 2: TimedText API (Original method, keeping as fallback) ---
		console.log("[YouTube] Falling back to TimedText API tracks extraction...");
		const captionTracks = extractCaptionTracks(html);
		if (!captionTracks || captionTracks.length === 0) {
			console.warn(
				"[YouTube] No captions found in HTML. Snippet:",
				html.substring(0, 500),
			);
			throw new Error(
				"No captions found for this video. This video might not have transcripts enabled.",
			);
		}

		// Prefer English, then Japanese, then the first available
		const track =
			captionTracks.find((t) => t.languageCode === "en") ||
			captionTracks.find((t) => t.languageCode === "ja") ||
			captionTracks[0];

		console.log(
			`[YouTube] Selected track: ${track.languageCode} (${track.baseUrl})`,
		);

		// Specific options for the timedtext API
		const apiOptions: RequestInit = {
			...fetchOptions,
			headers: commonHeaders, // Browser handles Referer/Origin automatically
		};

		// Attempt to fetch as XML (default)
		let transcriptResponse = await fetch(track.baseUrl, apiOptions);
		console.log(
			`[YouTube] XML Fetch Status: ${transcriptResponse.status} ${transcriptResponse.statusText}`,
		);
		let content = await transcriptResponse.text();
		console.log(
			`[YouTube] Received raw XML content (${content?.length} chars)`,
		);

		// Fallback: If XML is empty or missing content, try JSON format
		if (!content || content.length < 10) {
			console.log(
				`[YouTube] XML transcript empty (len: ${content?.length}), trying JSON fallback (fmt=json3)...`,
			);
			// Ensure we don't double append ? or &
			const separator = track.baseUrl.includes("?") ? "&" : "?";
			const jsonUrl = `${track.baseUrl}${separator}fmt=json3`;

			transcriptResponse = await fetch(jsonUrl, apiOptions);
			console.log(
				`[YouTube] JSON Fetch Status: ${transcriptResponse.status} ${transcriptResponse.statusText}`,
			);
			content = await transcriptResponse.text();

			if (content && content.length > 10) {
				console.log(
					`[YouTube] Received transcript JSON (${content.length} chars)`,
				);
				const fullTranscript = parseTranscriptJson(content);
				console.log(
					`[YouTube] Parsed JSON transcript length: ${fullTranscript.length} chars`,
				);
				if (fullTranscript) return fullTranscript;
			}
		} else {
			console.log(
				`[YouTube] Received transcript XML (${content.length} chars)`,
			);
			const fullTranscript = parseTranscriptXml(content);
			console.log(
				`[YouTube] Parsed XML transcript length: ${fullTranscript.length} chars`,
			);
			if (fullTranscript) return fullTranscript;
		}

		// --- Strategy 3: Generic TimedText (No signature, sometimes works in browser context) ---
		try {
			console.log(
				"[YouTube] Strategy 3: Attempting generic TimedText fetch...",
			);
			const genericUrl = `https://www.youtube.com/api/timedtext?v=${videoId}&lang=ja&fmt=json3`;
			const genericResponse = await fetch(genericUrl, fetchOptions);
			if (genericResponse.ok) {
				const jsonContent = await genericResponse.text();
				if (jsonContent && jsonContent.length > 50) {
					const transcript = parseTranscriptJson(jsonContent);
					if (transcript) {
						console.log("[YouTube] Strategy 3 Success!");
						return transcript;
					}
				}
			}
		} catch (e) {
			console.warn("[YouTube] Strategy 3 failed.", e);
		}

		throw new Error(`Transcript extraction failed (all strategies exhausted).`);
	} catch (error) {
		console.error("[YouTube] Error fetching transcript:", error);
		throw error;
	}
}

async function fetchTranscriptInnerTube(
	videoId: string,
): Promise<string | null> {
	console.log(
		"[YouTube] fetchTranscriptInnerTube: Starting extraction using youtubei.js...",
	);

	try {
		// Fetch cookies to mimic the user's session and avoid 403 errors
		const cookies = await browser.cookies.getAll({ domain: "youtube.com" });
		const cookieString = cookies.map((c) => `${c.name}=${c.value}`).join("; ");

		console.log(
			`[YouTube] Retrieved ${cookies.length} cookies for youtubei.js auth.`,
		);

		const yt = await Innertube.create({
			cache: new UniversalCache(false),
			cookie: cookieString,
			fetch: (input: RequestInfo | URL, init?: RequestInit) =>
				fetch(input, {
					...init,
					credentials: "include",
				}),
		});

		console.log("[YouTube] youtubei.js initialized. Fetching info...");
		const info = await yt.getInfo(videoId);

		console.log("[YouTube] Video info retrieved. Getting transcript...");
		const transcriptData = await info.getTranscript();

		if (!transcriptData || !transcriptData.transcript) {
			console.warn("[YouTube] No transcript data found via youtubei.js");
			return null;
		}

		const lines: string[] = [];
		const segments = transcriptData.transcript?.content?.body?.initial_segments;

		if (Array.isArray(segments)) {
			console.log(
				`[YouTube] Found ${segments.length} segments via youtubei.js`,
			);
			for (const segment of segments) {
				const text = segment.snippet?.text;
				if (text) lines.push(text);
			}
		}

		if (lines.length === 0) {
			console.warn("[YouTube] youtubei.js found no segment text.");
			return null;
		}

		const fullText = lines.join(" ").replace(/\s+/g, " ").trim();
		console.log(
			`[YouTube] youtubei.js Parsed ${lines.length} lines, total ${fullText.length} chars.`,
		);

		const MAX_LENGTH = 10000;
		if (fullText.length > MAX_LENGTH) {
			return `${fullText.substring(0, MAX_LENGTH)}... [Transcript truncated for length]`; // Truncate
		}
		return fullText;
	} catch (error) {
		console.error("[YouTube] youtubei.js failed:", error);
		return null;
	}
}

function extractCaptionTracks(html: string): CaptionTrack[] | null {
	// 1. Try to find ytInitialPlayerResponse object (most modern/reliable)
	console.log("[YouTube] Attempting extraction via ytInitialPlayerResponse...");
	const playerResponseRegex = /ytInitialPlayerResponse\s*=\s*({.+?});/;
	const playerMatch = html.match(playerResponseRegex);
	if (playerMatch) {
		try {
			const playerResponse = JSON.parse(playerMatch[1]);
			const tracks =
				playerResponse?.captions?.playerCaptionsTracklistRenderer
					?.captionTracks;
			if (Array.isArray(tracks)) {
				console.log(
					`[YouTube] Success: Extracted ${tracks.length} tracks from ytInitialPlayerResponse`,
				);
				return tracks;
			}
		} catch (e) {
			console.warn("[YouTube] Failed to parse ytInitialPlayerResponse JSON", e);
		}
	}

	// 2. Try to find the raw "captionTracks" JSON array
	console.log("[YouTube] Attempting extraction via captionTracks regex...");
	const captionTracksRegex = /"captionTracks":\s*(\[.*?\])/;
	const captionMatch = html.match(captionTracksRegex);
	if (captionMatch) {
		try {
			const tracks = JSON.parse(captionMatch[1]);
			if (Array.isArray(tracks)) {
				console.log(
					`[YouTube] Success: Extracted ${tracks.length} tracks from captionTracks regex`,
				);
				return tracks;
			}
		} catch (e) {
			console.warn("[YouTube] Failed to parse captionTracks JSON", e);
		}
	}

	// 3. Last ditch effort: aggressive regex
	console.log("[YouTube] Attempting extraction via aggressive regex...");
	const aggressiveRegex = /captionTracks\\":\s*(\[.*?\])/;
	const aggressiveMatch = html.match(aggressiveRegex);
	if (aggressiveMatch) {
		try {
			const rawJson = aggressiveMatch[1].replace(/\\"/g, '"');
			const tracks = JSON.parse(rawJson);
			if (Array.isArray(tracks)) {
				console.log(
					`[YouTube] Success: Extracted ${tracks.length} tracks from aggressive regex`,
				);
				return tracks;
			}
		} catch (e) {
			console.warn("[YouTube] Failed to parse aggressive regex JSON", e);
		}
	}

	console.error("[YouTube] All extraction methods failed.");
	return null;
}

function parseTranscriptXml(xml: string): string {
	console.log(
		`[YouTube] Parsing XML transcript (first 200 chars): ${xml.substring(0, 200)}`,
	);
	// Some transcripts use <text>, others use <s>
	const regex = /<(text|s)\s+[^>]*?>(.*?)<\/\1>/g;
	const lines: string[] = [];
	let match = regex.exec(xml);
	while (match !== null) {
		const text = match[2]
			.replace(/&amp;/g, "&")
			.replace(/&lt;/g, "<")
			.replace(/&gt;/g, ">")
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/&#10;/g, " ")
			.replace(/&#13;/g, " ");
		if (text) lines.push(text);
		match = regex.exec(xml);
	}

	console.log(`[YouTube] XML Parsing found ${lines.length} lines.`);

	const fullText = lines.join(" ").replace(/\s+/g, " ").trim();
	const MAX_LENGTH = 10000; // Sufficient for summary while avoiding quota/token overflow

	if (fullText.length > MAX_LENGTH) {
		console.log(
			`[YouTube] Truncating long transcript from ${fullText.length} to ${MAX_LENGTH} characters.`,
		);
		return `${fullText.substring(0, MAX_LENGTH)}... [Transcript truncated for length]`;
	}

	return fullText;
}

function parseTranscriptJson(jsonStr: string): string {
	console.log(
		`[YouTube] Parsing JSON transcript (first 200 chars): ${jsonStr.substring(0, 200)}`,
	);
	try {
		const data = JSON.parse(jsonStr);
		const lines: string[] = [];

		if (data.events && Array.isArray(data.events)) {
			console.log(`[YouTube] JSON contains ${data.events.length} events.`);
			for (const event of data.events) {
				if (event.segs && Array.isArray(event.segs)) {
					const line = event.segs
						.map((s: { utf8?: string }) => s.utf8)
						.filter(Boolean)
						.join("");
					if (line) lines.push(line);
				}
			}
		}

		console.log(`[YouTube] JSON Parsing found ${lines.length} lines.`);

		const fullText = lines.join(" ").replace(/\s+/g, " ").trim();
		const MAX_LENGTH = 10000;

		if (fullText.length > MAX_LENGTH) {
			return `${fullText.substring(0, MAX_LENGTH)}... [Transcript truncated for length]`;
		}
		return fullText;
	} catch (e) {
		console.error("[YouTube] Failed to parse transcript JSON", e);
		return "";
	}
}
