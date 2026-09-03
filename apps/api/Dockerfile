FROM node:22-alpine AS deps
WORKDIR /app
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store \
    && pnpm install --frozen-lockfile

FROM node:22-alpine AS builder
WORKDIR /app
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
COPY --from=deps /app ./
COPY . .
RUN pnpm build:api \
    && pnpm --filter @mercury/api deploy --prod --legacy /prod/api

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production API_PORT=3001
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nestjs
COPY --from=builder --chown=nestjs:nodejs /prod/api ./
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./dist
USER nestjs
EXPOSE 3001
CMD ["node", "dist/main.js"]
