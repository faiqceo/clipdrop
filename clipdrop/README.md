# CLIPDROP

## Run locally

Install Node.js, Python, yt-dlp, and FFmpeg first. On Windows, install yt-dlp with `python -m pip install -U yt-dlp` and ensure FFmpeg is installed and on `PATH`. The app can run yt-dlp either as a `yt-dlp` command or as the `yt_dlp` Python module. It enables yt-dlp's Node.js runtime by default for platforms that require JavaScript-based extraction; set `YTDLP_ARGS` to override the additional yt-dlp arguments.

```sh
npm install
npm start
```

Open http://localhost:3000. TikTok uses the external TikWM API. Other platforms use `yt-dlp`. If you see a certificate error while pip installs yt-dlp, fix the Python/pip certificate configuration or use the Docker deployment below; do not disable TLS verification.

## Deploy publicly

Deploy this folder as a Docker-based web service on a host such as Render, Railway, or Fly.io. The included Dockerfile installs Node.js, `yt-dlp`, and FFmpeg. Set the `SECRET` environment variable to a persistent, randomly generated value, and configure the service to use the `PORT` provided by the host. The `/healthz` endpoint can be used for health checks.

The service needs outbound internet access. Platform restrictions, private/login-only media, provider rate limits, and upstream platform changes can still prevent individual links from working; no downloader can guarantee every URL.
