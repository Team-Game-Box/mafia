# Mafia on TGB

**English** · [Русский](README.ru.md)

The classic party game Mafia for 4–16 players, in the browser. An automatic narrator runs the game, the town has a shared chat, and the mafia get a secret chat at night. Works on phones and computers, in English and Russian.

Play: https://tgb.kovalev.app/games/mafia/

It is a Vite + React + Tailwind app with **no server of its own**. Rooms, players and game state live on [TGB (Team Game Box)](https://tgb.kovalev.app) and are reached through the `@team-game-box/sdk` package.

## Run it locally

You need Node.js and [pnpm](https://pnpm.io). The SDK is expected in a sibling folder, `../../sdk` (this is how the repo sits inside TGB at `games/mafia`). Build it once:

    (cd ../../sdk && pnpm install && pnpm build)
    pnpm install
    pnpm dev      # development server
    pnpm build    # type check + production build into dist/
    pnpm test     # game rules; no server needed

To use another TGB server, set `VITE_TGB_URL` and `VITE_MAFIA_KEY` (the game's public key) when you build.

The bot player lives in a separate repository: `Team-Game-Box/mafia-bot`.

## How the game works

### Files

| File | What it does |
|---|---|
| `src/engine.ts` | The rules: pure functions, no React, no network |
| `src/host.ts` | The host: keeps the state, sends changes, runs phase timers |
| `src/use-mafia.ts` | React hook: connects to TGB, joins rooms, rejoins after a reload |
| `src/mafia-app.tsx` | All game screens |
| `src/text.ts` | Texts in English and Russian, narrator sentences |
| `src/declension.ts` | Russian names in the right case and gender |
| `src/art.tsx` | Role art and victory scenes |
| `src/ui/` | Button, background, border, TGB logo (copies from the TGB site) |
| `src/fonts/` | Geist and JetBrains Mono (OFL licence) |

### The engine

`engine.ts` is a state machine made of two pure functions:

- `apply(state, playerId, action, isHost, now)` handles a player's action (`chat`, `night`, `ready`, `vote`, …) and returns the new state.
- `tick(state, now)` ends the current phase when its deadline has passed.

Because nothing in it touches the network or React, the whole game can be tested with plain `node --test` (`src/engine.test.ts`).

### Phases

    lobby → night → day → vote → result → night → …  → over

1. **Lobby.** Players join; the host changes settings and starts the game (4 players or more).
2. **Night.** The mafia pick a victim in their secret chat, the doctor saves someone (never the same person twice in a row), the detective checks someone. The night ends early when everyone has chosen.
3. **Day.** The town learns the result and talks. Players can press "ready" to vote early.
4. **Vote.** Everyone votes or abstains. A single leader is voted out; a tie means nobody leaves.
5. **Result.** A short pause, then the next night.
6. **Over.** The town wins when no mafia is left. The mafia win when they are at least half of the living players. A "who was who" table is shown.

### How it connects to the SDK

Only one player, the **room host**, runs the game rules. In `host.ts`, `MafiaHost` holds the real state, applies actions with the engine and publishes changes to the room as small JSON merge patches (`room.updateState`). Everyone else sends their actions to the host with `room.sendToHost` and renders the state they receive.

If the host leaves, TGB picks a new host and a new `MafiaHost` continues from `room.state`. Everything it needs, including deadlines, is stored in the state.

`use-mafia.ts` is the only place that talks to the SDK: `TGB.connect`, `createRoom`, `joinRoom`, and the room events (`state`, `players`, `host`, `message`, `connection`, `closed`). Components just read `game` and call `send(action)`.

### Not a security product

There is no anti-cheat. TGB is made for friends: roles are inside the shared state, and the interface only shows each player what they should see.

## License

No license file has been added yet. Until one is added, all rights are reserved.
