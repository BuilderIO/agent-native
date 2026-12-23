FROM node:24-slim AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
ENV AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD=false
RUN pnpm build

FROM node:24-slim
WORKDIR /app
COPY --from=build /app/.output .output
RUN mkdir -p /app/data
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
