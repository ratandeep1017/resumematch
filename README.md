# ResumeMatch

Web app that compares a resume against a job description, scores the match from 0 to 100, lists matched and missing keywords, and suggests three rewritten bullet points.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your keys locally (never commit `.env`):
   ```env
   PORT=3000
   GEMINI_API_KEY=your_gemini_key_here
   GROK_API_KEY=your_grok_or_groq_key_here
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Endpoints

- `GET /` : Overview page
- `GET /analyzer` : Resume and job description analyzer workspace
- `GET /health` : Health check (`200 OK`)
- `POST /api/match` : Analyzes `{ resume, jd, mode }` and returns score, keywords, and suggestions
- `POST /webhook/test` : Logs incoming webhook payloads containing `{ event }`

## Hosting on Render (Recommended)

1. Push this repository to GitHub (`.env` is git-ignored so keys stay private).
2. In [Render](https://render.com), click **New +** -> **Blueprint** (or **Web Service**) and connect this repository.
3. Render reads `render.yaml` (`npm install` and `npm start`, health check `/health`).
4. In Render **Environment**, add your secret keys:
   - `GEMINI_API_KEY`
   - `GROK_API_KEY` (supports either xAI Grok or Groq `gsk_` keys as fallback)
5. Deploy.

## Custom Domain (`resume.cloudkit.tech`)

`render.yaml` already lists `resume.cloudkit.tech` under `domains`, and `server.js` allows `https://resume.cloudkit.tech` in CORS.

1. After deploying on Render, open your service **Settings -> Custom Domains**.
2. Confirm `resume.cloudkit.tech` is added (or click **Add Custom Domain** and enter `resume.cloudkit.tech`).
3. At your domain registrar / DNS provider for `cloudkit.tech`, add a **CNAME** record:
   - **Type:** `CNAME`
   - **Name / Host:** `resume`
   - **Target / Value:** `<your-service>.onrender.com` (copy the exact hostname Render gives you)
   - *(If using Cloudflare DNS, start with **DNS Only / grey cloud** until Render verifies the domain and issues the SSL certificate.)*
4. Click **Verify** in Render. Once DNS propagates, `https://resume.cloudkit.tech` will serve with automatic HTTPS.

## Other Hosting Options

- **Vercel** (`vercel.json`): Import the GitHub repo and set `GEMINI_API_KEY` / `GROK_API_KEY` in Project Settings -> Environment Variables.
- **Railway / Docker**: Build with `Dockerfile` and pass keys at runtime via `--env-file .env` or host environment variables.
