import { NextFunction, Request, Response } from "express";
import multer from "multer";
import AppError from "src/lib/AppError";
import { ZodError } from "zod";

export const errorHandler = async (err: any, _req: Request, res: Response, _next: NextFunction) => {
	if (err instanceof SyntaxError) {
		return res.status(400).json({
			code: 400,
			msg: "Invalid JSON payload",
		});
	}

	if (err instanceof ZodError) {
		const issues = err.issues.map((issue) => ({
			path: issue.path.join("."),
			message: issue.message,
		}));
		return res.status(400).json({
			code: 400,
			msg: issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; "),
			issues,
		});
	}

	if (err instanceof multer.MulterError) {
		const code = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
		return res.status(code).json({
			code,
			msg: err.message,
		});
	}

	if (err instanceof AppError) {
		return res.status(err.code).json({
			code: err.code,
			msg: err.message,
		});
	}

	if (err instanceof Error && err.message === "Only image uploads are allowed") {
		return res.status(400).json({
			code: 400,
			msg: err.message,
		});
	}

	console.error("Unhandled error:", err.stack ?? err);

	return res.status(500).json({
		code: 500,
		msg: "Internal server error.",
	});
};
