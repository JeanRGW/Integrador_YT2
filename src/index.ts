import "dotenv/config";
import { validateEnv } from "./lib/env";

validateEnv();

import { ensureBuckets } from "./lib/s3";
import { runCleanupPending } from "./jobs/cleanupPending";
import { createApp } from "./app";

(async () => {
	try {
		await ensureBuckets();
		console.log("S3 buckets ready");
	} catch (e) {
		console.error("Failed to ensure S3 buckets", e);
	}
})();

const app = createApp();

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
app.listen(PORT, () => {
	console.log(`Server running on port ${PORT}`);
	console.log(`API docs available at http://localhost:${PORT}/api/docs`);

	runCleanupPending().catch((e) => console.error("Initial cleanup job failed:", e));
	const ONE_HOUR_MS = 1 * 60 * 60 * 1000;
	setInterval(() => {
		runCleanupPending().catch((e) => console.error("Scheduled cleanup job failed:", e));
	}, ONE_HOUR_MS);
});
