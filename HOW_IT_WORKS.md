# How ResumeMatch Works

ResumeMatch is a Node.js and Express web application that compares a resume against a job description, calculates a compatibility score (0 to 100), highlights matched and missing keywords, and drafts three rewritten experience bullets.

## 1. Project Structure

- `server.js`: Express server serving the web pages, API routes, health check, and webhook log endpoints.
- `public/index.html`: Landing page introducing the tool with sample score previews and example bullet edits.
- `public/analyzer.html` & `public/script.js`: Workspace where users paste or drop `.txt`/`.md` resumes and job descriptions, run live AI scans or local keyword demos, copy bullets, download `.md` reports, and browse `localStorage` scan history.
- `public/style.css` & `public/common.js`: Shared styling, layout, animations, server status indicator, and toast notifications.
- `.env`: Local secret configuration (git-ignored, never commit).
- `.env.example`: Safe template showing required variable names without real secrets.
- `render.yaml`, `vercel.json`, `Dockerfile`: Ready-to-use deployment configs.

## 2. Request Flow

1. A user pastes or drops a resume and job description on `/analyzer` and selects a scoring mode (`balanced`, `strict`, or `growth`).
2. Clicking **Analyze with AI** sends `POST /api/match` with `{ resume, jd, mode }` to `server.js`.
3. `server.js` builds a prompt asking the model to extract keywords, compare them, score the match, write a short summary, and suggest three bullet rewrites in strict JSON.
4. **Primary provider (Gemini):** The server reads `process.env.GEMINI_API_KEY` and calls the Gemini `generateContent` API (`gemini-3.5-flash-lite` by default, or `process.env.GEMINI_MODEL`).
5. **Fallback provider (Groq / xAI Grok):** If `GEMINI_API_KEY` is missing or the Gemini request fails, the server inspects `process.env.GROK_API_KEY`. Keys starting with `gsk_` automatically route to Groq (`https://api.groq.com/openai/v1/chat/completions`, default model `openai/gpt-oss-120b`); other keys route to xAI Grok (`https://api.x.ai/v1/chat/completions`, default model `grok-beta`). Override with `process.env.GROK_MODEL`.
6. The parsed JSON is returned to the browser as `{ source, data }`.
7. The browser animates the score gauge, displays matched/missing keywords and bullet cards, saves the result in `localStorage` (not on the server), and allows copying bullets or downloading a `.md` report.

## 3. Local Keyword Demo Mode

Clicking **Run Local Keyword Demo** runs entirely in the browser inside `public/script.js`. It tokenizes the job description, checks which terms appear in the resume, estimates a score, and builds sample bullet templates. No API key is needed and no data leaves the browser.

## 4. API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Overview landing page |
| `GET` | `/analyzer` | Resume vs. JD analyzer workspace |
| `GET` | `/health` | Returns `{ status: "ok", timestamp, providers }` (boolean flags only, never exposes keys) |
| `POST` | `/api/match` | Runs Gemini (with Grok fallback) on `{ resume, jd, mode }` |
| `POST` | `/webhook/test` | Validates `{ event }` and stores the payload in an in-memory log (last 25 events) |
| `GET` | `/webhook/logs` | Returns recent webhook events from memory |
| `DELETE` | `/webhook/logs` | Clears the in-memory webhook log |

## 5. Where to Add API Keys Securely (Prevent Leaks)

Never place API keys in `public/` files (`index.html`, `script.js`, `style.css`, etc.) because browsers download those files directly and anyone can view them. Keep keys strictly on the server side via environment variables:

### A. Running Locally
1. Open the `.env` file in the **project root** (`c:\Users\ratan\OneDrive\Desktop\new\.env`).
2. Replace the placeholder values with your real keys:
   ```env
   PORT=3000
   GEMINI_API_KEY=your_real_gemini_key
   GROK_API_KEY=your_real_grok_key
   ```
3. Verify `.gitignore` contains `.env` (it already does), so Git will never commit or push your keys.
4. Restart the server (`npm start`) after editing `.env`.

### B. Hosting in Production
Do **not** upload `.env` to GitHub or bake it into a Docker image (`.dockerignore` already excludes `.env`). Instead, set `GEMINI_API_KEY` and `GROK_API_KEY` in your host's encrypted Environment Variables / Secrets dashboard:
- **Render:** Service → **Environment** → add `GEMINI_API_KEY` (and optionally `GROK_API_KEY`). `render.yaml` already marks them `sync: false`.
- **Vercel:** Project → **Settings** → **Environment Variables**.
- **Railway:** Project → **Variables**.
- **Docker:** Pass at runtime with `docker run -p 3000:3000 --env-file .env ai-ats-matcher` (or `-e GEMINI_API_KEY=...`).

### C. Extra Security Checks
- Never log `process.env.GEMINI_API_KEY` or `process.env.GROK_API_KEY` in `console.log`.
- If a key is ever pushed to GitHub or shared by mistake, **revoke and rotate it immediately** in Google AI Studio / xAI Console.
- Keep `GEMINI_API_KEY` and `GROK_API_KEY` restricted in your provider dashboard if the provider supports API/quota limits.
