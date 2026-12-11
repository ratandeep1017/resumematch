const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = [
    'https://resume.cloudkit.tech',
    'http://resume.cloudkit.tech',
    process.env.APP_URL
].filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (
            !origin ||
            allowedOrigins.includes(origin) ||
            /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin) ||
            /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
        ) {
            return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
    }
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// In-memory ring buffer for recent webhook events (for the Webhook Lab UI)
const webhookLogs = [];
const MAX_WEBHOOK_LOGS = 25;

// --- PAGE ROUTES (Multi-page clean URLs) ---
app.get('/analyzer', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'analyzer.html'));
});

// --- HEALTH CHECK (for hosting platforms) ---
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        providers: {
            geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_key_here'),
            grokConfigured: Boolean(process.env.GROK_API_KEY && process.env.GROK_API_KEY !== 'your_grok_key_here')
        }
    });
});

// --- WEBHOOK ENDPOINTS ---
app.post('/webhook/test', (req, res) => {
    const payload = req.body;
    if (!payload || !payload.event) {
        return res.status(400).json({ status: "rejected", reason: "missing 'event' field" });
    }
    const entry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        receivedAt: new Date().toISOString(),
        event: payload.event,
        payload
    };
    webhookLogs.unshift(entry);
    if (webhookLogs.length > MAX_WEBHOOK_LOGS) {
        webhookLogs.pop();
    }
    console.log(`[WEBHOOK RECEIVED] Event: ${payload.event}`, payload);
    res.status(200).json({ status: "logged", event: payload.event, id: entry.id });
});

app.get('/webhook/logs', (req, res) => {
    res.json({ count: webhookLogs.length, logs: webhookLogs });
});

app.delete('/webhook/logs', (req, res) => {
    webhookLogs.length = 0;
    res.json({ status: 'cleared' });
});

// --- ATS MATCHER ENDPOINT ---
app.post('/api/match', async (req, res) => {
    const { resume, jd, mode = 'balanced' } = req.body || {};
    if (typeof resume !== 'string' || typeof jd !== 'string' || !resume.trim() || !jd.trim()) {
        return res.status(400).json({ error: "Resume and JD are required" });
    }
    if (resume.length > 50000 || jd.length > 50000) {
        return res.status(400).json({ error: "Input text exceeds maximum length (50,000 characters)" });
    }

    const modeInstruction = mode === 'strict'
        ? 'Use strict enterprise ATS scoring: penalize missing required skills and exact keyword mismatches heavily.'
        : mode === 'growth'
            ? 'Use coaching-oriented scoring: recognize transferable skills while highlighting critical keyword gaps.'
            : 'Use standard balanced ATS scoring.';

    const prompt = `
    You are a technical recruiter and resume editor.
    ${modeInstruction}
    Compare the Resume and Job Description below.
    Step 1: Extract technical and domain keywords from the JD.
    Step 2: Identify matching keywords in the Resume.
    Step 3: List matched and missing keywords.
    Step 4: Score the match from 0 to 100.
    Step 5: Write 1 to 2 plain sentences summarizing the fit and main gaps.
    Step 6: Write 3 clear, direct resume bullets (avoid buzzwords like "spearheaded", "synergy", "leveraged", or "orchestrated") that work the missing keywords into concrete work.

    RETURN ONLY VALID JSON IN THIS EXACT FORMAT (No markdown, no extra text):
    {
        "score": 85,
        "summary": "Strong backend foundation, missing cloud orchestration and webhook experience.",
        "matched_keywords": ["Node.js", "Express", "REST APIs"],
        "missing_keywords": ["AWS", "Webhooks"],
        "suggestions": ["Bullet 1...", "Bullet 2...", "Bullet 3..."]
    }

    JD: ${jd}
    RESUME: ${resume}
    `;

    try {
        if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_key_here') {
            throw new Error("GEMINI_API_KEY is not configured");
        }

        console.log("Attempting Gemini API...");
        const geminiModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
        const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        if (!geminiResponse.ok) {
            const errText = await geminiResponse.text();
            throw new Error(`Gemini API failed (${geminiResponse.status}): ${errText}`);
        }

        const geminiData = await geminiResponse.json();
        let text = geminiData.candidates[0].content.parts[0].text;
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const result = JSON.parse(text);

        return res.json({ data: result });
    } catch (error) {
        console.log("Gemini failed, switching to fallback...", error.message, error.cause ? error.cause.code || error.cause.message : '');

        try {
            const fallbackKey = process.env.GROK_API_KEY;
            if (!fallbackKey || fallbackKey === 'your_grok_key_here') {
                throw new Error("No valid fallback API key provided");
            }

            const isGroq = fallbackKey.startsWith('gsk_');
            const fallbackUrl = isGroq
                ? 'https://api.groq.com/openai/v1/chat/completions'
                : 'https://api.x.ai/v1/chat/completions';
            const fallbackModel = process.env.GROK_MODEL || (isGroq ? 'openai/gpt-oss-120b' : 'grok-beta');
            const fallbackName = isGroq ? `Groq API (${fallbackModel})` : `Grok API (${fallbackModel})`;

            const fallbackResponse = await fetch(fallbackUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${fallbackKey}`
                },
                body: JSON.stringify({
                    model: fallbackModel,
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.2
                })
            });

            if (!fallbackResponse.ok) {
                const errText = await fallbackResponse.text();
                throw new Error(`${fallbackName} failed (${fallbackResponse.status}): ${errText}`);
            }

            const fallbackData = await fallbackResponse.json();
            let text = fallbackData.choices[0].message.content;
            text = text.replace(/```json/g, '').replace(/```/g, '').trim();
            const result = JSON.parse(text);

            return res.json({ data: result });
        } catch (fallbackError) {
            console.error("Both APIs failed:", fallbackError.message, fallbackError.cause ? fallbackError.cause.code || fallbackError.cause.message : '');
            res.status(500).json({
                error: "AI analysis failed. Check your API keys in .env, or use Local Keyword Demo."
            });
        }
    }
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

module.exports = app;
