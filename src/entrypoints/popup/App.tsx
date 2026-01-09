import { storage } from "@wxt-dev/storage";
import { createSignal, onMount, Show } from "solid-js";
import { createStore } from "solid-js/store";
import type { LLMSettings } from "@/lib/llm/interface";

export default function App() {
	const [view, setView] = createSignal<"main" | "settings">("main");
	const [settings, setSettings] = createStore<LLMSettings>({
		type: "openai",
		openaiKey: "",
		geminiKey: "",
	});

	const [message, setMessage] = createSignal({ text: "", type: "" });
	const [isSaving, setIsSaving] = createSignal(false);

	onMount(async () => {
		const saved = await storage.getItem<LLMSettings>("local:settings");
		if (saved) {
			setSettings(saved);
		}
	});

	async function save() {
		setIsSaving(true);
		try {
			await storage.setItem(
				"local:settings",
				JSON.parse(JSON.stringify(settings)),
			);
			setMessage({ text: "Settings saved successfully", type: "success" });
			setTimeout(() => {
				setMessage({ text: "", type: "" });
				setView("main"); // Back to main after successful save
			}, 1500);
		} catch (_e) {
			setMessage({ text: "Failed to save settings", type: "error" });
		} finally {
			setIsSaving(false);
		}
	}

	return (
		<main class="w-[320px] bg-background text-foreground font-sans antialiased p-6 selection:bg-primary/10 overflow-hidden min-h-[400px]">
			<div class="relative w-full h-full">
				{/* Main View */}
				<div
					class={`transition-all duration-300 ease-out ${view() === "main" ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0 pointer-events-none absolute inset-0"}`}
				>
					<div class="space-y-8">
						<header class="text-center space-y-3">
							<div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary text-primary-foreground shadow-sm">
								<svg
									xmlns="http://www.w3.org/2000/svg"
									width="24"
									height="24"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
									<path d="M8 9h8" />
									<path d="M8 13h6" />
								</svg>
							</div>
							<div>
								<h1 class="text-lg font-semibold tracking-tight">
									YouTube Summary
								</h1>
								<p class="text-[13px] text-muted-foreground mt-1 leading-relaxed px-2">
									AI-powered summaries for your favorite videos.
								</p>
							</div>
						</header>

						<section class="space-y-4">
							<div class="bg-muted/50 border border-border/40 rounded-xl p-4">
								<div class="flex items-center gap-3">
									<div class="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
									<span class="text-[13px] font-medium opacity-80">
										Ready to summarize
									</span>
								</div>
								<p class="text-[11px] text-muted-foreground mt-1.5 ml-5 leading-relaxed">
									Hover over any thumbnail on YouTube to get started.
								</p>
							</div>

							<button
								type="button"
								onClick={() => setView("settings")}
								class="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-secondary text-secondary-foreground text-[13px] font-medium hover:bg-secondary/80 active:scale-[0.98] transition-all shadow-sm"
							>
								<svg
									xmlns="http://www.w3.org/2000/svg"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
									<circle cx="12" cy="12" r="3" />
								</svg>
								Settings
							</button>
						</section>

						<footer class="text-center opacity-40">
							<p class="text-[10px] font-medium tracking-tight uppercase">
								mmrakt design • v0.1.0
							</p>
						</footer>
					</div>
				</div>

				{/* Settings View */}
				<div
					class={`transition-all duration-300 ease-out ${view() === "settings" ? "translate-x-0 opacity-100" : "translate-x-full opacity-0 pointer-events-none absolute inset-0"}`}
				>
					<div class="space-y-6">
						<header class="flex items-center gap-3">
							<button
								type="button"
								onClick={() => setView("main")}
								class="hover:bg-muted p-1 rounded-lg transition-all"
							>
								<svg
									xmlns="http://www.w3.org/2000/svg"
									width="20"
									height="20"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="m15 18-6-6 6-6" />
								</svg>
							</button>
							<h2 class="text-base font-semibold">Settings</h2>
						</header>

						<div class="space-y-5">
							<div class="space-y-2">
								<label
									class="text-[12px] font-medium text-muted-foreground ml-1"
									for="provider"
								>
									AI Provider
								</label>
								<div class="relative">
									<select
										id="provider"
										value={settings.type}
										onChange={(e) =>
											setSettings(
												"type",
												e.currentTarget.value as LLMSettings["type"],
											)
										}
										class="w-full h-10 px-3 bg-muted/30 border border-border/60 rounded-xl text-[13px] appearance-none focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all cursor-pointer"
									>
										<option value="openai">OpenAI (GPT-4o-mini)</option>
										<option value="gemini">Google Gemini</option>
									</select>
									<div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
										<svg
											xmlns="http://www.w3.org/2000/svg"
											width="14"
											height="14"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
											aria-hidden="true"
										>
											<path d="m6 9 6 6 6-6" />
										</svg>
									</div>
								</div>
							</div>

							<Show when={settings.type === "gemini"}>
								<div class="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
									<label
										class="text-[12px] font-medium text-muted-foreground ml-1"
										for="gemini-model"
									>
										Gemini Model
									</label>
									<div class="relative">
										<select
											id="gemini-model"
											value={settings.geminiModel || "gemini-2.0-flash"}
											onChange={(e) =>
												setSettings("geminiModel", e.currentTarget.value)
											}
											class="w-full h-10 px-3 bg-muted/30 border border-border/60 rounded-xl text-[13px] appearance-none focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all cursor-pointer"
										>
											<option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
											<option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
											<option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
											<option value="gemini-3-flash">Gemini 3 Flash</option>
											<option value="gemini-3-pro">Gemini 3 Pro</option>
										</select>
										<div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
											<svg
												xmlns="http://www.w3.org/2000/svg"
												width="14"
												height="14"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												stroke-width="2"
												stroke-linecap="round"
												stroke-linejoin="round"
												aria-hidden="true"
											>
												<path d="m6 9 6 6 6-6" />
											</svg>
										</div>
									</div>
								</div>
							</Show>

							<Show when={settings.type === "openai"}>
								<div class="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
									<label
										class="text-[12px] font-medium text-muted-foreground ml-1"
										for="openai-key"
									>
										OpenAI API Key
									</label>
									<input
										id="openai-key"
										type="password"
										value={settings.openaiKey || ""}
										onInput={(e) =>
											setSettings("openaiKey", e.currentTarget.value)
										}
										placeholder="sk-..."
										class="w-full h-10 px-3 bg-muted/30 border border-border/60 rounded-xl text-[13px] placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all"
									/>
									<p class="text-[10px] text-muted-foreground/70 px-1 leading-relaxed">
										Keys are stored locally in your browser.
									</p>
								</div>
							</Show>

							<Show when={settings.type === "gemini"}>
								<div class="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
									<label
										class="text-[12px] font-medium text-muted-foreground ml-1"
										for="gemini-key"
									>
										Gemini API Key
									</label>
									<input
										id="gemini-key"
										type="password"
										value={settings.geminiKey || ""}
										onInput={(e) =>
											setSettings("geminiKey", e.currentTarget.value)
										}
										placeholder="Enter API key"
										class="w-full h-10 px-3 bg-muted/30 border border-border/60 rounded-xl text-[13px] placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all"
									/>
									<p class="text-[10px] text-muted-foreground/70 px-1 leading-relaxed">
										Get a key from{" "}
										<a
											href="https://aistudio.google.com/"
											target="_blank"
											class="text-primary hover:underline font-medium"
											rel="noopener"
										>
											AI Studio
										</a>
										.
									</p>
								</div>
							</Show>

							<div class="pt-4 space-y-3">
								<button
									type="button"
									onClick={save}
									disabled={isSaving()}
									class="w-full h-10 inline-flex items-center justify-center rounded-xl bg-primary text-primary-foreground text-[13px] font-medium hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50 shadow-sm"
								>
									<Show when={isSaving()} fallback="Save Settings">
										<div class="w-3 h-3 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
										Saving...
									</Show>
								</button>

								<Show when={message().text}>
									<div
										class={`text-center py-1.5 px-3 rounded-lg text-[11px] font-medium animate-in zoom-in-95 duration-200 ${
											message().type === "success"
												? "bg-green-50 text-green-600 dark:bg-green-950/20 dark:text-green-400"
												: "bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400"
										}`}
									>
										{message().text}
									</div>
								</Show>
							</div>
						</div>
					</div>
				</div>
			</div>
		</main>
	);
}
