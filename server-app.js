// KyaKaha server — grounded document Q&A with Sarvam AI
// Reads a document (photo/PDF), answers questions only from it, speaks the answer.
require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

const SARVAM_KEY = process.env.SARVAM_API_KEY || '';
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- helpers ----------
async function sarvamFetch(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  if (!res.ok) {
    const err = new Error(`Sarvam API ${res.status}: ${typeof body === 'string' ? body : JSON.stringify(body).slice(0, 500)}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

function authHeaders(extra = {}) {
  return {
    'api-subscription-key': SARVAM_KEY,
    ...extra,
  };
}

// ---------- Document extraction (Sarvam Vision / Document AI) ----------
app.post('/api/extract', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    // 1. Submit the parse job
    const form = new FormData();
    form.append('file', new Blob([req.file.buffer]), req.file.originalname || 'document.jpg');
    // Let the model auto-detect; Sarvam Vision handles Indic + English

    const submitRes = await fetch('https://api.sarvam.ai/doc-ai/v1/job/parse', {
      method: 'POST',
      headers: { 'api-subscription-key': SARVAM_KEY },
      body: form,
    });
    const submitBody = await submitRes.json();
    if (!submitRes.ok) {
      return res.status(submitRes.status).json({ error: 'Parse submit failed', detail: submitBody });
    }

    // 2. Poll for the result (max ~60s)
    const jobId = submitBody.job_id;
    let status = null;
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const st = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${jobId}/status`, {
        headers: authHeaders(),
      }).then(r => r.json());
      status = st.status || st.job_status;
      if (status === 'completed' || status === 'partially_completed') break;
      if (status === 'failed' || status === 'rejected') {
        return res.status(500).json({ error: 'Document parsing failed', status });
      }
    }
    if (!status || (status !== 'completed' && status !== 'partially_completed')) {
      return res.status(504).json({ error: 'Timed out waiting for parse result' });
    }

    // 3. Fetch the parsed text
    const resultsRes = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${jobId}/results`, {
      headers: authHeaders(),
    });
    const results = await resultsRes.json();
    // Extract text from every page, in reading order
    const docs = results.documents || [];
    const parts = [];
    for (const doc of docs) {
      for (const page of (doc.pages || [])) {
        const blocks = (page.blocks || []).slice().sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0));
        for (const b of blocks) if (b.text) parts.push(b.text);
      }
    }
    const text = parts.join('\n');

    res.json({ text, jobId });
  } catch (e) {
    console.error('extract error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ---------- Question answering (Sarvam 105B, grounded) ----------
app.post('/api/ask', async (req, res) => {
  try {
    const { question, document } = req.body;
    if (!question || !document) return res.status(400).json({ error: 'question and document required' });

    let answer = '';
    // Retry once on transient failures (cold start, 429, 5xx)
    for (let attempt = 0; attempt < 2 && !answer; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1500));
      try {
        const completion = await sarvamFetch('https://api.sarvam.ai/v1/chat/completions', {
          method: 'POST',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            model: 'sarvam-105b',
            messages: [
              {
                role: 'system',
                content: `You are a careful document-reading assistant. The user will give you a document. Answer ONLY from facts stated in the document.

RULES:
1. If the answer is in the document, answer concisely in the same language the question was asked in.
2. If the answer is NOT in the document, say exactly: "This is not in the document." (in the question's language) and stop.
3. Never add outside knowledge, guesses, or invented details.
4. Quote the relevant phrase from the document when answering.

DOCUMENT:
${document}`,
              },
              { role: 'user', content: question },
            ],
            temperature: 0.1,
          }),
        });
        answer = (completion.choices?.[0]?.message?.content || '').trim();
      } catch (err) {
        if (attempt === 1) throw err;
        console.error('ask attempt 1 failed, retrying:', err.message);
      }
    }
    if (!answer) answer = '(no answer — please try again)';

    // Find which document sentences the answer draws from, so the UI can
    // highlight the exact source lines behind the answer.
    const sources = findSourceSentences(document, answer);

    res.json({ answer, sources });
  } catch (e) {
    console.error('ask error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// Match sentences from the document that appear (substantially) in the answer,
// or that the answer paraphrases closely. Simple, inspectable heuristic.
function findSourceSentences(document, answer) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const sentences = document
    .split(/(?<=[.!?।])\s+|\n+/)
    .map(s => s.trim())
    .filter(s => s.length > 3);
  const answerLower = norm(answer);
  const hits = [];
  for (const s of sentences) {
    const words = norm(s).split(' ').filter(w => w.length > 3);
    if (words.length === 0) continue;
    // A sentence counts as the source if a meaningful share of its words
    // appear in the answer (paraphrase-tolerant match).
    const found = words.filter(w => answerLower.includes(w)).length;
    const share = found / words.length;
    if (share >= 0.6) hits.push({ sentence: s, confidence: share });
  }
  // Highest overlap first, keep top 3
  hits.sort((a, b) => b.confidence - a.confidence);
  return hits.slice(0, 3);
}

// ---------- Text to speech (Bulbul v4) ----------
app.post('/api/tts', express.json(), async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'text required' });

    const ttsRes = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        text: text.slice(0, 2400),
        model: 'bulbul:v4-flash',
        language_code: req.body.language || 'hi-IN',
      }),
    });
    const data = await ttsRes.json();
    if (data.audios && data.audios[0]) {
      res.json({ audio: data.audios[0] }); // base64 WAV
    } else {
      res.status(500).json({ error: 'TTS returned no audio', data });
    }
  } catch (e) {
    console.error('tts error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, key: SARVAM_KEY ? 'configured' : 'missing' });
});

// Listen only when run directly (node server-app.js); on Vercel the app is exported.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`KyaKaha server on http://localhost:${PORT}`);
    if (!SARVAM_KEY) console.warn('WARNING: SARVAM_API_KEY not set — set it in .env');
  });
}

module.exports = app;
