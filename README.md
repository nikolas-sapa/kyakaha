# KyaKaha 🎧 — ask any document, in your language

**KyaKaha** (क्या कहा — "what did it say") is a voice-first document explainer.
Photograph a notice, bill, or letter. Ask it anything, in your own language.
Every answer is grounded in the document — it **refuses to invent** what isn't there.

## The problem it solves

Millions of people receive official documents they can't fully read — school notices,
bills, prescriptions, government letters — often written in a language or register
they're uncomfortable with. Existing tools translate, but don't *understand*, and
chatbots confidently invent facts. For a parent deciding whether a school notice
really requires payment, "probably" isn't good enough.

KyaKaha answers three questions for every document:
1. **What does it say?** — extracted text, in plain language
2. **What does it mean for me?** — grounded Q&A, answerable in the user's language
3. **Can I trust it?** — every answer cites the exact source lines it came from,
   and unsupported questions get an honest "this is not in the document"

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Browser (mobile-first UI)                          │
│  • photo/drag-drop upload     • voice questions     │
│  • source-highlighted answers                       │
└──────────────┬──────────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────────┐
│  Node.js server (Express)                           │
│                                                     │
│  /api/extract ──► Document AI Parse (Sarvam Vision) │
│  /api/ask     ──► sarvam-105b grounded Q&A          │
│  /api/tts     ──► Bulbul v4 Flash spoken replies    │
└─────────────────────────────────────────────────────┘
```

## How to run

```bash
npm install
SARVAM_API_KEY=your_key node server.js
# open http://localhost:3000
```

Get a key at [indus.sarvam.ai](https://indus.sarvam.ai).

## How it works

1. **Extract** — the document photo is sent to Sarvam's Document AI Parse API,
   which returns the text with layout and reading order preserved.
2. **Ground** — questions and the extracted text go to sarvam-105b with a strict
   system prompt: answer only from the document, refuse otherwise.
3. **Cite** — the server matches the answer back to the document's sentences,
   so the UI can show *which lines* the answer came from.
4. **Speak** — Bulbul v4 Flash reads the answer aloud.

## Why it's honest

Most AI demos show the happy path. KyaKaha's core mechanism is the *refusal*:
when a question can't be answered from the document, it says so instead of
inventing an answer. That's the whole point — trust you can check.
