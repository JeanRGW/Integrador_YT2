import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
	test: {
		environment: "node",
		globals: false,
		setupFiles: ["./tests/setup.ts"],
		include: ["tests/**/*.test.ts"],
	},
	resolve: {
		alias: {
			"@db": path.resolve(__dirname, "src/db"),
			src: path.resolve(__dirname, "src"),
		},
	},
});
