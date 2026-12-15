# Market Maker

[Play the game](https://mm-learn-beta.vercel.app) · [Try The Combine on tape ALPHA](https://mm-learn-beta.vercel.app/#desk=v1_3_17808958)

Market Maker is an independent educational simulation. You run a desk for one fictional stock and a correlated index. Compete with other quotes, decide when to take an incoming block and manage what you carry into the close. The market runs in your browser. Every price, print and event is synthetic.

The original application is preserved in [classic](classic/README.md). Its dependencies and build are separate.

## Start here

The first time you select **Start trading**, a [hands-on tutorial](https://mm-learn-beta.vercel.app/#tutorial) walks you through a quote, a round trip and a hedge. The market waits for each choice. You can go back and compare outcomes without affecting your records. **Skip tutorial** goes straight to desk selection. The browser remembers a finish or skip, and **How to play** lets you replay the tutorial.

Choose **Start Opening bell** at the end to try a fresh 60-second shift. The clock waits for your first adjustment. **Full desk** reveals the order book and additional controls. On phones, tap **Book** in the full view for depth and positions.

Select **Watch demo** on the main menu for a two-minute walkthrough with English captions. It follows a trade from bid to ask, then replays a news event with an index hedge. [Try the same market on tape DOME](https://mm-learn-beta.vercel.app/#desk=v1_3_638438).

A customer selling to your bid adds stock. A buyer lifting your ask removes it. Tighten to win priority, then skew lower to sell inventory or higher to buy it back. Hedge net exposure with the index or pay to cross the stock book. The closing bell liquidates both positions.

| Control | Action |
| --- | --- |
| A / D | Tighten or widen the target spread in 2¢ steps |
| Left / Right | Shift both quotes by 1¢ |
| C | Reset skew |
| Z / X | Decrease or increase shares per side |
| H | Trade the index to offset current net exposure |
| F | Flatten both legs and reset skew |
| Space | Pull or restart quotes |
| Y / N | Take or decline the current block |
| P / Esc | Pause the desk |

Point to a candle for its one-second prices and matched volume. Select **How to play** for trading examples. Music and voice start after interaction. Audio, camera motion and render quality are adjustable in Settings.

## Run a challenge

Open **The combine**, choose a tape code and use **Copy link**. Each person receives the same external orders, market path and releases. Their execution and inventory depend on their own decisions. After the close, use **Share run** for the exact input replay, or **Export** for JSON with actions, fills, markouts, half-second exposures, scores and equity samples.

**Review decision** jumps to just before the largest five-second loss. Select **Take over** to try another response. The alternative is compared against the original run and stays out of local records.

For an interview, give everyone time with the tutorial and compare the same desk and code. Ask what signal the player acted on, which risk remained after a hedge and what changed when they replayed their toughest five seconds. Each tape has a different difficulty. Allow for repeat play, device differences and chance.

The score is an educational heuristic. The player can pause, inspect, retry or edit client-side inputs. Links encode a reproducible action log and have no proof of identity or integrity. There is no candidate database, authentication or global ranking. Avoid treating scores as a validated hiring assessment. The last 30 completed sessions are stored in the current browser.

## Simulation

- The clock advances in 100 ms steps. The seeded generator consumes a fixed number of draws per step regardless of player actions. Customer flow clusters, the arrival mix changes by regime, and some customers anticipate moves. Impact from informed flow is exogenous to player decisions.
- Five competing liquidity levels per side replenish around a moving midpoint. Better prices execute first. Older orders win ties and partial quantities remain in queue. Orders reprice after a delay. Fast flow can trade against a stale quote. A passive order stays at least one tick from the mid on submission, so large skew can widen the effective spread.
- Limits cap stock independently of the index position. A correlated index has basis noise and can lead scheduled releases. Index trades cross one cent plus fees. Flattening consumes displayed rival depth, with a ten-cent fallback beyond that depth. Quote fills cost 0.08¢ per share, blocks 0.15¢ and hedge or sweep fills 0.25¢.
- Cash plus marked stock and index positions determines equity. The report reconciles execution edge at the reference mid, stock moves, index moves, crossing costs and fees. A two-second markout compares a quote fill to the midpoint twenty ticks later. Fills without that full observation window are excluded.
- Profit contributes up to 400 points, risk control 220, markout quality 180 and competitive quoting 200. A square-root volume multiplier reaches one at the share target. The report compares the run to unchanged initial quotes on the same tape. A takeover instead uses the original run as its benchmark.

## Develop

Use Node 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Run `npx tsx tests/balance.ts` to compare three example policies on 64 seeds per scored desk. The engine tests cover priority, partial fills, delayed cancels, liquidation, block expiry, path independence, ledger reconciliation and replay identity.

- `exchange/engine.ts` and `random.ts` implement the exchange. All internal prices and P&L use cents. The index is normalized to a one-for-one hedge.
- `exchange/replay.ts` encodes settings and orders in URL fragments. Keep v1 engine and input semantics stable for shared links.
- `exchange/world.ts` and `textures.ts` render the Three.js trading floor, procedural monitors and live chart. WebGL 2 enables full 3D. A reduced view uses a still from the scene and an equity-style line chart of price changes.
- `exchange/main.ts`, `view.ts`, `icons.ts` and `style.css` handle UI, live play and review. `sound.ts` uses Web Audio for the mix, spatial fill cues and synthesized interface sounds.
- The skyline was generated with OpenAI image generation. The score, ambient floor, effects and voice clips were made with ElevenLabs. Assets are served locally. No external AI services or keys are needed to play.

## Release

The Vercel project is `mm-learn` under `jay-wooow`. Production serves the contents of `dist/` at the domain root. Run tests and rebuild before deploying that static directory. The first release was uploaded directly. Pushing to GitHub does not automatically update this deployment.
