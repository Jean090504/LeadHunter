FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY services/identity-service/package.json services/identity-service/package.json
COPY services/discovery-service/package.json services/discovery-service/package.json
COPY services/crm-service/package.json services/crm-service/package.json
COPY services/digital-intelligence-service/package.json services/digital-intelligence-service/package.json
COPY services/api-gateway/package.json services/api-gateway/package.json
COPY apps/web/package.json apps/web/package.json
RUN corepack pnpm install --frozen-lockfile
COPY services/discovery-service services/discovery-service
COPY scripts/copy-prisma-client.mjs scripts/copy-prisma-client.mjs
RUN corepack pnpm --filter @leadhunter/discovery-service db:generate && corepack pnpm --filter @leadhunter/discovery-service build

FROM node:24-alpine
WORKDIR /repo
COPY --from=build /repo /repo
WORKDIR /repo/services/discovery-service
CMD ["node", "dist/main.js"]
