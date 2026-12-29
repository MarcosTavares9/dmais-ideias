FROM node:22-alpine AS api
WORKDIR /work/backend
COPY backend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY backend/ ./
RUN npm run build && npm prune --omit=dev --no-audit

FROM node:22-alpine AS web
WORKDIR /work/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
COPY backend/src/config/calendar.ts ../backend/src/config/calendar.ts
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=api /work/backend/package.json ./
COPY --from=api /work/backend/dist ./dist
COPY --from=api /work/backend/node_modules ./node_modules
COPY --from=web /work/frontend/dist ./public
USER node
ENV HOST=0.0.0.0 STATIC_DIR=/app/public
EXPOSE 3000
CMD ["node","dist/server.js"]
