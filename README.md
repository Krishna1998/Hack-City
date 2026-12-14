# 🌆 HACK CITY
### An AI-powered, open-world coastal city simulation

[![Play Hack City](https://img.shields.io/badge/PLAY-LIVE%20GAME-2DD4BF?style=for-the-badge)](https://krishna1998.github.io/Hack-City/)
[![GitHub Pages](https://github.com/Krishna1998/Hack-City/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/Krishna1998/Hack-City/actions/workflows/deploy-pages.yml)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?style=flat-square)](https://hack-city-backend.onrender.com/api/health)

**Explore. Drive. Talk. Investigate.** Hack City is a browser-based 3D game built for a hackathon around autonomous NPCs, generative AI, real-time voice conversations, an interactive coastal city and dynamic missions. Instead of fixed dialogue trees, characters react to the player's actions, remember conversations and develop relationships as the world changes.

## 🎮 Play online

**[Launch Hack City](https://krishna1998.github.io/Hack-City/)** — enter the 3D city from the landing page. No installation is required.

- **Frontend:** GitHub Pages (automatically deployed from `main`).
- **AI backend:** [Render service health](https://hack-city-backend.onrender.com/api/health).
- **Recommended:** a hardware-accelerated WebGL browser; use **Smooth** graphics for the best balance of clarity and frame rate.
- Live AI and microphone features require the backend, an available Gemini model, and microphone permission. The free Render instance may take a little time to wake up.

---

## What's in the current game?

| System | Implemented gameplay |
| --- | --- |
| Open-world exploration | Coastal boulevards, city districts, landmarks, buildings, oceanfront promenade, Harbor Pier 9 and East Bay Boardwalk Pier |
| AI NPCs | 13 characters with distinctive personalities, schedules, memory, trust, emotions, contextual dialogue and relationships |
| Live conversation | Text chat, live voice calls, auto-speak, transcription, translation and English/Hindi interaction |
| Companions | Recruit companions, talk to multiple NPCs, use character-specific commands and discover personal goals |
| Driving | Drivable vehicles, city traffic, police patrols, nitro upgrades, entry/exit and collision-aware handling |
| AI Police Director | Collision-based wanted heat, star levels, incident records, strategies, patrols, pursuit and lockup |
| Missions & investigation | Heist clues, alibis, timed side quests, generated contracts, choices, XP, credits and local mission history |
| Dynamic world | Live in-game clock, automatic day/night lighting, weather, city events, emergency NPC responses and autonomous encounters |
| Graphics & gameplay HUD | Adaptive Fast HD renderer, 60 FPS target, minimap, chase/aerial camera, controls and world settings |

## 🧠 Meet the residents

Each resident has a role and a reason to react differently to the player's actions. Conversation history, trust, emotions, goals and world observations inform the NPC responses.

| Character | Role |
| --- | --- |
| Zoya Kapoor | Player's companion |
| Vikram Malhotra | Street mechanic |
| Ananya Sharma | Barista |
| Inspector Arjun Deshmukh | Undercover officer |
| Dr. Meera Nair | Doctor |
| Aarav (Chintu) Joshi | Drone spotter |
| Rohan Kapoor | Casino pit boss |
| Nisha Rao | Netrunner and whistleblower |
| Kabir Verma | Night-market chef |
| Maya Lin | Film director and DJ |
| Devika Malhotra | Resort VIP and broker |
| Captain Tariq Siddiqui | Harbor captain |
| Sid Sharma | Accounts analyst |

NPCs can roam, meet and converse with each other, react to nearby gameplay events and respond to emergencies. The AI uses the current game context rather than treating each message as an isolated conversation. Save data and mission records are stored locally in the browser; this is a single-player simulation, not a shared multiplayer world.

## 🌤️ Visual environment

The coastal Sunset Boulevard art direction combines turquoise, coral, cream and neutral stone with detailed buildings, asphalt, road markings, palm trees, flowering planters, benches and an oceanfront skyline.

| Time of day | Atmosphere |
| --- | --- |
| Day | Natural sky-blue gradient, soft white clouds, brighter daylight and neutral materials |
| Sunset | Warm pink and golden horizon with balanced lighting |
| Night | Deep-blue sky, cooler moonlight, illuminated windows and street lights |

**Lighting always follows the city clock.** Open the time/world settings and select **Day**, **Sunset** or **Night**, or leave the clock running for smooth automatic transitions. Weather remains independent and can influence lighting and visibility. The former fixed Golden Hour override has been removed. The lightweight cloud texture sits behind the transparent WebGL canvas, with no additional 3D cloud meshes or lights.

## 🚘 Driving, movement & physics

- Hold **A / D** or **Left / Right** to turn continuously; hold forward while turning to walk a curve. The player can also rotate in place.
- Drive using continuous steering, accelerate, reverse, sprint/boost and enter or exit vehicles.
- Walk or drive onto **both wooden coastal piers**; land and deck collision surfaces remain solid, while open water stays blocked.
- Vehicles, buildings, trees, street lamps, planters and benches use solid collision checks; swept movement prevents most tunnelling through obstacles.
- Chase and aerial cameras follow the player or car, with manual camera orbit and building-occlusion protection.

### Keyboard controls

| Key | Action |
| --- | --- |
| W / ↑ | Forward / accelerate |
| S / ↓ | Backward / reverse |
| A / ← | Hold to turn left |
| D / → | Hold to turn right |
| Shift | Sprint / vehicle boost |
| Click on the map or terrain | Click-to-walk / navigation |
| Q / R or left/right mouse drag | Orbit camera and adjust vertical angle |
| E | Talk / interact |
| F | Enter / exit car |
| C | Switch chase / aerial camera |
| H | Use medkit |

Mobile on-screen movement controls are also available.

## 🚔 AI Police Director

Police cases and new Wanted Stars are triggered by **player vehicle impacts involving an NPC, pedestrian or police vehicle**.

- Speeding alone does not create a case or Wanted Star.
- Hitting scenery or an ordinary civilian vehicle can still cause collision damage, but does not increase wanted heat.
- Dialogue and mission-start events no longer automatically add Wanted Stars.
- Genuine collisions with NPCs, pedestrians, or police vehicles add exactly one wanted star each (maximum five), with emergency dispatch and NPC reactions. The fictional police force is HCPD (Hack City Police Department).
- AI-assisted incident assessment uses bounded responses and game-enforced rules; offline rules remain available when the AI service is unavailable.

The AI Police panel provides an incident log, wanted status, dispatch and strategy information. Existing city events are separate from player criminal cases.

## 🎯 AI Mission Control

Generate new contracts with an optional custom preference, select difficulty and choose between mission branches. Available categories:

- Racing, Delivery and Exploration
- Rescue and Treasure Hunt
- Undercover Intel and Emergency Intercept

Follow numbered objectives, reach landmarks, drive to checkpoints or use **E** to collect/deliver. Missions include time limits, branch choices, optional challenge modifiers, story progression, companion benefits, rewards and twists. The saved-run leaderboard and progression are local to the browser.

The server validates AI-generated destinations, actions and decisions against the existing game map. Offline fallback missions and police decisions are explicitly labelled; the game can continue without live AI generation.

## ⚡ Graphics and performance

Hack City uses an optimized Three.js renderer targeting **60 FPS** while maintaining readable textures and a sharp viewport. Actual performance depends on hardware, browser graphics acceleration, display resolution and scene complexity.

| Mode | Rendering approach |
| --- | --- |
| Auto | Fast HD rendering with sustained-FPS-based adaptive quality |
| Smooth | Fast HD, prioritized frame rate and sharp resolution |
| High | Full PBR lighting, reflections and dynamic shadows |

The world settings show real FPS, render resolution, anti-aliasing status, GPU/renderer information, draw calls and CPU/render submission times.

Performance measures include reusable/sculpted geometry, instanced scenery and road markings, merged static draws, distance-based detail, pixel budgets, deadline-based frame pacing, cached collision broad phase, cooperative pathfinding and throttled HUD/shadow updates. Rendering quality does not change mission rules or collision geometry.

Original city assets are authored with procedural textures and reusable mesh data. See [offline mesh authoring](tools/sculta/README.md).

---

## 🛠️ Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Lucide React |
| 3D engine | Three.js, WebGL, procedural materials, instanced/merged geometry |
| Backend | Node.js, Express, WebSockets (`ws`), `tsx` |
| AI | Google Gemini via `@google/genai`; server-side model selection and separate Live voice/transcription/translation models |
| State | Local browser persistence, bounded world/character context |
| Deployment | GitHub Actions + GitHub Pages, Render HTTPS backend |

### Architecture

```mermaid
flowchart LR
  Player["Player in browser"] --> Game["React + Three.js game"]
  Game --> Local["Local saves / offline fallback"]
  Game <-->|HTTPS JSON + WSS| API["Express backend on Render"]
  API <-->|Server-side Gemini API| Gemini["Gemini dialogue + live voice"]
  API --> Rules["Validated NPC / police / mission responses"]
  Rules --> Game
  GitHub["GitHub main branch"] --> CI["Actions: test + Vite build"]
  CI --> Pages["GitHub Pages"]
  Pages --> Game
```

## 📁 Project layout

```text
Hack-City/
├── server.ts                     # Express, Gemini and live WebSocket endpoints
├── render.yaml                   # Render web service configuration
├── .env.example                  # Local environment-variable template
├── .github/workflows/
│   └── deploy-pages.yml          # CI tests and Pages deployment
├── src/
│   ├── App.tsx                   # State, gameplay events and application shell
│   ├── assets/                   # Visual assets including daytime clouds
│   ├── components/               # 3D world, HUD, settings and NPC interfaces
│   ├── game/                     # City layout, physics, graphics, directors, rules
│   ├── hooks/                    # AI, voice and gameplay hooks
│   ├── data/                     # NPC profiles, story, landmarks and missions
│   ├── types/                    # TypeScript simulation contracts
│   └── utils/                    # Backend URL and other utilities
└── tools/
    ├── sculta/                   # Offline mesh authoring
    └── tests/                    # Regression and API tests
```

## 🚀 Run locally

Requirements: Node.js 22 (the CI version), npm, and a WebGL-capable browser.

```bash
git clone https://github.com/Krishna1998/Hack-City.git
cd Hack-City
npm ci
```

Create a local `.env` from `.env.example` if one does not already exist. On Windows PowerShell: `Copy-Item .env.example .env`, then open `.env` in your editor.

```env
GEMINI_API_KEY=your_server_side_key
APP_URL=http://localhost:3000
```

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. For a production build:

```bash
npm run build
npm start
```

Never commit a real key, expose it in client-side code or place it in a `VITE_` environment variable. Without a configured backend/key, offline game features remain usable, but live Gemini and Live voice will not be available.

## 🌐 Deploy from GitHub

The [Pages workflow](.github/workflows/deploy-pages.yml) installs dependencies, tests offline dialogue and gameplay/performance regressions, builds the Vite frontend and publishes `dist/` when `main` changes. For a new fork, choose **Settings → Pages → Source → GitHub Actions** once.

For a full online AI demo:

1. Deploy the Express server using [render.yaml](render.yaml) or another Node host.
2. Configure `GEMINI_API_KEY` in the server's environment and set `CORS_ORIGIN` to the frontend's origin.
3. Set the repository's **Actions variable** `VITE_BACKEND_URL` to the HTTPS backend URL and rerun the Pages workflow. The main Hack City repository has the existing Render URL as its default.
4. Check `/api/health` and test an actual NPC chat and live microphone call in the browser.

GitHub Pages hosts static assets; Gemini requests and live audio run through the separate backend. The health endpoint indicates server/key configuration, not proof of successful Gemini authentication. A free backend may cold-start.

## 🧪 Testing

```bash
npm run lint
npm run build
npm run test:hackathon
node --import tsx tools/tests/offline-chat.mjs
node --import tsx tools/tests/performance.mjs
npm run test:gemini
```

The performance regression suite includes adaptive rendering/pixel budgets, frame pacing, pathfinding, traffic and collision simulations, held-key steering, pier access, collision-only police rules and the full day/night sky cycle. `test:gemini` checks live API access using the configured server key without printing it.

See the [GitHub Actions runs](https://github.com/Krishna1998/Hack-City/actions/workflows/deploy-pages.yml) for current automated build and deployment results.

---

## 👥 Contributors

- **Akash Tiwari** — [@1227akash](https://github.com/1227akash)
- **Krishna** — [@Krishna1998](https://github.com/Krishna1998)

Built for the hackathon to demonstrate how intelligent, context-aware NPCs can make interactive worlds feel alive.

**[Play Hack City →](https://krishna1998.github.io/Hack-City/)**
