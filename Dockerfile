# Cata in one small image: the built page and the pairing server (web/server/serve.ts).
#   docker build -t cata .
#   docker run -p 8080:8080 cata
# Browsers give Web MIDI only to HTTPS sites (and localhost): put a proxy with HTTPS in front of it.
# docs/hosting.md has a recipe with Caddy.

FROM node:22-slim AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY core/package.json core/
COPY web/package.json web/
# No install scripts: they only set up the git hooks, which a build does not need.
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY core core
COPY web web
RUN pnpm build

# The server uses no packages, so the image needs only Node and the built files.
FROM node:22-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build /src/web/package.json ./
COPY --from=build /src/web/server server
COPY --from=build /src/web/dist dist
USER node
EXPOSE 8080
CMD ["node", "--experimental-strip-types", "server/serve.ts"]
