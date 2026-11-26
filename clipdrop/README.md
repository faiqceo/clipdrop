# CLIPDROP

## Run locally

```sh
npm install
npm start
```

Open http://localhost:3000. TikTok uses the external TikWM API. Other platforms use `yt-dlp`; local development needs both `yt-dlp` and FFmpeg installed and available on `PATH`.

## Deploy publicly

Deploy this folder as a Docker-based web service on a host such as Render, Railway, or Fly.io. The included Dockerfile installs Node.js, `yt-dlp`, and FFmpeg. Set the `SECRET` environment variable to a persistent, randomly generated value, and configure the service to use the `PORT` provided by the host. The `/healthz` endpoint can be used for health checks.

The service needs outbound internet access. Platform restrictions, private/login-only media, provider rate limits, and upstream platform changes can still prevent individual links from working; no downloader can guarantee every URL.
