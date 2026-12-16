# Practice Room

Practise speaking your answers out loud and get honest feedback.

**Live app:** https://practice-room-ai.vercel.app

1. Say what you're preparing for (for example "a .NET developer interview" or "management and leadership questions"). The AI suggests the 5 questions you're most likely to be asked.
2. Pick a question, or type your own.
3. Record your answer (up to 2 minutes).
4. Get a score out of 10, feedback, tips, what you said, and a model answer to compare against. Past attempts are kept in your browser.

Audio is transcribed by `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`, with your goal and question as context so technical terms are heard correctly. The answer is then scored by `nvidia/nemotron-3-ultra-550b-a55b`. Both run on [NVIDIA NIM](https://build.nvidia.com).

Built with Next.js (App Router), plain CSS, and the React Bits `CountUp` component. Works in Chrome and Edge on desktop; needs microphone access.

## Install on your phone

Practice Room is an installable web app (PWA). Open the deployed site, then:

- **Android (Chrome):** menu (three dots) → **Add to Home screen** → **Install**.
- **iPhone (Safari):** Share button → **Add to Home Screen**.

It opens full screen like a normal app. It needs an internet connection, since scoring runs on NVIDIA's API.

## Run locally

```bash
npm install
npm run dev
```

Create `.env.local` with the variables below, then open http://localhost:3000.

## Environment variables

| Name | Required | Value |
| --- | --- | --- |
| `NVIDIA_API_KEY` | yes | Your NVIDIA NIM API key (`nvapi-…`) |
| `NVIDIA_TRANSCRIBE_MODEL` | no | Defaults to `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` |
| `NVIDIA_SCORE_MODEL` | no | Defaults to `nvidia/nemotron-3-ultra-550b-a55b` |
| `NVIDIA_FALLBACK_MODEL` | no | Used when a call to another model fails or takes over 35s. Defaults to `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` |
| `APP_ACCESS_CODE` | recommended | Any long random string. When set, the app opens on an access-code screen and the API refuses requests without the code, so a public URL can’t spend your NVIDIA credits. Share it only with people you want to use the app. |

## Deploy on Vercel

1. Import this repository in Vercel (framework preset: Next.js, no build settings to change).
2. Add the environment variables above under **Settings → Environment Variables**.
3. Deploy. Open the site, enter the access code once (it's saved in the browser), and start practising.

The API routes allow up to 60 seconds per request. A full 2-minute recording is about 3.8 MB, under Vercel's 4.5 MB request limit.
