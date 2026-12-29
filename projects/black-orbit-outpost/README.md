# Black Orbit Outpost

Premium act-based outpost defense. Movable defender, cosmic dread, zombies & gore. Play in **mobile browser** or desktop / Steam / Deck.

**Developer:** Belongarobert  
**Antagonist:** Nyx  
**Price (Steam):** $9.99 list → **$4.99** launch/standing 50%

See [PLAN.md](./PLAN.md), [ART_BIBLE.md](./ART_BIBLE.md), and [steam/STORE_PAGE.md](./steam/STORE_PAGE.md).

## Status

**v0.4.0 — Roguelike runs:** Reliable phone taps, threat + run length + Endless Void, between-wave relic drafts, and wave modifiers.

## Play on a phone

Open the static browser build:

https://htmlpreview.github.io/?https://github.com/BelongaRobert/void-bastion-defense/blob/main/projects/black-orbit-outpost/play/index.html

## Install like an app

Open the hosted game in Safari or Chrome, then:

- **iPhone:** Share → **Add to Home Screen**
- **Android:** Menu → **Install app** or **Add to Home screen**

The icon launches fullscreen, landscape, with no browser chrome.

## Run (browser / phone)

```bash
cd projects/black-orbit-outpost
npm install
npm run dev
```

Open **http://127.0.0.1:5173** on desktop, or tunnel that URL to your phone.

**Phone tips:** Landscape is best, portrait is playable. Tap once to unlock audio. NEW RUN lets you pick threat, skirmish/full/endless, then an act. After each wave, tap a relic. Left stick = move, hold FIRE = shoot (auto-aims nearest), DASH / RLD / SMG / SG buttons on the right.

## Controls

| Desktop | Mobile |
|---------|--------|
| WASD + mouse + click | Left stick + FIRE hold |
| Shift dash · R reload · 1/2 weapons | DASH · RLD · SMG · SG pads |
| Number keys in menus | Tap large buttons |

## Electron / Windows

```bash
npm run electron:dev
npm run dist:win
```
