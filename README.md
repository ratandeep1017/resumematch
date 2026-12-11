# ResumeMatch

Web app that compares a resume against a job description, calculates a 0 to 100 compatibility score, lists matched and missing keywords, and suggests three rewritten bullet points.

For a complete beginner-friendly walkthrough of the code, tech stack, AI integration, and deployment, read [COMPLETE_GUIDE.md](./COMPLETE_GUIDE.md).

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

## Hosting on Vercel + Custom Domain (`resume.cloudkit.tech`)

1. Import `ratandeep1017/resumematch` at [vercel.com/new](https://vercel.com/new).
2. Add `GEMINI_API_KEY` and `GROK_API_KEY` in **Settings -> Environment Variables** (Production), then **Redeploy**.
3. Add `resume.cloudkit.tech` under **Settings -> Domains**.
4. In `get.tech` DNS for `cloudkit.tech`, point a `CNAME` record for `resume` to the target shown in Vercel (e.g., `05935dd244c1bacb.vercel-dns-017.com`) and make sure no conflicting `A` records exist for `resume`.
