# Unified Dockerfile for Saritabao (Frontend Build + FastAPI Backend)
# Stage 1: Build the React + Vite Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

COPY saritabao-final-build/web-frontend/package*.json ./
RUN npm install

COPY saritabao-final-build/web-frontend/ ./
RUN npm run build

# Stage 2: Python Backend with FFmpeg and audio support
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies: ffmpeg, build tools, libportaudio
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY saritabao-final-build/backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend code
COPY saritabao-final-build/backend/ /app/backend/

# Copy compiled frontend from Stage 1 into the location expected by backend
COPY --from=frontend-builder /app/frontend/dist /app/saritabao-final-build/web-frontend/dist

WORKDIR /app/backend

# Default fallback environment variables (zero secrets required)
ENV PORT=3000
ENV HOST=0.0.0.0
ENV WISPR_API_KEY=""
ENV SUPABASE_URL=""
ENV SUPABASE_KEY=""

EXPOSE 3000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3000"]
