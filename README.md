# 🌆 Hack City: AI-Powered NPC System

> **A cinematic Sunset Boulevard coastal AI NPC simulation powered by Gemini 2.5 Flash — featuring live world state, persistent character memories, voice I/O, and heist investigation.**

Built for the hackathon to showcase how generative AI can transform static game characters into living, reactive citizens with memory, agency, and real-time voice interaction.

---

## 🎯 The Problem
Traditional game NPCs rely on rigid, pre-written dialogue trees. They forget what you did five minutes ago, ignore changes in the world around them, and break immersion the moment you go off-script.

## 💡 Our Solution
**Hack City** puts **Gemini 2.5 Flash** at the heart of a neon-lit 3D city. Every NPC is an autonomous agent backed by:
- **Persistent Character Memories** — NPCs remember past conversations, player actions, and evolving relationships.
- **Live World State** — Real-time WebSocket synchronization keeps characters aware of city events, time, and investigation progress.
- **Voice I/O** — Speak directly to NPCs using your microphone and hear dynamic responses.
- **Heist Investigation** — Interrogate suspects, uncover clues, and piece together the heist in an open-ended narrative.

---

## ✨ Key Features

- 🤖 **Gemini 2.5 Flash Powered**: Server-side `@google/genai` integration for fast, context-aware NPC reasoning and dialogue.
- 🧠 **Persistent Memory System**: Characters retain context across interactions, adapting their trust, tone, and hints based on your history.
- 🌐 **Real-Time World State**: Express + WebSocket (`ws`) backend broadcasts live state updates between the city and clients.
- 🎙️ **Voice Input & Audio**: Built-in microphone support for natural, hands-free interrogation and roleplay.
- 🏙️ **3D Neon Vice City**: Interactive 3D environment built with **Three.js**, **React 19**, **Tailwind CSS**, and **Motion**.
- 🔍 **Heist Investigation Loop**: Gather intel, cross-reference alibis, and solve the mystery without scripted rails.

---

## Hackathon: Three AI challenges in one world

- **NPC interaction:** talk to distinct NPC personalities with context, conversation memory, relationships and voice input/output.
- **AI Police Director:** player incidents feed server-side Gemini classification, bounded 1–5 star severity, contextual dispatch, radio dialogue, pursuit strategies, incident markers and dynamic city events. Open **AI Police** in the game HUD to see decisions, heat, health and the incident map. AI events can change the actual game state.
- **Dynamic Mission Control:** open **AI Missions**, choose Racing, Delivery, Exploration, Rescue or Treasure Hunt and Easy, Medium or Hard, optionally describe preferences, then generate a mission. Accept either narrative branch or reject the offer. Follow numbered map targets, drive to checkpoints, and use E to collect/deliver at the correct location. Objective progress, time limits, XP, credits, history and a local saved-run leaderboard are tracked. Voice/text commands can help navigate and interact.

The director uses structured, validated Gemini output on the server; all destinations and actions are constrained to playable world locations. Set `GEMINI_API_KEY` on the server for live generation. Offline fallback decisions and missions are explicitly labeled, so the game remains playable without a key or network. Mission routes use the existing city map rather than procedurally generating buildings. The leaderboard is local to the browser.

### Verification

Run `npm run lint`, `npm run build`, and `npm run test:hackathon` to verify TypeScript, production bundling, all category/difficulty/branch combinations, reachable destinations, incident classification bounds, and the HTTP endpoints (offline and mocked Gemini responses). For a live AI demo, set a valid server-side Gemini key and verify that NPC, incident and mission requests return live model responses.

## Sunset Boulevard visual theme

The landing page and game HUD use a coordinated warm coral, turquoise, cream and espresso palette. The Three.js city retains its original map, collision geometry, NPCs and missions, while daytime and night palettes, facade materials, pedestrian outfit, water, lamps and landscaping are restyled.

**Golden hour** is the default visual lighting preference. In the compact world settings, choose **Follow clock** for the full weather-aware coastal day/night cycle. The golden-hour override never changes the in-game clock, NPC schedules, traffic night behavior or mission deadlines. The preference is stored locally in the browser.

Run `node --import tsx tools/tests/sunset-theme.mjs` to verify clock wrapping, lighting preferences, weather and preserved simulation factors.

## 3D Graphics & Performance

- Original low-poly Sculta-Pipe sculpts for car bodywork, tapered cabins, clothing, boots and architecture, baked into reusable Three.js geometry. No extra runtime modeling dependency.
- Tileable asphalt, pavement, timber and water materials, instanced lane markings/crosswalks, wet-weather shading and neon light falloff.
- Distinct 3D building architecture, recessed windows, roof crowns, industrial roller doors and tailored storefronts; sculpted vehicle and character details.
- Detailed feather-leaf palms, flowering roadside shrubs, tree wells and slatted benches. Landscape instances are spatially batched, with deterministic road- and spawn-safe placement.
- Adaptive render resolution, player-centred shadow coverage on GPU devices, throttled shadow and radar updates, and disposal of scene resources.

