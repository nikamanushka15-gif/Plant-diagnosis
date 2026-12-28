# My Garden

> **Live Demo:** _Coming soon — replace with your deployed Vercel URL (for example: `https://your-app-name.vercel.app`)_

## Problem Statement

Home gardeners in India often juggle multiple websites and apps to identify plants, understand leaf problems, track watering and fertilising schedules, find nearby nurseries, and get care tips that suit Indian weather. Reliable information in Marathi (both Devanagari and English letters) is also hard to find in one place. **My Garden** solves this by bringing plant care essentials into one simple, mobile-first web app powered by free services.

A mobile-first home gardening web app built for Indian homes. All app text is in simple English, while plant search and the plant assistant support Marathi (Devanagari and Romanized Marathi) as well as English.

---

## Screenshots

| Home Dashboard | Quick Actions & Popular Indian Plants |
| --- | --- |
| ![Home Dashboard with greeting, stats, featured plant, and weather tip](docs/screenshots/Screenshot%202026-12-28%20205728.png) | ![Quick Actions and Popular Indian Plants library](docs/screenshots/home.png.png) |
| Greeting, garden stats, featured plant, weather care tip, today's care, and collapsed sidebar reopen (`☰`) button. | Quick access cards for all tools and preview of the 50-plant Indian library. |

| Scan Plant & Diagnose | My Garden |
| --- | --- |
| ![Scan Plant and Diagnose screen](docs/screenshots/scan.png.png) | ![My Garden plant collection screen](docs/screenshots/garden.png.png) |
| Leaf photo framing area, camera/gallery controls, WhatsApp specialist card, and sidebar close (`×`) button. | Saved plant cards with health filters (`All`, `Healthy`, `Recovering`, `Sick`), `Diary`, and `Remove` actions. |

| Plant Assistant (Marathi / English) | Mobile View |
| --- | --- |
| ![Plant Assistant chatbot screen](docs/screenshots/chatbot.png.png) | ![Mobile dashboard view with bottom navigation bar](docs/screenshots/mobile.png.png) |
| AI plant-care chat with `Auto` / `मराठी` / `English` toggle and daily quota counter. | Compact mobile header, responsive hero card, icon-only WhatsApp button, and bottom navigation bar. |

---

## Architecture

```mermaid
flowchart LR
  User["User (Mobile / Desktop Browser)"] --> React["React + Vite + Tailwind App (PWA)"]

  subgraph Supabase["Supabase"]
    Auth["Supabase Auth"]
    DB["Postgres Database (RLS)"]
    Storage["Private Storage Buckets"]
    subgraph EdgeFunctions["Edge Functions (Logged-in User Required)"]
      EFChat["plant-chat (Live)"]
      EFScan["plant-identify (Planned deploy)"]
      EFSearch["perenual-proxy (Planned deploy)"]
    end
  end

  subgraph ExternalAPIs["External Free APIs & Links"]
    Gemini["Google Gemini API"]
    Kindwise["Kindwise / Plant.id v3 API"]
    Perenual["Perenual API v2"]
    OpenMeteo["Open-Meteo Weather & Geocoding"]
    Wiki["Wikipedia / Wikimedia Commons"]
    Maps["OpenStreetMap, Overpass & OSRM"]
    Links["WhatsApp & Nurserylive Links"]
  end

  React --> Auth
  React --> DB
  React --> Storage

  React --> EFChat
  React --> EFScan
  React --> EFSearch

  EFChat --> DB
  EFChat --> Gemini
  EFScan --> Kindwise
  EFSearch --> Perenual

  React --> OpenMeteo
  React --> Wiki
  React --> Maps
  React --> Links
```

---

## Features

