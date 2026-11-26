# CLIPDROP
`npm install && npm start` → http://localhost:3000
- `platforms/tiktok.js`: TikTok (video, HD, MP3) via the tikwm.com API. Works anywhere with outbound internet, including Vercel.
- `platforms/ytdlp.js` + `index.js`: all other platforms via yt-dlp, which needs a real server/container (use the Dockerfile on Render, Railway or Fly.io). Vercel serverless cannot run yt-dlp.
- Set `SECRET` env var in production so download links stay valid across restarts.
