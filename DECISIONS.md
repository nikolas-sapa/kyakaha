# Sarvam Year-End Hackathon — Decision Log

## 2026-12-26 — Concept selection

**Chosen: "KyaKaha" (क्या कहा — "what did it say") — voice-first document explainer for India.**

Photograph any document (school notice, bill, prescription, govt letter) → app extracts text
(Sarvam Vision / Document AI) → answers questions in plain language, in your own language,
with a hard rule: it refuses to claim anything not stated in the document → speaks the answer.

### Why this concept (evidence)

1. **Judge rubric fit** — official scoring: "Does it work?" / "Sarvam depth" / "Usefulness" /
   "Originality" / "Polish". A grounded voice-document pipeline uses multiple Sarvam products
   (Document AI parse, chat completions, TTS) and has an obvious live demo.
2. **Anti-algorithm** — the field will mostly build chatbots/wrappers around generic prompts.
   A citation-disciplined reader with refusal behavior + Indic-language focus is structurally
   different, not just a different skin.
3. **India-specific utility** — low-literacy users, English-first govt/bank documents, elder users.
   Matches the playbook's "social problem first" screen.
4. **Verifiable** — refusal behavior is testable: ask about something not in the document, get a
   refusal. This is the playbook's "proof vs claims" edge.

### Alternatives considered (rejected)

- Generic "voice agent for farmers" — too broad, same as many Devpost entries.
- "Translation app" — commodity, Sarvam examples already show it.
- "Study buddy" — crowded, no clear wedge.

### Track

**Open Initiative** (the honest fit; resolution tracks are contrived here).

## Build status

- Node/Express server with 3 endpoints wired to real Sarvam APIs:
  - `POST /api/extract` → Document AI parse (job-based: submit → poll → results)
  - `POST /api/ask` → sarvam-105b chat completions (grounded, refusal-prompted)
  - `POST /api/tts` → Bulbul v4 Flash
- Server verified running; extract/ask return graceful errors when no key.
- **Blocker:** need the Indus API key from the user to make real calls.

## Next steps

1. User creates Indus API key → set `SARVAM_API_KEY` in `.env`.
2. Test full flow with a real document photo.
3. Record 15-second demo for the Tally checkpoint.
4. Prepare README, pitch, submission.