### Implemented in the App
- **Email Login & Signup:** Supabase Auth with session checking and logout (`Login.jsx`, `App.jsx`).
- **Home Dashboard:** Greeting using the user's profile name, weather-based care tip, today's reminders, quick action cards, featured plant, and care streak/badges (`HomeDashboard.jsx`, `WeatherCareCard.jsx`, `CareStreakCard.jsx`).
- **Weather-Based Care Tips:** Uses Open-Meteo free API with browser location, falling back to the user's profile city via Open-Meteo Geocoding (`weatherUtils.js`).
- **My Garden:** Grid of saved plants with fallback icons, health status badges (`Sick`, `Recovering`, `Healthy`), and plant deletion with cleanup of linked diary entries and photos (`MyGarden.jsx`, `healthStatus.js`).
- **Plant Health Timeline / Diary:** Per-plant timeline of diary notes and saved scan results with compressed photo uploads, private signed image URLs, and health status selection (`PlantDiary.jsx`, `SaveScanToGarden.jsx`, `imageUtils.js`).
- **Care Reminders & Browser Notifications:** Add, complete, and delete reminders with repeat intervals, post-add watering/fertiliser reminder offers, IST-safe dates, and browser notification support (`Reminders.jsx`, `PlantReminderOffer.jsx`, `reminderUtils.js`, `useNotifications.js`).
- **Care Streak & Badges:** Tracks streaks and simple badges calculated from completed reminders (`CareStreakCard.jsx`, `streakUtils.js`).
- **Plant Search (Local First):** Searches a built-in dataset of 50 common Indian garden plants in English and Marathi (Devanagari or English letters), with open-license photo lookup from Wikipedia/Wikimedia Commons (`data/indianPlants.js`, `plantAliases.js`, `wikimediaPhoto.js`, `PlantSearch.jsx`).
- **Marathi Voice Search:** Microphone button using the Web Speech API (`mr-IN`); hidden automatically when the browser does not support it (`useVoiceSearch.js`).
- **Plant Quiz ("Which plant suits my home?"):** Recommends plants from the local 50-plant dataset based on space type, sunlight, and available time (`PlantQuiz.jsx`, `quizUtils.js`).
- **Season Guide:** Suggests what to plant in the current month using the local dataset and profile city (`SeasonGuide.jsx`, `seasonUtils.js`).
- **Plant Chat (Marathi & English):** AI gardening assistant powered by the `plant-chat` Supabase Edge Function (Gemini API), with language override toggle (`Auto` / `मराठी` / `English`), topic guardrails, and daily per-user quota (`PlantChatbot.jsx`).
- **Profile Page:** Name, private avatar photo, city, preferred language, space type (`indoor`/`balcony`/`terrace`), sunlight hours, plant count, pending reminder count, and logout (`ProfilePage.jsx`).
- **Nearby Nurseries Map:** Interactive Leaflet + OpenStreetMap map using Overpass API to find nurseries and OSRM for driving directions and popups (`NearbyNursery.jsx`).
- **Online Shop Links:** Curated free external links to Nurserylive categories (`OnlineShop.jsx`).
- **WhatsApp Consultation:** General help screen, floating WhatsApp button (icon-only on mobile), and post-scan button that pre-fills the detected plant name and issue (`WhatsAppConsult.jsx`, `whatsappUtils.js`).
- **Responsive Navigation:** Collapsible desktop sidebar with close (`×`) and reopen (`☰`) buttons, mobile slide-in drawer (`×`, outside-click, and `Escape` key support), and mobile bottom navigation bar (`Home`, `Scan`, `Garden`, `Care`, `More`) (`App.jsx`).
- **Installable PWA:** Web app manifest, SVG icons, network-first service worker (never caches Supabase or external API calls), and install button (`public/manifest.webmanifest`, `public/sw.js`, `InstallAppButton.jsx`).

