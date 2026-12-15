import db from "@db/index";
import { videos } from "@db/schema/videos";
import { eq, and, or, ilike, gte, lte, asc, desc, sql } from "drizzle-orm";
import AppError from "src/lib/AppError";
import { UpdateVideo, SearchVideos } from "src/schemas/videoSchemas";
import { getVideoSignedUrl, deleteObject, videosBucket, imagesBucket, s3 } from "src/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { users } from "@db/schema";
import { UserJWT } from "src/types/express";

export const getVideo = async (id: string, requester?: UserJWT) => {
	const video = await db.query.videos.findFirst({
		where: (t, { eq }) => eq(t.id, id),
		with: {
			owner: {
				columns: {
					id: true,
					name: true,
					photoUrl: true,
				},
			},
		},
	});

	if (!video) throw new AppError("Video not found", 404);

	if (video.visibility === "hidden") {
		if (!requester || (video.userId !== requester.id && requester.role !== "admin")) {
			throw new AppError("Video not found", 404);
		}
	}

	return video;
};

export const updateVideo = async (id: string, user: UserJWT, data: UpdateVideo) => {
	const video = await db.query.videos.findFirst({
		where: (t, { eq }) => eq(t.id, id),
	});

	if (!video) throw new AppError("Video not found", 404);
	if (video.userId !== user.id && user.role !== "admin")
		throw new AppError("You do not own this video", 403);

	const [updated] = await db.update(videos).set(data).where(eq(videos.id, id)).returning();

	return updated;
};

export const uploadVideoThumbnail = async (
	id: string,
	user: UserJWT,
	file: { buffer: Buffer; originalname: string; mimetype: string },
) => {
	const video = await db.query.videos.findFirst({
		where: (t, { eq }) => eq(t.id, id),
	});

	if (!video) throw new AppError("Video not found", 404);
	if (video.userId !== user.id && user.role !== "admin")
		throw new AppError("You do not own this video", 403);

	const ext =
		file.originalname && file.originalname.includes(".")
			? `.${file.originalname.split(".").pop()}`
			: "";
	const key = `thumbnails/${id}/${randomUUID()}${ext}`;

	await s3.send(
		new PutObjectCommand({
			Bucket: imagesBucket,
			Key: key,
			Body: file.buffer,
			ContentType: file.mimetype,
		}),
	);

	if (video.thumbnail && video.thumbnail !== key) {
		try {
			await deleteObject(imagesBucket, video.thumbnail);
		} catch (err) {
			console.error("Failed to delete old thumbnail from S3:", err);
		}
	}

	const [updated] = await db
		.update(videos)
		.set({ thumbnail: key })
		.where(eq(videos.id, id))
		.returning();

	return updated;
};

export const deleteVideo = async (id: string, user: UserJWT) => {
	const video = await db.query.videos.findFirst({
		where: (t, { eq }) => eq(t.id, id),
	});

	if (!video) throw new AppError("Video not found", 404);
	if (video.userId !== user.id && user.role !== "admin")
		throw new AppError("You do not own this video", 403);

	await db.delete(videos).where(eq(videos.id, id));
	try {
		await deleteObject(videosBucket, video.video);
	} catch (err) {
		console.error("Failed to delete video from S3:", err);
	}
	if (video.thumbnail) {
		try {
			await deleteObject(imagesBucket, video.thumbnail);
		} catch (err) {
			console.error("Failed to delete video thumbnail from S3:", err);
		}
	}

	return { message: "Video deleted successfully" };
};

export const listUserVideosForRequester = async (
	targetUserId: string,
	requester?: UserJWT,
	options?: { page?: number; pageSize?: number },
) => {
	const page = options?.page && options.page > 0 ? options.page : 1;
	const pageSize = options?.pageSize && options.pageSize > 0 ? options.pageSize : 10;
	const offset = (page - 1) * pageSize;

	if (requester && (requester.id === targetUserId || requester.role === "admin")) {
		return db.query.videos.findMany({
			where: (t, { eq }) => eq(t.userId, targetUserId),
			limit: pageSize,
			offset,
			with: {
				owner: {
					columns: {
						id: true,
						name: true,
						photoUrl: true,
					},
				},
			},
		});
	}
	return db.query.videos.findMany({
		where: (t, { eq, and }) => and(eq(t.userId, targetUserId), eq(t.visibility, "public")),
		limit: pageSize,
		offset,
		with: {
			owner: {
				columns: {
					id: true,
					name: true,
					photoUrl: true,
				},
			},
		},
	});
};

export const getVideoStreamUrl = async (id: string, requester?: UserJWT) => {
	const video = await db.query.videos.findFirst({
		where: (t, { eq }) => eq(t.id, id),
	});

	if (!video) throw new AppError("Video not found", 404);

	if (video.visibility === "hidden") {
		if (!requester || (video.userId !== requester.id && requester.role !== "admin")) {
			throw new AppError("Video not found", 404);
		}
	}

	const keyOrUrl = video.video;
	const isHttp = /^https?:\/\//i.test(keyOrUrl);
	if (isHttp) return { url: keyOrUrl };

	const signedUrl = await getVideoSignedUrl(keyOrUrl);
	return { url: signedUrl };
};

export const searchVideos = async (filters: SearchVideos) => {
	const {
		q,
		uploaderName,
		minLength,
		maxLength,
		sortBy = "date",
		sortOrder = "desc",
		page = 1,
		pageSize = 20,
	} = filters;

	const offset = (page - 1) * pageSize;

	const conditions = [];
	conditions.push(eq(videos.visibility, "public"));
	if (q) {
		const searchPattern = `%${q}%`;
		conditions.push(
			or(ilike(videos.title, searchPattern), ilike(videos.description, searchPattern)),
		);
	}

	if (minLength !== undefined) {
		conditions.push(gte(videos.videoLength, minLength));
	}
	if (maxLength !== undefined) {
		conditions.push(lte(videos.videoLength, maxLength));
	}

	let query = db
		.select({
			id: videos.id,
			userId: videos.userId,
			title: videos.title,
			description: videos.description,
			visibility: videos.visibility,
			likeCount: videos.likeCount,
			dislikeCount: videos.dislikeCount,
			date: videos.date,
			videoLength: videos.videoLength,
			video: videos.video,
			thumbnail: videos.thumbnail,
			uploaderName: users.name,
			uploaderPhotoUrl: users.photoUrl,
		})
		.from(videos)
		.innerJoin(users, eq(videos.userId, users.id));

	if (uploaderName) {
		conditions.push(ilike(users.name, `%${uploaderName}%`));
	}

	if (conditions.length > 0) {
		query = query.where(and(...conditions)) as any;
	}

	const sortColumn = {
		date: videos.date,
		likes: videos.likeCount,
		length: videos.videoLength,
		title: videos.title,
	}[sortBy];

	const sortFn = sortOrder === "asc" ? asc : desc;
	query = query.orderBy(sortFn(sortColumn)) as any;

	query = query.limit(pageSize).offset(offset) as any;

	const results = await query;

	const countConditions = conditions.length > 0 ? and(...conditions) : undefined;
	const [{ count }] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(videos)
		.innerJoin(users, eq(videos.userId, users.id))
		.where(countConditions);

	return {
		videos: results,
		pagination: {
			page,
			pageSize,
			totalCount: count,
			totalPages: Math.ceil(count / pageSize),
		},
	};
};
