import "dotenv/config";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { spawn } from "child_process";
import { createReadStream, createWriteStream, promises as fs } from "fs";
import path from "path";

const {
	S3_ENDPOINT,
	S3_REGION = "us-east-1",
	S3_ACCESS_KEY,
	S3_SECRET_KEY,
	S3_UPLOADS_BUCKET,
	S3_VIDEOS_BUCKET,
	S3_IMAGES_BUCKET = "images",
	API_BASE_URL = "http://localhost:3000/api",
	TRANSCODER_SECRET,
} = process.env;

if (!S3_ENDPOINT || !S3_ACCESS_KEY || !S3_SECRET_KEY || !S3_UPLOADS_BUCKET || !S3_VIDEOS_BUCKET) {
	throw new Error("Missing required S3 env variables");
}
if (!TRANSCODER_SECRET) throw new Error("TRANSCODER_SECRET is required");

const s3 = new S3Client({
	region: S3_REGION,
	endpoint: S3_ENDPOINT,
	forcePathStyle: true,
	credentials: { accessKeyId: S3_ACCESS_KEY!, secretAccessKey: S3_SECRET_KEY! },
});

async function fetchNextJob() {
	const url = `${API_BASE_URL}/videos/jobs/next`;
	const res = await fetch(url, {
		method: "GET",
		headers: { "X-Transcoder-Secret": TRANSCODER_SECRET! },
	});
	if (res.status === 204) return null; // No jobs available
	if (!res.ok) throw new Error(`Failed to fetch next job: ${res.status}`);
	return res.json();
}

async function downloadRaw(key: string) {
	const tmpDir = path.join(process.cwd(), "tmp");
	await fs.mkdir(tmpDir, { recursive: true });
	const outPath = path.join(tmpDir, path.basename(key) || "input.bin");

	const resp = await s3.send(new GetObjectCommand({ Bucket: S3_UPLOADS_BUCKET!, Key: key }));
	const stream = resp.Body as NodeJS.ReadableStream;
	await new Promise<void>((resolve, reject) => {
		const file = createWriteStream(outPath);
		stream.pipe(file);
		stream.on("error", reject);
		file.on("finish", () => resolve());
		file.on("error", reject);
	});
	return outPath;
}

async function transcode(inputPath: string) {
	const outputPath = inputPath.replace(/\.[^.]+$/, "") + ".transcoded.mp4";
	const args = [
		"-y",
		"-i",
		inputPath,
		"-c:v",
		"libx264",
		"-preset",
		"fast",
		"-crf",
		"28",
		"-c:a",
		"aac",
		"-b:a",
		"128k",
		"-movflags",
		"+faststart",
		outputPath,
	];
	await new Promise<void>((resolve, reject) => {
		const proc = spawn("ffmpeg", args, { stdio: "inherit" });
		proc.on("exit", (code) =>
			code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)),
		);
		proc.on("error", reject);
	});
	return outputPath;
}

async function probeMeta(filePath: string) {
	const args = ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", filePath];
	const stdoutChunks: Buffer[] = [];
	await new Promise<void>((resolve, reject) => {
		const proc = spawn("ffprobe", args);
		proc.stdout.on("data", (d) => stdoutChunks.push(Buffer.from(d)));
		proc.stderr.on("data", () => {});
		proc.on("exit", (code) =>
			code === 0 ? resolve() : reject(new Error(`ffprobe exited ${code}`)),
		);
		proc.on("error", reject);
	});
	try {
		const json = JSON.parse(Buffer.concat(stdoutChunks).toString("utf8"));
		const videoStream = (json.streams || []).find((s: any) => s.codec_type === "video");
		const width = videoStream?.width ?? null;
		const height = videoStream?.height ?? null;
		const durationSec = json.format?.duration ? Number(json.format.duration) : null;
		return { durationSec, width, height };
	} catch (err) {
		console.error("Failed to parse ffprobe output:", err);
		return { durationSec: null, width: null, height: null };
	}
}

async function extractThumbnail(videoPath: string, durationSec: number | null) {
	const thumbPath = videoPath.replace(/\.[^.]+$/, "") + ".thumb.jpg";
	const seekSec =
		durationSec && durationSec > 4
			? 2
			: durationSec && durationSec > 0
				? Number((durationSec * 0.25).toFixed(2))
				: 0;

	const runFfmpeg = (seek: number) =>
		new Promise<void>((resolve, reject) => {
			const args = [
				"-y",
				"-ss",
				String(seek),
				"-i",
				videoPath,
				"-frames:v",
				"1",
				"-vf",
				"scale='min(1280,iw)':-2",
				"-q:v",
				"3",
				thumbPath,
			];
			const proc = spawn("ffmpeg", args, { stdio: "ignore" });
			proc.on("exit", (code) =>
				code === 0 ? resolve() : reject(new Error(`ffmpeg thumbnail exited ${code}`)),
			);
			proc.on("error", reject);
		});

	try {
		await runFfmpeg(seekSec);
	} catch {
		if (seekSec > 0) {
			await runFfmpeg(0);
		} else {
			throw new Error("Failed to extract thumbnail frame");
		}
	}

	return thumbPath;
}

