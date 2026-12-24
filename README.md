# ⚡ TypeFlow — Minimalist & High-Performance Typing Speed Platform

> A sleek, distraction-free typing speed test engineered for mechanical keyboard enthusiasts and competitive speed typists.

---

## ✨ Features

- **Fluid Typography & Animated Caret**: Smooth-gliding cursor with zero layout shift and customizable caret styles (`line`, `block`, `underline`).
- **3-Line Fixed Viewport**: Automatically rolls text forward smoothly as you type line-by-line, keeping your upcoming words directly in view.
- **Procedural Mechanical Audio Synthesizer**: Built with Web Audio API for instantaneous response (<5ms latency) and zero external audio asset dependencies:
  - 🔊 **Thock** — Deep acoustic linear switch (Gateron Ink / Holy Panda profile)
  - ⚡ **Clicky** — Sharp tactile mechanical click (Cherry MX Blue profile)
  - ⌨️ **Typewriter** — Heavy vintage striker impact and mechanical resonance
  - 🫧 **Bubble** — Soft popping tonal feedback
  - 🔇 **Silent / Mute** — Instant toggle
- **Rich Test Modes**:
  - **Time**: 15s, 30s, 60s, 120s
  - **Words**: 10, 25, 50, 100 words
  - **Quote**: Curated quotes categorized into Short, Medium, Long with author attribution
  - **Custom**: Practice any custom text, paragraph, or code snippet
  - **Punctuation & Numbers**: Toggleable modifiers for extra challenge
- **Live & Post-Test Analytics**:
  - Live real-time WPM, Accuracy %, and countdown counter
  - Hero stats: Net WPM, Accuracy %, Raw WPM, Consistency %
  - Character breakdown: Correct / Incorrect / Extra / Missed
  - Performance Tier Rank Badges (from *Novice Practitioner* to *Transcendent Typist > 120 WPM*)
  - **High-DPI Canvas Performance Chart**: Second-by-second WPM & Raw WPM curves with interactive hover tooltips and red error markers
- **Themes**:
  - ⬛ **Midnight Carbon** (Default sleek dark)
  - ⚡ **Cyberpunk Neon** (Vibrant cyber cyan & magenta)
  - 🌅 **Sunset Amber** (Warm twilight hues)
  - ❄️ **Nordic Glacier** (Nord palette cold blues)
  - 🍵 **Matcha Forest** (Calm organic greens)
  - 📄 **Crisp Paper** (Clean bright minimalist light mode)
- **Local Persistence & PB Tracking**:
  - Automatically records Personal Bests (PB) per mode in `localStorage`
  - Celebratory banner and header crown badge when breaking records
  - Comprehensive history modal with table of all past runs
- **Keyboard Shortcuts**:
  - `Tab` + `Enter`: Instant restart test
  - `Esc`: Reset / cancel current test
  - `Tab` / `Enter`: Next test on results screen
  - `Shift` + `Alt` + `Z`: Toggle Zen Mode (hides all surrounding UI)

---

## 🤖 AI Typing Coach (Vercel `/api/coach` + Gemini)

After completing a typing test, click the **Coach** button on the results screen to send:
- the target `passage`
- what you actually `typed`
- your app-calculated `wpm` and `accuracy` (never calculated by the AI)

to your own Vercel serverless function at [`api/coach.js`](api/coach.js), which calls Gemini using prompts stored in [`prompts.js`](prompts.js) and displays your **3 weakest keys** and **1 short tip**.

### Environment Setup (Keep Your Key Secret)
- **Never** put your Gemini API key in code, `index.html`, or GitHub.
- Copy `.env.example` to `.env.local` for local testing with `vercel dev`.
- On Vercel, add `GEMINI_API_KEY` under **Project Settings → Environment Variables** (as a **Secret**).
- Optional: set `GEMINI_MODEL` (defaults to `gemini-3.8-flash`) or `COACH_PROMPT_VERSION` (`v1` or `v2`).

### Editing & Comparing Prompts
All prompts live in `prompts.js` (`v1` baseline vs `v2` edited precision-drill prompt). To run a live before/after comparison against Gemini with your own key:

```powershell
$env:GEMINI_API_KEY="your-key"
npm run compare-prompts
```

### Automated Tests
```bash
npm test
```

---

## 🚀 Deployment to Netlify

### Option 1: Instant Netlify Drop (Zero Setup)
1. Open [Netlify Drop](https://app.netlify.com/drop) in your browser.
2. Drag and drop the `typeflow.zip` file (or the `typeflow` folder) into the browser window.
3. Your site is live immediately with a global HTTPS `.netlify.app` URL!

### Option 2: Using the Netlify CLI / Token
If you have a Netlify account:
```bash
# Set your Netlify auth token
$env:NETLIFY_AUTH_TOKEN="your_personal_access_token"

# Run the automated deployment script
python deploy.py
```

### Option 3: Netlify Git Continuous Deployment
Push this directory to GitHub, GitLab, or Bitbucket, and import the repository into Netlify. The included `netlify.toml` automatically configures headers, caching, and MIME types.
