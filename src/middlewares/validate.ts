import { Request, Response, NextFunction } from "express";
import { ValidationSchema } from "src/types/types";

export const validate =
	({ querySchema, bodySchema, paramsSchema, headerSchema }: ValidationSchema) =>
	async (req: Request, res: Response, next: NextFunction) => {
		try {
			req.validated = req.validated ?? {};

			if (querySchema) {
				req.validated.query = querySchema.parse(req.query);
			}

			if (bodySchema) {
				const parsedBody = bodySchema.parse(req.body);
				req.body = parsedBody;
				req.validated.body = parsedBody;
			}

			if (paramsSchema) {
				req.validated.params = paramsSchema.parse(req.params);
			}

			if (headerSchema) {
				req.validated.headers = headerSchema.parse(req.headers);
			}

			return next();
		} catch (err) {
			next(err);
		}
	};
