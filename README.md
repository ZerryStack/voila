# Voilà

A private place to keep the goals you've finished. Each one adds a stone to your year, with a note and photos to remember it by. Only you can open it, with Face ID.

| Path              | What it is                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/client`     | React, Tailwind, TanStack DB. [How it's organized](apps/client/docs/ddd.md)                           |
| `apps/server`     | Hono on Netlify Functions, Drizzle on Netlify Database. [How it's organized](apps/server/docs/ddd.md) |
| `packages/types`  | Zod shapes, commands, enums and IDs that both share                                                   |
| `packages/domain` | The rules that the device and the server have to agree on                                             |

## Run it

You need [Bun](https://bun.sh).

```sh
bun install
cp .env.example .env   # then change SETUP_CODE
bun run dev            # http://localhost:5173
```

Your local goals live in `.netlify/db`, and photos in `.netlify/blobs`. Delete `.netlify` to start again.

| Command                             | What it does                                            |
| ----------------------------------- | ------------------------------------------------------- |
| `bun run storybook`                 | Every screen and component, with made-up data           |
| `bun run screenshots <folder>`      | Saves a picture of every story, and fails if one breaks |
| `bun run lint`, `typecheck`, `test` | Linting, types, and every test that needs no browser    |
| `bun run test:bundle`               | The functions, bundled and run the way Netlify does it  |
| `bun run db:generate`               | Writes a migration after you change the schema          |

`screenshots` needs a browser: run `bunx playwright install chromium` once.

### Tests that run in GitHub Actions

`.github/workflows/ci.yml` runs every check on each pull request and on `main`. The server and browser tests start Postgres in Docker with [Testcontainers](https://testcontainers.com). Netlify's build has no Docker, so it runs only the client and shared tests.

| Command            | What it does                                                               |
| ------------------ | -------------------------------------------------------------------------- |
| `bun run test:e2e` | The built app in a browser, with a simulated passkey and Netlify's headers |

If a browser test fails, download `playwright-report` from the run. It has a recording of every step.

## Put it on Netlify

1. **Choose the address first.** A passkey works only on the domain it was made on. If you change the domain later, you set up Face ID again.
2. Create a project on Netlify from this repository. `netlify.toml` has the build settings.
3. Add an environment variable called `SETUP_CODE`, at least 16 random characters, and mark it as secret. `openssl rand -base64 24` makes a good one.
4. Deploy. Netlify creates the database and applies the migrations.
5. Open the site on your iPhone straight away, enter the code and set up Face ID. Until you do, anyone with the code could claim the site.
6. Add a second passkey under **Access**, in case you lose the phone.

Deploy previews show the lock screen but can't be unlocked, because passkeys belong to the main address.

## If you lose every passkey

There is no reset on the site, because that would be a way in. Add a migration that empties the two tables, deploy it, and set up again with your code. Your goals aren't touched.

```sql
-- netlify/database/migrations/<timestamp>_reset_access/migration.sql
DELETE FROM passkeys;
DELETE FROM owner;
```

## Your data

- Every night Voilà backs up your goals to Netlify Blobs, apart from the database, and keeps 30 days. Restore one under **Settings**.
- **Download everything** gives you a zip with your goals and the photos themselves. Backups live in the same Netlify project as the app, so this is the copy that survives losing the project.
- Restoring and importing only add goals that are missing. They never change one that is there.
- Photos are made smaller on your device before they are sent, which also removes where they were taken.

## Without a connection

Voilà opens with Face ID and works offline. What you change is kept on the device, encrypted, and syncs when you're back online and Voilà is open. Add it to your Home Screen on an iPhone or iPad: Safari clears a site's storage after a week without a visit, and apps on the Home Screen are spared.

This needs a passkey that can make an encryption key, such as one in iCloud Keychain on iOS 18 or later. **Settings** says whether yours can. Photos you haven't just added, passkeys, reminders and backups need a connection.

`bun run dev` has no service worker. To try this locally, run `bun run build` and then `bun run --cwd apps/client preview` beside `bun run dev:api`.

## Reminders

On an iPhone or iPad, add Voilà to your Home Screen first, open it from there, and turn reminders on under **Settings**. There is nothing to set up on Netlify: the server makes its own keys the first time. They go out at 15:00 UTC. To change the time, edit `apps/server/src/functions/remind.mts`.

## What protects it

- The server sends goals only to a signed-in session. The lock screen is a courtesy; the check is on the server.
- Photos need the same signed-in session as everything else.
- Face ID is used through a passkey. Your iPhone may accept its passcode instead, and a website can't prevent that.
- Setup works once. After that the code does nothing.
- The code in this repository is public. Your goals, your setup code and your passkeys are not in it.
