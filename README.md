# Voilà

A private place to keep the goals you've finished. Each one adds a stone to your year, with a note to remember it by. Only you can open it, with Face ID.

| Path             | What it is                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/client`    | React, Tailwind, TanStack DB. [How it's organized](apps/client/docs/ddd.md)                           |
| `apps/server`    | Hono on Netlify Functions, Drizzle on Netlify Database. [How it's organized](apps/server/docs/ddd.md) |
| `packages/types` | Zod shapes, enums and IDs that both share                                                             |

## Run it

You need [Bun](https://bun.sh).

```sh
bun install
cp .env.example .env   # then change SETUP_CODE
bun run dev            # http://localhost:5173
```

Your local goals live in `.netlify/db`. Delete that folder to start again.

| Command                             | What it does                                            |
| ----------------------------------- | ------------------------------------------------------- |
| `bun run storybook`                 | Every screen and component, with made-up data           |
| `bun run screenshots <folder>`      | Saves a picture of every story, and fails if one breaks |
| `bun run lint`, `typecheck`, `test` | The quick checks                                        |
| `bun run test:bundle`               | The functions, bundled and run the way Netlify does it  |
| `bun run db:generate`               | Writes a migration after you change the schema          |

`screenshots` needs a browser: run `bunx playwright install chromium` once.

### Tests that run in GitHub Actions

`.github/workflows/ci.yml` runs every check on each pull request and on `main`. Two of them start a Postgres server in Docker with [Testcontainers](https://testcontainers.com), so they run there and never in Netlify's build, which has no Docker.

| Command            | What it does                                                               |
| ------------------ | -------------------------------------------------------------------------- |
| `bun run test:db`  | The repositories, and what happens when two requests arrive at once        |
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

## What protects it

- The server sends goals only to a signed-in session. The lock screen is a courtesy; the check is on the server.
- Face ID is used through a passkey. Your iPhone may accept its passcode instead, and a website can't prevent that.
- Setup works once. After that the code does nothing.
- The code in this repository is public. Your goals, your setup code and your passkeys are not in it.
