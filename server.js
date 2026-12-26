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
    // Extract all text content from the result structure
    const pages = results.pages || results.result?.pages || [];
    let text = '';
    for (const page of pages) {
      if (page.markdown) text += page.markdown + '\n\n';
      else if (page.text) text += page.text + '\n\n';
      else if (page.blocks) {
        for (const block of page.blocks) text += (block.text || '') + '\n';
      }
    }
    if (!text) text = JSON.stringify(results).slice(0, 2000);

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

    const answer = completion.choices?.[0]?.message?.content || '(no answer)';
    res.json({ answer });
  } catch (e) {
    console.error('ask error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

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
        language_code: 'hi-IN',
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

const server = app.listen(PORT, () => {
  console.log(`KyaKaha server on http://localhost:${PORT}`);
  if (!SARVAM_KEY) console.warn('WARNING: SARVAM_API_KEY not set — set it in .env');
});
