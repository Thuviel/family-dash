FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi

COPY rollup.config.mjs ./
COPY scripts ./scripts
COPY src ./src
RUN npm run build

FROM node:22-alpine
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json server.mjs ./
COPY src/js/data/schema.js ./src/js/data/schema.js
COPY --from=builder /app/dist ./dist

USER node
EXPOSE 8080

CMD ["node", "server.mjs"]