async function uploadThumbnail(userId: string, thumbPath: string) {
	const base = path.basename(thumbPath);
	const key = `thumbnails/${userId}/${Date.now()}-${base}`;
	const stat = await fs.stat(thumbPath);
	const stream = createReadStream(thumbPath);
	await s3.send(
		new PutObjectCommand({
			Bucket: S3_IMAGES_BUCKET,
			Key: key,
			Body: stream,
			ContentLength: stat.size,
			ContentType: "image/jpeg",
		}),
	);
	return key;
}

async function uploadFinal(userId: string, outputPath: string) {
	const base = path.basename(outputPath);
	const key = `videos/${userId}/${Date.now()}-${base}`;
	const stat = await fs.stat(outputPath);
	const stream = createReadStream(outputPath);
	await s3.send(
		new PutObjectCommand({
			Bucket: S3_VIDEOS_BUCKET!,
			Key: key,
			Body: stream,
			ContentLength: stat.size,
			ContentType: "video/mp4",
		}),
	);
	return key;
}

async function postWithRetry(url: string, body: unknown, retries = 5) {
	let lastErr: unknown;
	for (let attempt = 1; attempt <= retries; attempt++) {
		try {
			const res = await fetch(url, {
				method: "POST",
				headers: { "Content-Type": "application/json", "X-Transcoder-Secret": TRANSCODER_SECRET! },
				body: JSON.stringify(body),
			});
			if (res.ok) return res.json();
			if (res.status < 500) {
				throw new Error(`Request to ${url} failed with ${res.status}`);
			}
			lastErr = new Error(`Server error ${res.status} from ${url}`);
		} catch (err) {
			lastErr = err;
		}
		if (attempt < retries) {
			const delayMs = 2000 * attempt;
			console.warn(`Retrying ${url} (attempt ${attempt + 1}/${retries}) in ${delayMs}ms...`);
			await new Promise((r) => setTimeout(r, delayMs));
		}
	}
	throw lastErr;
}

async function completeJob(key: string, finalKey: string, meta: any) {
	return postWithRetry(`${API_BASE_URL}/videos/jobs/complete`, { key, finalKey, meta });
}

async function failJob(key: string, reason: string) {
	return postWithRetry(`${API_BASE_URL}/videos/jobs/fail`, { key, reason });
}

async function processJob(job: any) {
	console.log("Processing job", job.key);
	let input: string | null = null;
	let output: string | null = null;
	let thumbPath: string | null = null;
	try {
		input = await downloadRaw(job.key);
		output = await transcode(input);
		const finalKey = await uploadFinal(job.userId, output);
		const meta = await probeMeta(output);

		let thumbnailKey: string | null = null;
		if (!job.thumbnail && S3_IMAGES_BUCKET) {
			try {
				thumbPath = await extractThumbnail(output, meta.durationSec);
				thumbnailKey = await uploadThumbnail(job.userId, thumbPath);
				console.log("Generated fallback thumbnail", thumbnailKey);
			} catch (thumbErr) {
				console.error("Failed to generate fallback thumbnail (continuing):", thumbErr);
			}
		}

		await completeJob(job.key, finalKey, { ...meta, thumbnailKey });
		console.log("Finished job", job.key);
	} catch (err) {
		console.error("Job processing error", err);
		try {
			await failJob(job.key, err instanceof Error ? err.message : String(err));
		} catch (failErr) {
			console.error("Failed to report job failure:", failErr);
		}
		throw err;
	} finally {
		if (input) {
			await fs.unlink(input).catch((err) => {
				console.error(`Failed to delete input file ${input}:`, err);
			});
		}
		if (output) {
			await fs.unlink(output).catch((err) => {
				console.error(`Failed to delete output file ${output}:`, err);
			});
		}
		if (thumbPath) {
			await fs.unlink(thumbPath).catch((err) => {
				console.error(`Failed to delete thumbnail file ${thumbPath}:`, err);
			});
		}
	}
}

async function loop() {
	while (true) {
		try {
			const job = await fetchNextJob();
			if (job) {
				await processJob(job);
			} else {
				// No jobs available, wait before polling again
				await new Promise((r) => setTimeout(r, 5000));
			}
		} catch (err) {
			console.error("Loop error", err);
			await new Promise((r) => setTimeout(r, 5000));
		}
	}
}

loop().catch((err) => {
	console.error("Fatal transcoder error", err);
	process.exit(1);
});
