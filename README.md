<div align="center">

# 🎧 KyaKaha

**Ask any document anything. In your language. With receipts.**

[![Node](https://img.shields.io/badge/node-18%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Sarvam AI](https://img.shields.io/badge/built_on-Sarvam_AI-5b8cff)](https://sarvam.ai)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

*Photograph a notice, bill, or letter — KyaKaha reads it back, answers questions about it,
and refuses to invent what isn't there.*

</div>

---

## Why this exists

Every day, millions of people receive documents they can't act on confidently:
a school notice with fee rules, an electricity bill with tariff changes,
a prescription with dosage instructions — often written in a language or register
they're not fluent in.

Generic chatbots "help" by confidently making things up. **That is worse than
no answer** when the question is *"do I really owe this money?"*

KyaKaha is built around a different promise:

> **It never tells you something the document doesn't say.**

Every answer cites the exact line it came from. If the answer isn't in the
document, KyaKaha says so — instead of inventing something plausible.

## How it works

```
📸 photo ──► 👁 Document AI Parse ──► 🧠 grounded Q&A ──► 🔊 spoken answer
             (text + layout)         (cites its sources)   (11+ languages)
```

| Stage | What happens | Sarvam product |
|---|---|---|
| **Extract** | Document text is read with layout, reading order and tables preserved | Document AI (Sarvam Vision) |
| **Understand** | Questions are answered strictly from the extracted text | sarvam-105b |
| **Cite** | Each answer is traced back to the exact document lines that support it | custom matching layer |
| **Speak** | The answer is read aloud in the user's language | Bulbul v4 Flash |

## The demo (60 seconds)

**Try it live: [kyakaha.vercel.app](https://kyakaha.vercel.app)**

1. **Upload** — drop in a photo of any notice, bill, or letter
2. **Ask** — "what is the last date to pay?" → grounded answer with the source line shown
3. **Challenge it** — ask something the document doesn't cover → honest refusal
4. **Listen** — every answer can be spoken, in 11+ Indian languages

## What makes it different

Most document-AI demos stop at extraction. KyaKaha closes the loop on **trust**:

- **Citation-anchored answers** — every claim is traceable to a line in the source
- **Refusal as a feature** — "this is not in the document" is a designed behavior, not a fallback
- **Language-first UX** — built for users who think in Indic languages, not English-first users with a translation layer
- **Mobile-first** — designed for the phone camera, not the desktop

## Run it

```bash
git clone https://github.com/nikolas-sapa/kyakaha
cd kyakaha
npm install

# add your Sarvam API key
echo 'SARVAM_API_KEY=your_key' > .env

node server.js
# → http://localhost:3000
```

Get a free key at [indus.sarvam.ai](https://indus.sarvam.ai).

## Architecture

![KyaKaha architecture](public/architecture.svg)

## Stack

- **Frontend** — vanilla HTML/CSS/JS, zero framework, instant load
- **Backend** — Node.js + Express
- **AI** — Sarvam Document AI (parse), sarvam-105b (grounded Q&A), Bulbul v4 (speech)

## Roadmap

- [ ] Streaming answers (SSE) for faster perceived response
- [ ] Handwritten-document support testing (prescriptions, forms)
- [ ] Public hosted demo link
- [ ] Multi-document sessions

---

<div align="center">

Built with 🎧 and [Sarvam AI](https://sarvam.ai) — *AI for all from India*

</div>
