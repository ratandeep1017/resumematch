# ResumeMatch: Complete Guide From Basics to Live Deployment

This guide explains how **ResumeMatch** works from the ground up—what every file does, how the code runs, why each technology was chosen, how AI is integrated safely, and how the site is hosted on Vercel with your custom domain `resume.cloudkit.tech`.

---

## 1. Web Coding Basics (If You Are Starting From Zero)

Every web app like ResumeMatch has two halves that talk to each other over the internet:

1. **The Frontend (Browser side — inside `public/`)**
   This is everything a visitor sees and clicks in Chrome or Safari. It is built from three languages:
   - **HTML** (`index.html`, `analyzer.html`): The structure and content on the page (headings, text boxes, buttons, SVG score ring).
   - **CSS** (`style.css`): The visual design—colors, glass cards, grid layout, mobile sizing, and animations.
   - **JavaScript** (`common.js`, `script.js`): The interactive behavior in the browser—counting words as you type, handling drag-and-drop files, sending requests to the server, animating the score ring, and saving scan history.

2. **The Backend (Server side — `server.js`)**
   This runs on a computer in the cloud (or your own PC during testing) using **Node.js**. Visitors never see the backend code directly. The backend exists for two main reasons:
   - **Security**: Your API keys (`GEMINI_API_KEY`, `GROK_API_KEY`) stay hidden on the server. If you put API keys inside `public/`, anyone could open browser DevTools and steal them.
   - **Logic & Routing**: The backend validates inputs, talks to Google Gemini or Groq/Grok, parses the AI response, and sends clean data back to the browser.

3. **How They Talk (HTTP & JSON)**
   - **HTTP** is the messaging protocol of the web.
     - `GET` requests *fetch* something (like loading a webpage `GET /analyzer` or checking server status `GET /health`).
     - `POST` requests *send* data to the server (like submitting your resume and job description to `POST /api/match`).
   - **JSON** (JavaScript Object Notation) is the lightweight text format used to pass structured data back and forth:
     ```json
     {
       "resume": "Backend engineer with Node.js...",
       "jd": "Looking for Node.js and AWS..."
     }
     ```

---

## 2. Project File Map

Here is every file in your workspace and its job:

```text
new/
├── public/                 <- Frontend files sent to the user's browser
│   ├── index.html          <- Overview landing page (/)
│   ├── analyzer.html       <- Main ATS Resume Analyzer page (/analyzer)
│   ├── style.css           <- Shared dark theme, responsive grid, and animations
│   ├── common.js           <- Shared navbar toggle, scroll animations, status pill, toasts
│   └── script.js           <- Analyzer logic: samples, file drop, API calls, demo scan, history
├── server.js               <- Node.js + Express backend server & AI integration
├── package.json            <- Project name, start command ("npm start"), and installed packages
├── package-lock.json       <- Exact locked versions of installed packages
├── vercel.json             <- Tells Vercel how to serve static files (public/) vs backend (server.js)
├── .env                    <- Your private local API keys (NEVER uploaded to GitHub)
├── .env.example            <- Safe template showing variable names without real keys
├── .gitignore              <- Lists files Git must skip (.env, node_modules/)
├── README.md               <- Quick setup and hosting summary for GitHub
└── COMPLETE_GUIDE.md       <- This learning guide
```

*(Note: `node_modules/` holds downloaded third-party packages like Express, and `.git/` stores your Git commit history. Both are managed automatically.)*

---

## 3. How This Website Works (Step by Step)

### Step A: Starting the App Locally (`npm start`)
When you run `npm start`, Node.js executes `server.js`:
1. `require('dotenv').config()` reads your `.env` file into `process.env.GEMINI_API_KEY` and `process.env.GROK_API_KEY`.
2. Express (`const app = express()`) creates the web server.
3. Security and parsing middleware are attached:
   - `app.disable('x-powered-by')` hides the Express framework header.
   - `app.set('trust proxy', 1)` lets the server read HTTPS headers correctly behind Vercel's proxy.
   - `cors(...)` restricts cross-origin browser requests to `https://resume.cloudkit.tech`, `*.onrender.com`, and `localhost`.
   - `express.json({ limit: '1mb' })` reads incoming JSON payloads.
4. `app.listen(PORT)` starts listening on `http://localhost:3000` when run directly. When Vercel imports `server.js`, `require.main === module` is `false`, so it skips `app.listen` and exports `app` (`module.exports = app`) as a serverless function instead.

