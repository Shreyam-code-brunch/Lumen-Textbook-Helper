# Lumen Textbook AI — Vercel Deployment Guide

## Deploying to Vercel

1. Extract `lumen-textbook-ai-vercel.zip` and push it to a Git repository (GitHub / GitLab / Bitbucket) or run `npx vercel` inside the extracted folder.
2. Vercel will automatically detect `vercel.json`:
   - **Build Command:** `npm run build` (`vite build`)
   - **Output Directory:** `dist`
   - **Serverless API Entry:** `api/index.ts` (routes all `/api/*` endpoints)
3. In your Vercel project dashboard, go to **Settings → Environment Variables** and add:
   - `GEMINI_API_KEY` = your Google Gemini API key
4. Redeploy (or run `npx vercel --prod`) and visit `/api/health` to verify `ok: true` and `hasGeminiKey: true`.

## Notes for Vercel Serverless Limits

- Vercel Serverless Functions enforce a 4.5 MB request body limit on HTTP payloads (for PDF, photo, and voice uploads). Keep uploaded PDFs/images/audio clips under ~4 MB when hosted on Vercel.
- Serverless function timeout is configured to `60` seconds in `vercel.json` for AI generation endpoints.

## Local Development

```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY inside .env
npm run dev
```
