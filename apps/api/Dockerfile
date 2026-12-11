# ビルドコンテキストはリポジトリ直下（docker-compose.yml を参照）
FROM node:24.24.0-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
# 社内プロキシ等で追加の CA 証明書が必要な環境向け（任意）。
# extra_ca シークレットが渡されたときだけ使い、なければ何もしない。
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi \
 && pnpm install --frozen-lockfile --filter api...
COPY apps/api apps/api
RUN pnpm --filter api build \
 && pnpm --filter api deploy --prod --legacy /out

FROM node:24.24.0-slim AS runner
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /app/apps/api/dist ./dist
# 起動時に取り込むシードデータ（SEED_CSV_PATH で差し替え可能）
COPY --chown=node:node apps/api/data ./data
USER node
EXPOSE 3000
CMD ["node", "--enable-source-maps", "dist/main.js"]