### Step B: Loading Pages & Animations
1. Visiting `/` loads `public/index.html` and `public/style.css`.
2. **Animations & Motions**:
   - **Ambient background**: Three blurred CSS `.orb` elements drift slowly using `@keyframes`, layered under a faint CSS grid (`.grid-overlay`).
   - **Hero preview card**: A JavaScript loop in `index.html` cycles through 3 sample roles every 4.8 seconds, updating the SVG `strokeDashoffset` on `#heroRing` and counting up the percentage via `window.animateNumber()` in `common.js`.
   - **Scroll reveals**: `common.js` uses the browser's `IntersectionObserver` API to watch `.reveal` elements. When a card scrolls into view, it adds the `.visible` class, triggering a smooth CSS opacity and slide-up transition.
   - **Reduced motion**: `@media (prefers-reduced-motion: reduce)` in `style.css` disables animations for users who turn off motion in their OS settings.
   - **Live status pill**: On every page load, `common.js` calls `fetch('/health')` and sets the header status dot to green (`AI Ready`) or blue (`Demo Ready`).

### Step C: Analyzing a Resume (`/analyzer`)
1. On `analyzer.html`, the user can:
   - Paste text directly, click **Load Backend Sample** / **Load PM Sample**, or drag and drop `.txt`/`.md` files (handled by the browser's `FileReader` API in `script.js`).
   - Pick a scoring mode (`Balanced ATS`, `Strict Enterprise`, or `Coaching`).
2. **Option 1 — Analyze with AI (`runAgent()`)**:
   - `script.js` sends a `POST /api/match` request with `{ resume, jd, mode }`.
   - `server.js` calls the AI provider (explained in Section 5) and returns `{ data: { score, summary, matched_keywords, missing_keywords, suggestions } }`.
3. **Option 2 — Run Local Keyword Demo (`runLocalDemo()`)**:
   - Runs 100% inside the browser without calling the server or using API credits.
   - Splits the job description into keywords with a regex, filters out common filler words (`with`, `and`, `experience`, etc.), checks how many appear in the resume, calculates a percentage, and fills sample bullet templates.
4. **Displaying & Saving Results (`renderResults()`)**:
   - Calculates `targetOffset = circumference - (score / 100) * circumference` (where `circumference = 408.4` for an SVG circle of radius `65`), reveals `#results`, forces a browser layout reflow (`void arc.getBoundingClientRect()`), and transitions the gradient ring (`#scoreArc`).
   - Renders green **Matched Keywords** and red **Missing Keywords** chips, plus **Suggested Bullet Rewrites** with one-click **Copy** buttons (`navigator.clipboard.writeText`).
   - **Download `.md Report`**: Builds a Markdown string in memory, wraps it in a `Blob`, and triggers a browser file download.
   - **Recent Scans**: Saves up to 6 unique scans inside the browser's `localStorage` (`resumematch_history_v1`). Clicking a saved card restores the inputs and report with `saveHistory = false` so it never creates duplicate history entries.

---

## 4. Tech Stack Breakdown (And Why Each Piece Was Used)

| Technology | Role | Why It Was Chosen |
| --- | --- | --- |
| **HTML5 & CSS3** | Page structure, glassmorphism UI, responsive layout, animations | Zero build step, loads instantly, full control over SVG rings and `@keyframes` motions without external UI libraries. |
| **Vanilla JavaScript (ES6+)** | Browser interactivity, `fetch()`, `FileReader`, `localStorage` | No framework overhead (no React/Webpack compile step needed for a focused 2-page tool). |
| **Node.js** | Server runtime | Lets you use JavaScript on both the frontend and backend, with built-in `fetch()` for calling AI APIs. |
| **Express (`^5.3.0`)** | Backend web framework | Minimal, industry-standard router for `/api/match`, `/health`, and static file serving in ~170 lines of code. |
| **`dotenv` (`^18.0.10`)** | Reads `.env` into `process.env` | Keeps secret API keys out of source code during local development. |
| **`cors` (`^2.8.6`)** | Cross-Origin Resource Sharing middleware | Controls which website domains are allowed to call your backend API. |
| **Google Gemini API** | Primary AI analyzer (`gemini-3.5-flash-lite`) | Fast, low-latency text reasoning with reliable JSON formatting and generous free-tier access. |
| **Groq / xAI Grok API** | Automatic fallback AI (`openai/gpt-oss-120b` or `grok-beta`) | Ensures the site keeps working even if Gemini hits a rate limit or temporary outage. |
| **Git & GitHub** | Version control & cloud code hosting | Tracks every change cleanly and triggers automatic Vercel deployments whenever you push to `main`. |
| **Vercel** | Production hosting + CDN + SSL | Hosts both static files (`public/`) and serverless Node (`server.js`) for free, with unlimited custom domains and automatic HTTPS. |
| **`get.tech` DNS** | Domain registrar (`cloudkit.tech`) | Manages the `CNAME` DNS record pointing `resume.cloudkit.tech` to Vercel. |

---

## 5. AI Integration & Security Deep Dive

### How the Prompt Forces Structured Data
AI models normally reply in conversational paragraphs. To render a score ring, keyword chips, and individual copyable bullets, our frontend needs **exact data fields**, not a wall of text.

In `server.js`, `/api/match` sends a structured prompt containing:
1. The selected scoring strictness (`modeInstruction`).
2. Step-by-step instructions (extract JD terms → check Resume → score 0–100 → 1–2 sentence summary → 3 direct bullets avoiding buzzwords like `"spearheaded"` or `"synergy"`).
3. An explicit instruction: `RETURN ONLY VALID JSON IN THIS EXACT FORMAT` with `"score"`, `"summary"`, `"matched_keywords"`, `"missing_keywords"`, and `"suggestions"`.

When the model replies, `server.js` strips any accidental markdown fences (`` ```json `` / `` ``` ``) and parses it with `JSON.parse(text)`.

### Automatic Primary → Fallback Routing
Inside `POST /api/match`:
1. **Try Gemini first**: Calls `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent` with `process.env.GEMINI_API_KEY`.
2. **Catch errors → Fallback**: If `GEMINI_API_KEY` is missing or Gemini returns an HTTP error (e.g., `429` rate limit or `404`), the `catch` block reads `process.env.GROK_API_KEY`:
   - If the key starts with `gsk_`, it automatically sends an OpenAI-compatible request to **Groq** (`https://api.groq.com/openai/v1/chat/completions`, model `openai/gpt-oss-120b`).
   - Otherwise, it sends the request to **xAI Grok** (`https://api.x.ai/v1/chat/completions`, model `grok-beta`).
3. Only `{ data: result }` is returned to the browser, so internal model names and provider details stay private on the backend.

### Why Keys Never Leak
- `.env` is listed in `.gitignore`, so Git never tracks or pushes it to GitHub.
- On Vercel, keys are stored encrypted inside **Settings → Environment Variables** and injected into `process.env` only on the server during execution.
- `GET /health` only outputs booleans (`geminiConfigured: true/false`), never the keys themselves.

---

## 6. Deployment & Custom Domain (`resume.cloudkit.tech`)

### How `vercel.json` Routes Traffic
Vercel serves static assets from its global CDN and runs backend routes as serverless functions. `vercel.json` splits traffic cleanly:
- `/api/(.*)`, `/health`, `/webhook/(.*)` → routed to `@vercel/node` (`server.js`)
- `/analyzer` → served directly from `/public/analyzer.html`
- `/` → served directly from `/public/index.html`
- `/(.*)` (like `/style.css`, `/script.js`, `/common.js`) → served directly from `/public/$1`

### Deploying & Updating
1. Every time you edit code locally, push it to GitHub:
   ```bash
   git add .
   git commit -m "Describe your change"
   git push origin main
   ```
2. Vercel detects the push on `ratandeep1017/resumematch` and automatically rebuilds and deploys.
3. **Important rule on Vercel**: Adding or editing Environment Variables does **not** affect an already-built deployment. Always click **Deployments → `⋯` → Redeploy** after changing keys.

### How the Custom Domain Works (`get.tech` → Vercel)
1. In **Vercel → Settings → Domains**, adding `resume.cloudkit.tech` generates a unique CNAME target (`05935dd244c1bacb.vercel-dns-017.com`).
2. In **`get.tech` → `cloudkit.tech` → Manage DNS**, creating a **CNAME** record with Host `resume` and Value `05935dd244c1bacb.vercel-dns-017.com` tells the internet: *"Anyone asking for `resume.cloudkit.tech` should go to Vercel's servers."*
3. **Why DNS takes time (TTL)**: DNS records carry a **TTL** (Time To Live). `get.tech` defaults to `14400` seconds (4 hours). If the subdomain previously pointed elsewhere (like Render), resolvers cache those old IPs until the TTL expires before Vercel can confirm ownership and issue an HTTPS certificate.

---

## 7. Real Bugs We Debugged (Good Lessons for Beginners)

- **CSS overriding SVG attributes**: `.ring-progress` in `style.css` originally forced `stroke: url(#ringGrad)`, which only existed on `index.html`, causing the Analyzer ring (`#scoreGrad`) to look blank. Fix: explicitly set `#scoreArc { stroke: url(#scoreGrad); }`.
- **Duplicate history entries**: Clicking an item in Recent Scans called `renderResults()`, which saved a new copy to `localStorage`. Fix: added a `saveHistory` flag (`false` when restoring) plus deduplication.
- **Outdated AI model names**: `gemini-1.5-flash` and `gemini-2.5-flash` returned `404` for new keys; checking the `/v1beta/models` list revealed `gemini-3.5-flash-lite` (and `openai/gpt-oss-120b` on Groq).
- **Provider prefix mismatch**: A `gsk_...` key belongs to Groq (`api.groq.com`), not xAI (`api.x.ai`). Detecting `startsWith('gsk_')` routed it to the right endpoint automatically.
- **Vercel env vars after deploy**: `/health` kept returning `false` until we triggered a **Redeploy** after saving keys in Vercel.
