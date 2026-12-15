import { Router } from "express";
import * as videoController from "../controllers/video.controller";
import { validate } from "src/middlewares/validate";
import { updateVideo, initiateVideo, completeVideo, searchVideos } from "src/schemas/videoSchemas";
import { auth } from "src/middlewares/auth";
import { uploadRateLimit } from "src/middlewares/rateLimit";
import { transcoderAuth } from "src/middlewares/transcoderAuth";
import uploadPhoto from "src/middlewares/uploadPhoto";
import z from "zod";

const router = Router();

router.get("/", auth(true), validate({ querySchema: searchVideos }), videoController.searchVideos);

router.post(
	"/initiate",
	uploadRateLimit,
	auth(),
	validate({ bodySchema: initiateVideo }),
	videoController.initiateUpload,
);

router.post(
	"/complete",
	auth(),
	validate({ bodySchema: completeVideo }),
	videoController.completeUpload,
);

router.get("/pending", auth(), videoController.getUserPendingJobs);

router.post(
	"/pending/:id/thumbnail",
	auth(),
	uploadPhoto.single("thumbnail"),
	videoController.uploadPendingThumbnail,
);

router.get(
	"/user/:userId",
	auth(true),
	validate({ paramsSchema: z.object({ userId: z.uuid() }) }),
	videoController.getUserVideos,
);

// Transcoder worker routes
router.get("/jobs/next", transcoderAuth, videoController.getNextJob);

router.post("/jobs/complete", transcoderAuth, videoController.completeJob);

router.post("/jobs/fail", transcoderAuth, videoController.failJob);

router.get(
	"/:id",
	auth(true),
	validate({
		paramsSchema: z.object({
			id: z.uuid(),
		}),
	}),
	videoController.getVideo,
);

router.put(
	"/:id",
	auth(),
	validate({ bodySchema: updateVideo, paramsSchema: z.object({ id: z.uuid() }) }),
	videoController.updateVideo,
);

router.post(
	"/:id/thumbnail",
	auth(),
	validate({ paramsSchema: z.object({ id: z.uuid() }) }),
	uploadPhoto.single("thumbnail"),
	videoController.uploadVideoThumbnail,
);

router.delete(
	"/:id",
	auth(),
	validate({ paramsSchema: z.object({ id: z.uuid() }) }),
	videoController.deleteVideo,
);

router.get(
	"/:id/stream",
	auth(true),
	validate({ paramsSchema: z.object({ id: z.uuid() }) }),
	videoController.streamVideo,
);

export default router;
