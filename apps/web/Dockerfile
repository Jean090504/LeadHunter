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
COPY apps/web apps/web
RUN corepack pnpm --filter @leadhunter/web build

FROM nginx:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
