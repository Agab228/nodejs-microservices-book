FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
COPY account/package.json account/package.json
COPY auth/package.json auth/package.json
COPY transaction/package.json transaction/package.json
RUN npm ci --include=dev --omit=optional --cache /tmp/npm-cache
COPY account/src account/src
COPY auth/src auth/src
COPY transaction/src transaction/src
COPY account/tsconfig*.json account/
COPY auth/tsconfig*.json auth/
COPY transaction/tsconfig*.json transaction/
RUN npm run build && npm prune --omit=dev --omit=optional
FROM node:24-bookworm-slim
ARG SERVICE=account
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app /app
WORKDIR /app/${SERVICE}
USER node
CMD ["node", "dist/main.js"]
