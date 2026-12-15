import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { load as parseYaml } from "js-yaml";
import swaggerUi from "swagger-ui-express";
import { errorHandler } from "./middlewares/errorHandler";
import apiRouter from "./routes/index";
import { globalRateLimit } from "./middlewares/rateLimit";

export function createApp() {
	const app = express();
	app.set("trust proxy", 1);

	const corsOrigin = process.env.CORS_ORIGIN
		? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
		: "*";

	app.use(cors({ origin: corsOrigin }));
	app.use(express.json({ limit: "10mb" }));

	const openApiPath = path.resolve(process.cwd(), "docs", "openapi.yaml");
	if (fs.existsSync(openApiPath)) {
		const rawSpec = fs.readFileSync(openApiPath, "utf8");
		const parsedSpec = parseYaml(rawSpec) as Record<string, unknown>;

		app.get("/api/docs/openapi.yaml", (_req, res) => {
			res.type("text/yaml").send(rawSpec);
		});

		app.use(
			"/api/docs",
			swaggerUi.serve,
			swaggerUi.setup(parsedSpec, {
				customSiteTitle: "Sable API Docs",
			}),
		);
	}

	app.use("/api", globalRateLimit, apiRouter);

	app.use(errorHandler);

	return app;
}

export default createApp;
