# Meadowline

A small railway strategy game about connecting villages, funding new tracks and keeping transfers moving in three illustrated valleys.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=meadowline&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=meadowline) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![Plan and operate a rail network in a growing valley](docs/preview.webp)

## Try it

1. Choose a price on the map or select a route in the list. Build the line. Try connecting the isolated villages before starting the clock.
2. Start the trains. Each coloured dot represents a passenger bound for that colour of station. A transfer can involve several trains. Each arrival earns six coins.
3. Select an existing line to double the seats on its train. If queues exceed nine people for seven continuous seconds the network jams. The target and time limit differ by valley.
4. Use **Suggest line** for a connectivity hint, pause to plan or speed up to 4×. Undo reconstructs the shift without the most recent purchase. Export or reload a timetable from the guide.

## How it works

- [The simulation](src/valley.ts) models bidirectional shuttles, limited capacity, dwell times, arrivals and transfers at four ticks per second. It unloads all arrivals before boarding departures. A Floyd–Warshall next-hop matrix is rebuilt after adding a connection.
- [The renderer](src/art.js) caches illustrated terrain and villages separately from tracks and vehicles. A route follows a continuous curve on screen.
- The save file stores the map, elapsed ticks and timestamped purchases. A seeded generator recreates demand. The score for a won shift is 50 per arrival plus unspent coins and twice the remaining ticks.
- Tests exercise all three wins and idle losses, account for every traveller each tick and reject purchases that violate the timetable or budget.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`.

## Verification service

The local server accepts JSON at `POST /api/lab`. The portfolio mounts the same handler at `POST /api/meadow`. The handler receives a chapter number, simulation step and timestamped purchases and recomputes arrivals, transfers, score and finish tick. Requests over 32 KiB are rejected. The handler keeps no account, database or replay archive. Static-only hosting leaves the client functional without server confirmation.

## Scope

A simplified railway model with one train per route. Passenger routing uses scheduled journey duration plus a dwell period. It does not predict the live phase of every train. The saved plan and best score live in the current browser. No sign-in is required.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
