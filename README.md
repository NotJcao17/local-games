<div align="center">

<img src="public/ronda.svg" width="88" alt="Ronda logo">

# Ronda

**Four party games in Spanish for playing with friends, on one phone or on everyone's.**

*No accounts, no installs, no board: open the page and start the round.*

<a href="https://ronda.notjcao.workers.dev"><img src="https://img.shields.io/badge/Play-ronda.notjcao.workers.dev-502A93?style=for-the-badge" alt="Play Ronda at ronda.notjcao.workers.dev"></a>

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Node.js](https://img.shields.io/badge/Node.js-24+-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)

<br>

<img src="docs/screenshots/home.webp" width="820" alt="Ronda home page">

</div>

---

## 🎲 The Games

| Game | Type | Players | Time |
| :--- | :--- | :---: | :---: |
| 🐺 **Luna de Lobos** | Social deduction, Werewolf style | 5–24 | 20–45 min |
| 🎭 **El Impostor** | Everyone knows the word except one | 3–24 | 5–15 min |
| 🎵 **Pista Oculta** | Guess the song from a short clip | 2–24 | 10–25 min |
| ⭕ **Círculo** | Cooperative word association | 2–12 | 10–20 min |

---

## 📸 Screenshots

<div align="center">

<img src="docs/screenshots/wolf-role.webp" height="420" alt="Luna de Lobos: secret role card">&nbsp;
<img src="docs/screenshots/impostor-card.webp" height="420" alt="El Impostor: secret word card">&nbsp;
<img src="docs/screenshots/music.webp" height="420" alt="Pista Oculta: the DJ's screen">&nbsp;
<img src="docs/screenshots/circle.webp" height="420" alt="Círculo: writing a clue for a secret position">

<br><br>

<img src="docs/screenshots/games.webp" width="410" alt="Choosing a game">&nbsp;
<img src="docs/screenshots/room.webp" width="410" alt="Online room with its code and settings">

</div>

---

## ✨ Features

- 📱 **One phone**: pass it around; secret cards stay hidden until their owner opens them.
- 👥 **Online rooms**: share a 5-character code and everyone plays on their own screen.
- 🔒 **Secrets stay secret**: the server only sends each player what they are allowed to see.
- 🐺 **Guided or narrated**: Ronda runs the werewolf night by itself, or helps a human narrator with
  advanced roles.
- ✍️ **Your own words** in El Impostor, on top of 456 included words in 12 categories.
- ⚙️ Adjustable rounds, timers, lives, roles and hints.
- ⏳ Rooms disappear after 12 hours without changes.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, plain CSS |
| **Game engine** | Plain JavaScript modules shared by the browser and the server |
| **Local server** | Node.js with its built-in SQLite |
| **Production** | Cloudflare Workers, D1 and Durable Objects (WebSocket updates) |
| **Music** | Deezer 30-second previews |

---

## 🏗️ Project Structure

```
local-games/
├── src/
│   ├── engine/     # Rules of each game and rooms
│   ├── data/       # Games, roles, words and songs
│   └── ui/         # Screens
├── server/         # Room API, with Node and Cloudflare adapters
├── drizzle/        # Database migration
└── test/           # Engine and API tests
```

---

## 🚀 Getting Started

Requires **Node.js 24 or newer**.

```bash
git clone https://github.com/NotJcao17/local-games.git
cd local-games
npm ci
npm run dev        # http://localhost:5173
```

Phones on the same Wi-Fi can join through the network address that Vite prints.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Development server with the room API |
| `npm test` | Engine and API tests |
| `npm run build` | Production build |
| `npm start` | Serves the build at `http://localhost:4173` |

### Deploying to Cloudflare

Create a database with `npx wrangler d1 create ronda-rooms`, put your own `account_id` and
`database_id` in `wrangler.jsonc`, and run:

```bash
npx wrangler d1 migrations apply DB --remote
npm run build
npx wrangler deploy
```

---

## ⚖️ Disclaimer

Music clips come from Deezer's public previews and belong to their respective owners. Luna de Lobos
is inspired by *Ultimate Werewolf*. Not affiliated with Deezer or Bézier Games.

---

<div align="center">
  Created by <b>Juan Carlos Orozco Nieto</b>
</div>
