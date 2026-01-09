import tailwindcss from "@tailwindcss/vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
	srcDir: "src",
	modules: ["@wxt-dev/module-solid"],
	vite: () => ({
		plugins: [tailwindcss(), nodePolyfills()],
	}),
	manifest: {
		name: "YouTube Hover Summary",
		permissions: ["storage", "cookies", "declarative_net_request"],
		host_permissions: ["*://*.youtube.com/*"],
		web_accessible_resources: [
			{
				resources: [
					"assets/*.js",
					"assets/*.css",
					"assets/*.png",
					"assets/*.svg",
					"*.js",
					"*.css",
					"*.png",
					"*.svg",
				],
				matches: ["*://*.youtube.com/*"],
			},
		],
	},
	runner: {
		disabled: true,
	},
});
