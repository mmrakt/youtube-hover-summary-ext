import { render } from "solid-js/web";
import SummaryCard from "@/components/SummaryCard";
import "@/assets/main.css";

export default defineContentScript({
	matches: ["*://www.youtube.com/*", "*://m.youtube.com/*"],
	cssInjectionMode: "ui",

	async main(ctx) {
		console.log("[YouTube Summary] Content script loading...");

		try {
			const ui = await createShadowRootUi(ctx, {
				name: "youtube-shadow-root",
				position: "inline",
				anchor: "body",
				append: "last",
				onMount: (container) => {
					console.log("[YouTube Summary] UI Container mounted");
					return container;
				},
			});

			ui.mount();
			console.log("[YouTube Summary] UI mounted successfully");

			let dispose: (() => void) | null = null;
			let hoverTimeout: ReturnType<typeof setTimeout> | null = null;
			let currentVideoId: string | null = null;

			const handleMouseEnter = (videoId: string) => {
				if (currentVideoId === videoId) return;
				currentVideoId = videoId;

				console.log("[YouTube Summary] Hover detected for:", videoId);
				if (hoverTimeout) clearTimeout(hoverTimeout);

				hoverTimeout = setTimeout(() => {
					console.log("[YouTube Summary] Triggering summary for:", videoId);
					if (dispose) {
						console.log("[YouTube Summary] Disposing previous card");
						dispose();
					}

					try {
						dispose = render(
							() =>
								SummaryCard({
									videoId,
									onClose: () => {
										console.log("[YouTube Summary] Closing manually");
										if (dispose) {
											dispose();
											dispose = null;
										}
										currentVideoId = null;
									},
								}),
							ui.shadow,
						);
						console.log("[YouTube Summary] SummaryCard rendered");
					} catch (e) {
						console.error("[YouTube Summary] Render error:", e);
					}
				}, 600);
			};

			const handleMouseLeave = () => {
				if (hoverTimeout) {
					clearTimeout(hoverTimeout);
					hoverTimeout = null;
				}
				currentVideoId = null;
			};

			// Global listener with fallback to check if any hover works
			document.addEventListener(
				"mouseover",
				(e) => {
					const target = (e.target as HTMLElement).closest(
						"ytd-rich-grid-media, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-rich-item-renderer, ytd-reel-item-renderer, a[href*='/watch'], a[href*='/shorts/']",
					) as HTMLElement;

					if (!target) return;

					const videoId = extractVideoId(target);
					if (!videoId) return;

					// Prevent multiple triggers on the same element
					if (target.hasAttribute("data-summary-hovering")) return;
					target.setAttribute("data-summary-hovering", "true");

					handleMouseEnter(videoId);

					const handleLeave = (e: MouseEvent) => {
						// Check if we really left the element
						if (!target.contains(e.relatedTarget as Node)) {
							target.removeAttribute("data-summary-hovering");
							handleMouseLeave();
							target.removeEventListener("mouseout", handleLeave);
						}
					};
					target.addEventListener("mouseout", handleLeave);
				},
				{ passive: true },
			);

			console.log("[YouTube Summary] Event listeners registered");
		} catch (err) {
			console.error("[YouTube Summary] Initialization failed:", err);
		}
	},
});

function extractVideoId(el: HTMLElement): string | null {
	// If the element itself is a link, use it
	const link =
		el.tagName === "A"
			? el
			: el.querySelector("a[href*='/watch'], a[href*='/shorts/']");

	if (!link) return null;
	const href = link.getAttribute("href");
	if (!href) return null;

	const watchMatch = href.match(/v=([^&]+)/);
	if (watchMatch) return watchMatch[1];

	const shortsMatch = href.match(/\/shorts\/([^/?]+)/);
	if (shortsMatch) return shortsMatch[1];

	return null;
}
