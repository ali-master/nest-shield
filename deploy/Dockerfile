FROM node:24-alpine
WORKDIR /app
RUN npm install --ignore-scripts --no-audit --no-fund zod@4.6.7 yaml@2.9.1
COPY dist/engine/operator.js dist/engine/window.js dist/engine/policies.js ./engine/
COPY deploy/operator.mjs ./
USER node
ENTRYPOINT ["node","operator.mjs"]
