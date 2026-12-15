FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci
ENV NODE_ENV=production

COPY --from=builder /app/dist ./dist
COPY drizzle ./drizzle
COPY drizzle.config.ts ./
COPY docs/openapi.yaml ./docs/openapi.yaml

EXPOSE 3000
CMD ["sh", "-c", "npx drizzle-kit migrate && node dist/index.js"]
