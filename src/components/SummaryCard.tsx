import { marked } from "marked";
import { createMemo, createSignal, onMount, Show } from "solid-js";

interface Props {
	videoId: string;
	onClose: () => void;
}

export default function SummaryCard(props: Props) {
	const [status, setStatus] = createSignal("Initializing...");
	const [summary, setSummary] = createSignal("");
	const [error, setError] = createSignal<string | null>(null);
	const [isDone, setIsDone] = createSignal(false);

	onMount(() => {
		console.log("[SummaryCard] Connecting to background port...");
		const port = browser.runtime.connect({ name: "summary-stream" });

		port.onMessage.addListener((msg) => {
			console.log("[SummaryCard] Received message from background:", msg.type);
			switch (msg.type) {
				case "STATUS":
					setStatus(msg.text);
					break;
				case "CHUNK":
					setStatus("");
					setSummary((s) => s + msg.text);
					break;
				case "DONE":
					setIsDone(true);
					break;
				case "ERROR":
					setError(msg.message);
					break;
			}
		});

		console.log("[SummaryCard] Sending summary request for:", props.videoId);
		port.postMessage({ videoId: props.videoId });

		return () => {
			port.disconnect();
		};
	});

	const renderedSummary = createMemo(() => marked.parse(summary()));

	return (
		<div class="fixed inset-0 z-[9999] pointer-events-none flex items-center justify-center p-4">
			<div class="bg-card/90 backdrop-blur-xl text-card-foreground border border-border/50 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] max-w-md w-full pointer-events-auto overflow-hidden flex flex-col max-h-[70vh] animate-in fade-in zoom-in-95 duration-200">
				<header class="px-5 py-4 border-b border-border/40 flex justify-between items-center bg-background/50">
					<div class="flex items-center gap-2">
						<div class="w-2 h-2 rounded-full bg-primary animate-pulse" />
						<h3 class="text-[13px] font-semibold tracking-tight uppercase opacity-70">
							AI Summary
						</h3>
					</div>
					<button
						type="button"
						onClick={() => props.onClose()}
						class="text-muted-foreground hover:text-foreground p-1.5 hover:bg-muted rounded-lg transition-all active:scale-95"
						aria-label="Close"
					>
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M18 6 6 18" />
							<path d="m6 6 12 12" />
						</svg>
					</button>
				</header>

				<div class="p-6 overflow-y-auto custom-scrollbar">
					<Show
						when={!error()}
						fallback={
							<div class="bg-destructive/5 text-destructive p-4 rounded-xl border border-destructive/10 text-xs font-medium leading-relaxed">
								{error()}
							</div>
						}
					>
						<Show
							when={!status()}
							fallback={
								<div class="space-y-4 py-2">
									<div class="flex items-center gap-3 text-muted-foreground italic text-[13px] animate-pulse">
										<div class="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
										{status()}
									</div>
									<div class="space-y-3">
										<div class="h-2.5 bg-muted rounded-full w-3/4 opacity-50"></div>
										<div class="h-2.5 bg-muted rounded-full w-full opacity-50"></div>
										<div class="h-2.5 bg-muted rounded-full w-5/6 opacity-50"></div>
									</div>
								</div>
							}
						>
							<article class="summary-content prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-headings:mb-3 prose-p:mb-4">
								<div innerHTML={renderedSummary() as string} />
							</article>
							<Show when={!isDone()}>
								<div class="flex items-center gap-1 mt-2">
									<div class="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
									<div class="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
									<div class="w-1.5 h-1.5 bg-primary rounded-full animate-bounce"></div>
								</div>
							</Show>
						</Show>
					</Show>
				</div>

				<Show when={isDone()}>
					<footer class="px-5 py-3 border-t border-border/40 bg-muted/20 text-[11px] text-center text-muted-foreground font-medium italic">
						AI generated. Cross-reference important details.
					</footer>
				</Show>
			</div>
		</div>
	);
}