### Planned / Pending Live Deployment
- **Plant Scan & Disease Diagnosis (`PlantScan.jsx`) — Live deployment Planned:** Frontend code and the `plant-identify` Edge Function are complete, but the function still needs to be deployed to live Supabase with the `KINDWISE_API_KEY` secret before live scanning works.
- **Photo Search & Perenual Fallback (`PlantSearch.jsx`) — Live deployment Planned:** Local 50-plant text/voice search works immediately, and both `plant-identify` and `perenual-proxy` Edge Functions are coded, but both functions still need to be deployed to live Supabase with `KINDWISE_API_KEY` and `PERENUAL_API_KEY` secrets.
- **Supabase SQL Setup (per environment):** New deployments must create the `profiles`, `plant_diary`, and `chat_usage` tables, the `consume_chat_quota` RPC, and the `plant-diary` and `avatars` private storage buckets with RLS policies (existing tables `my_garden` and `reminders` are also required).

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`
- **Maps & Routing:** Leaflet, OpenStreetMap tiles, Overpass API, OSRM
- **Typography & Theme:** DM Serif Display (headings), DM Sans (body/UI), botanical green & warm ivory palette
- **Backend & Auth:** Supabase (`@supabase/supabase-js` v2), Supabase Auth, Postgres with RLS, Supabase Storage, Supabase Edge Functions (Deno)
- **External Free APIs:**
  - Open-Meteo (weather forecast & city geocoding)
  - Wikipedia / Wikimedia Commons API (open-license plant photos)
  - Google Gemini API (called only via `plant-chat` Edge Function)
  - Kindwise / Plant.id v3 API (called only via `plant-identify` Edge Function)
  - Perenual API v2 (called only via `perenual-proxy` Edge Function)
- **Tooling & Hosting:** Oxlint, Vite PWA shell (`sw.js`), Vercel (`vercel.json`)

---

## Folder Structure

```text
plant-app/
├── public/
│   ├── favicon.svg
│   ├── icon.svg
│   ├── icons.svg
│   ├── manifest.webmanifest
│   └── sw.js
├── src/
│   ├── assets/                  # Static template assets
│   ├── data/
│   │   └── indianPlants.js      # 50 Indian home garden plants dataset
│   ├── App.jsx                  # App shell, auth state, sidebar/drawer & bottom nav
│   ├── main.jsx                 # Entry point & service worker registration
│   ├── index.css                # Tailwind v4 theme tokens & shared styles
│   ├── supabaseClient.js        # Supabase client using VITE_SUPABASE_* env vars
│   ├── Login.jsx                # Email login & signup screen
│   ├── HomeDashboard.jsx        # Home overview screen
│   ├── PlantScan.jsx            # Camera/gallery scan & diagnosis UI
│   ├── SaveScanToGarden.jsx     # Save scan result into plant health timeline
│   ├── PlantSearch.jsx          # Local, Marathi, voice, photo & Perenual search
│   ├── MyGarden.jsx             # Saved plants grid & health status badges
│   ├── PlantDiary.jsx           # Per-plant diary notes & health timeline modal
│   ├── Reminders.jsx            # Care reminders list & scheduler
│   ├── PlantReminderOffer.jsx   # Offer watering/fertiliser reminders after adding a plant
│   ├── CareStreakCard.jsx       # Streak & badges card
│   ├── WeatherCareCard.jsx      # Open-Meteo weather-based care tip card
│   ├── PlantQuiz.jsx            # Plant recommendation quiz
│   ├── SeasonGuide.jsx          # Monthly planting guide
│   ├── PlantChatbot.jsx         # Marathi/English plant assistant chat UI
│   ├── ProfilePage.jsx          # User profile & private avatar settings
│   ├── NearbyNursery.jsx        # Leaflet map & OSRM directions
│   ├── OnlineShop.jsx           # Nurserylive category links
│   ├── MoreMenu.jsx             # Secondary features menu
│   ├── WhatsAppConsult.jsx      # WhatsApp consultation card & floating button
│   ├── InstallAppButton.jsx     # PWA install prompt button
│   ├── edgeFunctionUtils.js     # Friendly error parser for Edge Functions
│   ├── healthStatus.js          # Sick / Recovering / Healthy metadata helpers
│   ├── imageUtils.js            # Client-side image compression before upload/scan
│   ├── plantAliases.js          # Marathi-to-English plant name aliases
│   ├── quizUtils.js             # Local quiz matching logic
│   ├── reminderUtils.js         # Repeat interval & IST date helpers
│   ├── seasonUtils.js           # Seasonal planting filter logic
│   ├── streakUtils.js           # Care streak & badge calculation
│   ├── useNotifications.js      # Browser notification scheduling hook
│   ├── useVoiceSearch.js        # Web Speech API (mr-IN) voice search hook
│   ├── weatherUtils.js          # Open-Meteo forecast & geocoding helpers
│   ├── whatsappUtils.js         # WhatsApp URL & scan summary message builder
│   └── wikimediaPhoto.js        # Open-license photo lookup from Wikipedia/Commons
├── supabase/
│   ├── config.toml              # Edge Function configuration (verify_jwt = true)
│   └── functions/
│       ├── plant-chat/          # index.ts & deno.json (Gemini AI assistant)
│       ├── plant-identify/      # index.ts & deno.json (Kindwise/Plant.id proxy)
│       └── perenual-proxy/      # index.ts & deno.json (Perenual search/details proxy)
├── .env.example                 # Placeholder public env variable names
├── .gitignore                   # Ignores .env, .env.*, node_modules, dist
├── index.html                   # App HTML & Google Fonts (DM Serif Display, DM Sans)
├── package.json                 # Dependencies and npm scripts
├── vercel.json                  # SPA rewrite & sw.js no-cache header
└── vite.config.js               # Vite + React + Tailwind v4 config
```

---

## Environment Variables

Copy `.env.example` to `.env` inside `plant-app/` and fill in your own values. **Never commit `.env`.**

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_WHATSAPP_NUMBER=91XXXXXXXXXX
```

- `VITE_SUPABASE_URL` — Your Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public `anon` key.
- `VITE_WHATSAPP_NUMBER` — Specialist WhatsApp number with country code, digits only (for India: `91` + 10 digits, no `+` or spaces).

> **Important:** Never put `KINDWISE_API_KEY`, `PERENUAL_API_KEY`, or `GEMINI_API_KEY` in `.env` or Vercel environment variables. They belong **only** in Supabase Edge Function Secrets.

---

## Database Tables & Storage Buckets (Supabase)

All tables and buckets should use Row Level Security (RLS) so each logged-in user can access only their own data.

