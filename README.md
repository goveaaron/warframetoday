# Shop trackers

A set of "what's in the store today" sites built from one shared engine. The first is **Warframe Today**.

## Run it on a computer (optional)

1. Install Node.js (the big "LTS" button) from https://nodejs.org. You only do this once.
2. Open this folder and double-click **Start (Windows).bat** or **Start (Mac).command**.
   - Mac: the first time, right-click it and choose Open. If it refuses, open Terminal, type `cd ` (with a space), drag this folder in, press Enter, then run `npm install` followed by `npm start`.
3. Your browser opens **http://localhost:4000**. If it says it can't connect, wait a few seconds and refresh.

Leave the black window open. It checks the game every 10 minutes. Close it to stop.

If you've had the computer off for a while, sales that started and finished in that time are missed. They show as gaps, never as guesses. Once the site is online this stops mattering.

## How it is online

GitHub checks the store about every 30 minutes, saves new records in this repository and publishes the site with GitHub Pages. It can run late when GitHub is busy. No computer needs to be on.

One-time settings, in the repository on github.com:

1. Settings > Pages > Source: **GitHub Actions**.
2. Settings > Pages > Custom domain: **warframetoday.com**, then tick **Enforce HTTPS** once it is offered.

Keep the repository **public**, so update runs are free without a cap. Nothing secret is in the files.

GitHub Pages has a soft limit of 100 GB of visitor traffic a month and isn't meant for running an online shop or business. If the site gets big or earns real ad money, move it to Cloudflare: `games/warframe/wrangler.jsonc` is ready for that (`npx wrangler deploy --config games/warframe/wrangler.jsonc`).

## How you'll know if it breaks

- **GitHub emails you** when an update run fails.
- **Optional phone alert:** install the free ntfy app, subscribe to a long made-up topic name, and add a GitHub secret called `ALERT_URL` with `https://ntfy.sh/your-topic-name`. A Discord webhook address works too.
- You're alerted after **two failed checks in a row**, once per outage. The phone alert also tells you when it recovers.
- Meanwhile the site keeps the last good data. After 3 hours without an update, every page shows a yellow warning.

GitHub switches off timed runs on a public repository after 60 days without activity. New stock is saved to the repository several times a week, which counts as activity.

If the message says the feed's "format has changed", the game's makers changed something and the code needs a small fix.

## Ads

Once an ad network approves you, paste their code into `ads` in `games/warframe/game.js`. There are two slots: one on the store page and one on item pages. Warframe's fan content policy allows ads as long as they don't get in the way of the content. UK and EU visitors must be asked for cookie consent first; ad networks usually supply that pop-up.

## Add another game

Everything about Warframe is in `games/warframe`. A new game is a new folder with the same three parts:

- `game.js`: name, colours, sellers, currencies
- `feed.js`: reads that game's store
- `catalogue.js`: item names and pictures

Pages, search, history, alerts and design are shared. `.github/workflows/update.yml` publishes Warframe only. GitHub Pages allows one site per repository, so a second game needs its own copy of the repository with `GAME` set, or a move to Cloudflare.

## Where the data comes from

- Live stock: Warframe's own public feed (`api.warframe.com`). That server refuses GitHub's computers, so the live site normally uses `api.warframestat.us`, a public service for fan tools that repeats the same feed.
- Past stock: `calamity-inc/warframe-worldstate-history` on GitHub, daily copies of that feed. That project has no licence file, so it hasn't given explicit permission. Already imported.
- Names and pictures: `warframe-public-export-plus` and `WFCD/warframe-items` (both MIT licence). The pictures belong to Digital Extremes.
- Font: Saira (Open Font Licence).
