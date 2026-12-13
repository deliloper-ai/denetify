# Denetify — Dokploy için üretim imajı. PDF'ler headless Chromium ile basılır.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-dejavu fonts-liberation ca-certificates postgresql-client \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 PDF_CHROME_PATH=/usr/bin/chromium STORAGE_DIR=/app/storage
EXPOSE 3000
# Kalıcı dosyalar (yüklemeler, PDF'ler) için /app/storage bir volume'a bağlanmalı.
CMD ["npm", "run", "start"]
