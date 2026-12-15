import { describe, it, expect, vi, beforeAll } from "vitest";
import request from "supertest";

// Set required env vars before importing app modules
process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/testdb";
process.env.JWT_SECRET = "test-jwt-secret";
process.env.S3_ENDPOINT = "http://localhost:9000";
process.env.S3_ACCESS_KEY = "minioadmin";
process.env.S3_SECRET_KEY = "minioadmin";
process.env.S3_UPLOADS_BUCKET = "uploads";
process.env.S3_VIDEOS_BUCKET = "videos";
process.env.S3_IMAGES_BUCKET = "images";
process.env.TRANSCODER_SECRET = "test-transcoder-secret";

const mockFindManyPending = vi.fn().mockResolvedValue([]);
const mockSearchVideos = vi.fn().mockResolvedValue({
	videos: [],
	pagination: { page: 2, pageSize: 10, totalCount: 0, totalPages: 0 },
});

vi.mock("@db/index", () => ({
	default: {
		query: {
			pendingUploads: {
				findMany: (...args: unknown[]) => mockFindManyPending(...args),
			},
		},
	},
	db: {
		query: {
			pendingUploads: {
				findMany: (...args: unknown[]) => mockFindManyPending(...args),
			},
		},
	},
}));

vi.mock("src/services/video.services", async (importOriginal) => {
	const actual = await importOriginal<typeof import("src/services/video.services")>();
	return {
		...actual,
		searchVideos: (...args: unknown[]) => mockSearchVideos(...args),
	};
});

import { createApp } from "src/app";
import { signToken } from "src/lib/jwt";

describe("API routes & middleware", () => {
	const app = createApp();
	let userToken: string;

	beforeAll(() => {
		userToken = signToken("11111111-1111-4111-8111-111111111111", "user");
	});

	it("GET /api/health returns ok status and uptime", async () => {
		const res = await request(app).get("/api/health");
		expect(res.status).toBe(200);
		expect(res.body.status).toBe("ok");
		expect(typeof res.body.uptime).toBe("number");
	});

	it("GET /api/docs/openapi.yaml serves the OpenAPI specification", async () => {
		const res = await request(app).get("/api/docs/openapi.yaml");
		expect(res.status).toBe(200);
		expect(res.text).toContain("openapi: 3.0.3");
	});

	it("GET /api/docs/ serves Swagger UI HTML", async () => {
		const res = await request(app).get("/api/docs/");
		expect(res.status).toBe(200);
		expect(res.text).toContain("swagger-ui");
	});

	it("GET /api/videos/pending routes to pending handler instead of /:id UUID validation", async () => {
		const res = await request(app)
			.get("/api/videos/pending")
			.set("Authorization", `Bearer ${userToken}`);

		expect(res.status).toBe(200);
		expect(res.body).toEqual([]);
		expect(mockFindManyPending).toHaveBeenCalledTimes(1);
	});

	it("GET /api/videos/pending rejects unauthenticated requests with 401", async () => {
		const res = await request(app).get("/api/videos/pending");
		expect(res.status).toBe(401);
	});

	it("GET /api/videos coerces query parameters (page, pageSize, minLength) via Zod", async () => {
		mockSearchVideos.mockClear();

		const res = await request(app).get("/api/videos?page=2&pageSize=10&minLength=30");
		expect(res.status).toBe(200);
		expect(mockSearchVideos).toHaveBeenCalledWith(
			expect.objectContaining({
				page: 2,
				pageSize: 10,
				minLength: 30,
				sortBy: "date",
				sortOrder: "desc",
			}),
		);
	});

	it("GET /api/videos/:id returns 400 with structured issues on invalid UUID", async () => {
		const res = await request(app).get("/api/videos/not-a-uuid");
		expect(res.status).toBe(400);
		expect(res.body.code).toBe(400);
		expect(Array.isArray(res.body.issues)).toBe(true);
	});

	it("GET /api/videos/jobs/next requires valid X-Transcoder-Secret header", async () => {
		const missing = await request(app).get("/api/videos/jobs/next");
		expect(missing.status).toBe(401);

		const wrong = await request(app)
			.get("/api/videos/jobs/next")
			.set("X-Transcoder-Secret", "wrong-secret");
		expect(wrong.status).toBe(401);
	});
});
