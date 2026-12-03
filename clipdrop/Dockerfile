FROM node:22-slim
# yt-dlp lives in its own virtualenv owned by the unprivileged "node" user so it can self-update
# (YTDLP_AUTOUPDATE=1) without running the app as root. yt-dlp[default] pulls in yt-dlp-ejs,
# which YouTube extraction needs together with a JS runtime (Node 22 here).
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv ffmpeg ca-certificates \
 && python3 -m venv /opt/venv \
 && /opt/venv/bin/pip install --no-cache-dir "yt-dlp[default]" \
 && chown -R node:node /opt/venv \
 && rm -rf /var/lib/apt/lists/*
ENV PATH="/opt/venv/bin:$PATH" NODE_ENV=production PORT=3000 \
    YTDLP_ARGS="--js-runtimes node" YTDLP_AUTOUPDATE=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --chown=node:node . .
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.js"]