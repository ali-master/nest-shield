FROM node:24-bookworm-slim AS base
WORKDIR /app

FROM base AS build
COPY . .
RUN npm ci --ignore-scripts
RUN npm run build:all

FROM base AS dependencies
COPY package.json package-lock.json ./
COPY playground/package.json ./playground/package.json
RUN npm ci --omit=dev --ignore-scripts

FROM base AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=dependencies --chown=node:node /app /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/playground/dist ./playground/dist
USER node
WORKDIR /app/playground
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e 'fetch("http://127.0.0.1:3000/api/basic/health").then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))'
CMD ["node", "dist/main.js"]
