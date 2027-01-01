![Kid Habit Trainer: chores in real life, a city in the game](docs/cover.png)

# Kid Habit Trainer

A Telegram bot and mini app that turns a child's daily chores and exercises into building blocks. Do a task in real life, earn stars, build houses, grow a city.

[Русская версия](README.ru.md) · Live demo with sample data: [child, pixel world](https://kid-habit-trainer.vercel.app/?demo=blocks) · [child, toy world](https://kid-habit-trainer.vercel.app/?demo=toy) · [parent](https://kid-habit-trainer.vercel.app/?demo=admin)

![A task is marked done, a house is finished and moves to the city](docs/demo.gif)

## Why

Reminders alone get ignored, and nagging wears everyone out. Here the bot does the reminding, and the reward is something the child makes. The rules are deliberately gentle:

- Blocks come from finished tasks, not from purchases. There are no payments and no ads.
- Earned stars and blocks are not taken away for a miss. A late task still counts the same day for half the stars.
- One miss a week does not break the streak. If a child starts midweek, misses don't count until Monday.
- It runs on trust: no photo or video proof.

## What it does

| Child | Parent |
| --- | --- |
| Gets reminders in Telegram with "Done" and "Snooze" buttons | Creates tasks by weekday or by calendar date |
| Follows animated exercise cards with a set and rest timer | Sets points, the weekly goal and the reward |
| Builds block by block, from blueprints, or to a resident's order | Sees what is done, late or missed |
| Watches the builds turn into a 3D city | Manages several children, with shared and personal tasks |
| Teams up with friends around a shared chest | Approves every friend before they join |

The interface is in English and Russian, with two original visual worlds.

| Tasks | Build | City | Parent |
| --- | --- | --- | --- |
| ![Tasks for today](docs/tasks.png) | ![Build site](docs/build.png) | ![City map](docs/city.png) | ![Parent screen](docs/parent.png) |

## How it works

```mermaid
flowchart LR
  TG[Telegram] -- webhook --> FN[Supabase Edge Function]
  CRON[pg_cron, every minute] --> FN
  APP[Mini app on Vercel] -- signed initData --> FN
  FN --> DB[(Postgres, schema bot)]
  FN -- messages --> TG
```

- **Server:** one Deno function in TypeScript. The game logic does not depend on Deno or the network, so it is tested on Node with an in-memory Postgres (PGlite).
- **Mini app:** plain HTML, CSS and JavaScript with no build step. The city is drawn with three.js, and buildings are generated from the child's own blocks.
- **Access:** the app is authorised by Telegram's signature. The `bot` schema is not exposed through the Supabase Data API.

| Path | Contents |
| --- | --- |
| `supabase/functions/bot/` | `index.ts` entry point, `app.ts` main logic, `game.ts` rules, `orders.ts` residents' orders, `plans.ts` blueprints, `team.ts` teams |
| `supabase/migrations/` | database schema and the every-minute job |
| `webapp/` | child screen (`index.html`), parent screen (`admin.js`), city (`town.js`, `model.js`) |
| `design/` | visual rules and game design notes (partly in Russian) |
| `tests/` | logic tests |

## Run your own

One installation serves one family and the friends it invites. You need a Telegram bot token from [@BotFather](https://t.me/BotFather), a Supabase project, and static hosting such as Vercel.

1. **Database.** Apply the migrations in order. `DATABASE_URL` is the connection string of your project, `REF` is its reference id.
   ```sh
   for f in supabase/migrations/*.sql; do
     sed "s/<PROJECT_REF>/$REF/" "$f" | psql "$DATABASE_URL" -v ON_ERROR_STOP=1 || break
   done
   ```
2. **Function.** Save the token as the `TELEGRAM_BOT_TOKEN` secret in the Supabase dashboard (Edge Functions → Secrets), then deploy. The function checks callers itself, so JWT verification is off.
   ```sh
   supabase functions deploy bot --no-verify-jwt --project-ref "$REF"
   ```
3. **Mini app.** In `webapp/index.html`, replace `<PROJECT_REF>` in `API` with your project reference id. Publish the `webapp` folder and save its address:
   ```sql
   update bot.settings set app_url = 'https://your-app.example/', timezone = 'America/New_York';
   ```
4. **First parent.** Within a minute the bot registers its own webhook. Read the one-time code and send the bot `/start CODE`:
   ```sql
   select parent_code from bot.settings;
   ```
5. **Child.** In the app: Settings → Name and phone → invite link. Open it on the child's phone.

## Data about children

The database stores Telegram ids, the names people type in, tasks, marks and builds. It lives in your own Supabase project. Friends on a team see each other's names, progress and builds, but not personal tasks or rewards. Removing a friend or a sibling deletes their data.

## Development

```sh
npm install
npm run typecheck
npm test
```

To see the screens without Telegram, serve `webapp` with any static server and open `?demo=blocks`, `?demo=toy`, `?demo=friend` or `?demo=admin`.

## Licences

The code is released under the [MIT licence](LICENSE).

Third-party parts: three.js (MIT, `webapp/vendor/three.LICENSE`) and the fonts Press Start 2P, Handjet and Rubik (SIL OFL 1.1, `webapp/fonts/OFL-*.txt`). Exercise drawings, characters and textures are original.
