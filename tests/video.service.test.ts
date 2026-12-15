import { describe, it, expect, vi, beforeEach } from "vitest";

process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/testdb";
process.env.JWT_SECRET = "test-jwt-secret";
process.env.S3_ENDPOINT = "http://localhost:9000";
process.env.S3_ACCESS_KEY = "minioadmin";
process.env.S3_SECRET_KEY = "minioadmin";
process.env.S3_UPLOADS_BUCKET = "uploads";
process.env.S3_VIDEOS_BUCKET = "videos";
process.env.S3_IMAGES_BUCKET = "images";
process.env.TRANSCODER_SECRET = "test-transcoder-secret";

const mockFindFirstVideo = vi.fn();

vi.mock("@db/index", () => ({
	default: {
		query: {
			videos: {
				findFirst: (...args: unknown[]) => mockFindFirstVideo(...args),
			},
		},
	},
	db: {
		query: {
			videos: {
				findFirst: (...args: unknown[]) => mockFindFirstVideo(...args),
			},
		},
	},
}));

import * as videoService from "src/services/video.services";

describe("video.services visibility and authorization", () => {
	const ownerId = "11111111-1111-4111-8111-111111111111";
	const otherId = "22222222-2222-4222-8222-222222222222";
	const videoId = "33333333-3333-4333-8333-333333333333";

	beforeEach(() => {
		mockFindFirstVideo.mockReset();
	});

	it("returns public videos to anonymous requesters", async () => {
		const publicVideo = { id: videoId, userId: ownerId, visibility: "public", title: "Demo" };
		mockFindFirstVideo.mockResolvedValueOnce(publicVideo);

		const result = await videoService.getVideo(videoId);
		expect(result).toEqual(publicVideo);
	});

	it("returns link-only videos to anonymous requesters with direct ID", async () => {
		const linkOnlyVideo = { id: videoId, userId: ownerId, visibility: "link-only", title: "Unlisted" };
		mockFindFirstVideo.mockResolvedValueOnce(linkOnlyVideo);

		const result = await videoService.getVideo(videoId);
		expect(result).toEqual(linkOnlyVideo);
	});

	it("hides hidden videos from anonymous and non-owner users", async () => {
		const hiddenVideo = { id: videoId, userId: ownerId, visibility: "hidden", title: "Private" };
		mockFindFirstVideo.mockResolvedValue(hiddenVideo);

		await expect(videoService.getVideo(videoId)).rejects.toMatchObject({
			code: 404,
			message: "Video not found",
		});

		await expect(
			videoService.getVideo(videoId, { id: otherId, role: "user" }),
		).rejects.toMatchObject({
			code: 404,
			message: "Video not found",
		});
	});

	it("allows owner and admin to access hidden videos", async () => {
		const hiddenVideo = { id: videoId, userId: ownerId, visibility: "hidden", title: "Private" };
		mockFindFirstVideo.mockResolvedValue(hiddenVideo);

		await expect(
			videoService.getVideo(videoId, { id: ownerId, role: "user" }),
		).resolves.toEqual(hiddenVideo);

		await expect(
			videoService.getVideo(videoId, { id: otherId, role: "admin" }),
		).resolves.toEqual(hiddenVideo);
	});

	it("forbids non-owner non-admin users from updating a video", async () => {
		mockFindFirstVideo.mockResolvedValueOnce({
			id: videoId,
			userId: ownerId,
			visibility: "public",
		});

		await expect(
			videoService.updateVideo(videoId, { id: otherId, role: "user" }, { title: "Hacked" }),
		).rejects.toMatchObject({
			code: 403,
			message: "You do not own this video",
		});
	});
});
