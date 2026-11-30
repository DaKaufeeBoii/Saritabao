# Unified Dockerfile for Saritabao (Next.js App Router + SQLite + Groq Multimodal AI)
FROM node:20-alpine AS builder
WORKDIR /app

COPY saritabao-final-build/web-frontend/package*.json ./
RUN npm ci

COPY saritabao-final-build/web-frontend/ ./
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV GROQ_API_KEY=""

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.mjs ./next.config.mjs

RUN mkdir -p /app/data

EXPOSE 3000

CMD ["npm", "run", "start"]
