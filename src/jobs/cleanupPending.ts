import "dotenv/config";
import db from "@db/index";
import { pendingUploads } from "@db/schema";
import { lt, eq } from "drizzle-orm";
import { uploadsBucket, imagesBucket, objectExists, deleteObject } from "src/lib/s3";

export async function runCleanupPending() {
	const now = new Date();
	const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

	const candidates = await db.query.pendingUploads.findMany({
		where: (t, { lt, and, notInArray }) =>
			and(lt(t.createdAt, cutoff), notInArray(t.status, ["done", "failed"])),
	});

	if (!candidates.length) {
		console.log("No pending uploads older than 24h.");
		return;
	}

	console.log(`Found ${candidates.length} pending uploads older than 24h. Cleaning...`);

	for (const item of candidates) {
		try {
			if (item.key) {
				const exists = await objectExists(uploadsBucket, item.key);
				if (exists) {
					await deleteObject(uploadsBucket, item.key);
					console.log(`Deleted S3 object: ${item.key}`);
				}
			}
			if (item.thumbnail) {
				const thumbExists = await objectExists(imagesBucket, item.thumbnail);
				if (thumbExists) {
					await deleteObject(imagesBucket, item.thumbnail);
					console.log(`Deleted pending thumbnail: ${item.thumbnail}`);
				}
			}
			await db.delete(pendingUploads).where(eq(pendingUploads.id, item.id));
		} catch (err) {
			console.error(`Failed cleaning pending upload id=${item.id}:`, err);
		}
	}

	console.log("Cleanup finished.");
}
