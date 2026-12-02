# The Telegram bot. Node runs the TypeScript directly, so there's no build step.
FROM node:24.21.0-slim

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

WORKDIR /app
COPY . .
# --ignore-scripts: the root `prepare` script installs git hooks, which a server doesn't need.
RUN pnpm install --frozen-lockfile --prod --ignore-scripts --filter "@ai-travel-agent/telegram-bot..."

USER node
CMD ["node", "apps/telegram-bot/src/main.ts"]
