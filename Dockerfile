FROM python:3.14-slim-bookworm AS api
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1
WORKDIR /srv
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY alembic.ini ./
COPY migrations/ migrations/
COPY backend/api/ backend/api/
COPY backend/samples.json backend/
USER 10001:10001
EXPOSE 8000
CMD ["python","-m","uvicorn","backend.api.main:app","--host","0.0.0.0","--port","8000","--no-proxy-headers","--no-access-log"]

FROM node:24-bookworm-slim AS build
WORKDIR /srv
ENV NEXT_TELEMETRY_DISABLED=1 API_INTERNAL=http://api:8000
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json next.config.mjs postcss.config.mjs proxy.ts ./
COPY app/ app/
COPY backend/samples.json backend/
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim AS web
WORKDIR /srv
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 API_INTERNAL=http://api:8000
COPY --from=build /srv/node_modules ./node_modules
COPY --from=build --chown=node:node /srv/.next ./.next
COPY package.json next.config.mjs ./
USER node
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