- Smooth movement-aware chase and aerial cameras on foot and in vehicles, including reverse tracking, manual orbit and building occlusion protection.
- Shared collision world with solid scenery hitboxes, rotated car chassis, substep movement, safe car entry/exit, traffic yielding and collision-aware pedestrian pathfinding.

See [offline mesh authoring](tools/sculta/README.md) to regenerate these original assets. Run `node --import tsx tools/tests/landscaping.mjs` to check landscape placement and geometry. Run `node --import tsx tools/tests/collision.mjs` for scenery, vehicle, traffic, and pedestrian collision regressions. Run `node --import tsx tools/tests/camera.mjs` to check auto-follow, manual orbit, movement stability, driving and occlusion.

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Three.js, Tailwind CSS v4, Motion, Lucide React |
| **Backend** | Node.js, Express, WebSockets (`ws`), `tsx` |
| **AI** | Google Gemini 2.5 Flash (`@google/genai`) |

---

## 📁 Project Structure

```text
Hack-City/
├── server.ts           # Express + WebSocket server & Gemini API orchestration
├── index.html          # App entry HTML
├── metadata.json       # App metadata & permissions (microphone, server-side Gemini)
├── .env.example        # Environment variable template
└── src/
    ├── App.tsx         # Main application shell & UI
    ├── game/           # 3D world, NPCs, and game loop logic
    ├── components/     # UI panels, HUD, and dialogue interfaces
    ├── hooks/          # Custom React hooks (voice, WebSocket, state)
    ├── data/           # City lore, NPC profiles, and heist clues
    ├── types/          # TypeScript definitions
    └── utils/          # Helper utilities
```

---

## 🚀 Quick Start

### 1. Clone the repository
```bash
git clone https://github.com/Krishna1998/Hack-City.git
cd Hack-City
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and add your Gemini API key:
```bash
cp .env.example .env
```
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

On Windows, open the project folder in PowerShell and run `notepad .env` to create or edit the file. Save the key as `GEMINI_API_KEY=your-key` (without exposing it in commands or committing the file). GitHub Actions repository secrets do **not** automatically populate your laptop or deployed server. Restart the game after changing its local environment.

### 3. Install dependencies & run
```bash
npm install
npm run dev
```
*(Or using Bun: `bun install && bun run dev`)*

### 4. Build for production
```bash
npm run build
npm start
```

---

## 🌐 Play on GitHub Pages

**[Launch Hack City](https://krishna1998.github.io/Hack-City/)** — select **Launch Hack City 3D** to enter the same game, not a separate demo. A WebGL-compatible browser with hardware acceleration is recommended. NPC chat, local clues and offline mission/police decisions can work without an API key; live Gemini generation, live voice sessions and shared WebSocket state require the optional Express backend.

### Deploy directly from GitHub

The existing `.github/workflows/deploy-pages.yml` workflow tests offline dialogue, builds the Vite frontend and publishes `dist/` whenever `main` is pushed. For a new fork, an owner must choose **Settings → Pages → Source → GitHub Actions** once. You can also run the workflow manually in **Actions → Deploy Hack City to GitHub Pages → Run workflow**.

For a full online AI demo, deploy the Node/Express backend using `render.yaml` or another Node host, set its server-side `GEMINI_API_KEY` and configure `CORS_ORIGIN` for your GitHub Pages origin. Set the repository Actions variable `VITE_BACKEND_URL` to the HTTPS backend URL and rerun the workflow. Never put a Gemini key in a `VITE_` variable or commit a real key. GitHub Pages serves static assets only.

Verify offline chat with `node --import tsx tools/tests/offline-chat.mjs`.

---

## 📜 Scripts

- `npm run dev` — Start the development server (`tsx server.ts`)
- `npm run build` — Build the Vite frontend
- `npm start` / `npm run preview` — Run the production frontend **and** Express API/WebSocket server (build first)
- `npm run test:gemini` — Make one small live request using the local server key; report auth, quota, network, or model failures without printing the key
- `http://localhost:3000/api/health` — Check whether the backend is running and whether a key is configured (not proof of live Gemini authentication).
- `npm run lint` — Type-check with TypeScript (`tsc --noEmit`)

---

## 👥 Contributors

- **Akash** ([@1227akash](https://github.com/1227akash))
- **Krishna** ([@Krishna1998](https://github.com/Krishna1998))