### Tables
| Table | Columns used in code | Purpose |
| --- | --- | --- |
| `my_garden` | `id`, `user_id`, `plant_name`, `scientific_name`, `image_url`, `watering`, `sunlight` | Stores plants saved to the user's garden. |
| `reminders` | `id`, `user_id`, `plant_name`, `task`, `reminder_date`, `completed` | Stores watering, fertilising, and care reminders (repeat rules are encoded in `task`). |
| `plant_diary` | `id`, `user_id`, `garden_plant_id`, `entry_date`, `note`, `photo_path`, `entry_type` (`note` \| `scan`), `health_status` (`sick` \| `recovering` \| `healthy`), `problem_name`, `treatment_summary` | Unified plant diary and health timeline entries. |
| `profiles` | `user_id`, `full_name`, `city`, `preferred_language`, `space_type`, `sunlight_hours`, `avatar_path`, `updated_at` | User profile, weather fallback city, and chatbot default language. |
| `chat_usage` | `user_id`, `usage_date`, `message_count` | Tracks daily `plant-chat` usage per user. |

### Database Function (RPC)
- `consume_chat_quota(p_usage_date, p_daily_limit)` — Called by the `plant-chat` Edge Function to atomically check and increment a user's daily message count.

### Private Storage Buckets
- `plant-diary` — Stores compressed photos uploaded for diary entries and saved plant scans (accessed via signed URLs).
- `avatars` — Stores user profile photos (accessed via signed URLs).

---

## Supabase Edge Functions

Every function in `plant-app/supabase/functions/` has:
- `verify_jwt = true` in `supabase/config.toml`
- Explicit `OPTIONS` preflight (`200`) and CORS headers on every response
- Internal authentication check via `supabase.auth.getUser()` so unauthenticated calls return `401` even if gateway JWT verification is disabled

| Function | Status | Purpose | Required Secrets | Optional Secrets |
| --- | --- | --- | --- | --- |
| `plant-chat` | Live | Plant-care chatbot (Marathi, Romanized Marathi, English) with daily quota via `consume_chat_quota`. | `GEMINI_API_KEY` | `GEMINI_MODEL` (default: `gemini-2.5-flash-lite`), `CHAT_DAILY_LIMIT` (default: `15`) |
| `plant-identify` | **Planned** (coded, not yet deployed) | Proxies plant identification & disease diagnosis requests to Kindwise / Plant.id v3. | `KINDWISE_API_KEY` | — |
| `perenual-proxy` | **Planned** (coded, not yet deployed) | Proxies plant search and details requests to Perenual API v2 when local search finds no match. | `PERENUAL_API_KEY` | — |

*(Note: Supabase automatically provides `SUPABASE_URL` and `SUPABASE_ANON_KEY` inside Edge Functions.)*

---

## Setup Steps

1. **Install dependencies:**
   ```bash
   cd plant-app
   npm install
   ```
2. **Create `.env`:**
   Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_WHATSAPP_NUMBER`.
3. **Configure Supabase:**
   - Enable Email Auth in Supabase Authentication.
   - Ensure the tables (`my_garden`, `reminders`, `plant_diary`, `profiles`, `chat_usage`), the `consume_chat_quota` RPC, and the private buckets (`plant-diary`, `avatars`) exist with RLS policies.
   - Add `GEMINI_API_KEY`, `KINDWISE_API_KEY`, and `PERENUAL_API_KEY` under **Edge Functions → Secrets**.
   - Deploy `plant-chat`, `plant-identify`, and `perenual-proxy` from `plant-app/supabase/functions/`.
4. **Deploy to Vercel (optional):**
   - Import the repo with **Framework Preset:** `Vite`, **Root Directory:** `plant-app`, **Build Command:** `npm run build`, **Output Directory:** `dist`.
   - `vercel.json` is already configured for SPA routing and `Cache-Control: no-cache` on `/sw.js`.
   - Add only `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_WHATSAPP_NUMBER` in Vercel Environment Variables.
   - Add your deployed URL to **Supabase → Authentication → URL Configuration** (`Site URL` and `Redirect URLs`).

---

## How to Run Locally

From inside the `plant-app/` directory:

```bash
# Start development server
npm run dev

# Run linter (oxlint)
npm run lint

# Build production bundle into dist/
npm run build

# Preview production build locally
npm run preview
```

Open the local URL shown by Vite (usually `http://localhost:5173`).

> **Note:** In development mode, the app automatically unregisters any old service worker so you always see the latest changes. The service worker registers in production builds only.

---

## Future Scope

- Deploy `plant-identify` and `perenual-proxy` Edge Functions to live Supabase and verify them end-to-end with real API secrets.
- Add automated unit and end-to-end tests for core utilities and user flows.
- Split the Vite bundle (lazy-load secondary screens) to reduce the main JS chunk size.
- Add Web Push notifications so reminders can notify users even when the browser tab is closed.
- Support offline editing and automatic sync for reminders and diary entries.
- Expand the built-in Indian home garden plant dataset beyond 50 plants.
- Add an optional full Marathi interface translation toggle (beyond plant search and the chatbot).
