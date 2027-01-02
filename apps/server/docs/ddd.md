# Server architecture: DDD for the Voilà API

**Status:** in use. The code follows this document, and a change to one comes with a change to the other.

Voilà keeps the goals one person has finished. The server owns that data and decides who may see it. It runs as a few Netlify functions, stores rows in Netlify Database (Postgres) through Drizzle, and answers plain HTTP requests from the React client with Hono.

This document says how the server code is organized and where new code goes. The client uses the same ideas with its own layers: see [`apps/client/docs/ddd.md`](../../client/docs/ddd.md).

The short version: code is split by **feature**, and each feature has only the layers it needs.

- `domain/` holds the rules, the schemas and the ports. It does no I/O.
- `http/` holds one-line Hono routes and the services behind them.
- `db/` holds the Drizzle repositories.
- `adapters/` holds the classes that talk to anything else outside the process.

## The problem

Most server code starts out organized by technology: routes in one folder, queries in another, helpers in a third. That works while the program is small. As it grows, the same things go wrong in almost every codebase:

- **Business logic ends up everywhere.** A route checks one thing, a query filters by another, and a helper decides a third. Nobody can point to the place that says how the business works.
- **The same rule is written more than once.** The copies start out equal and drift apart, and each looks right where it stands.
- **Rules can't be tested without the world around them.** When a decision is made inside a request handler, checking it takes a server and a database.
- **Technology leaks into everything.** When the shape of a table is also the shape of the business, changing the database means changing the whole program.
- **Every feature is built its own way.** Each new one is a fresh set of decisions about where things go, and reading one teaches nothing about the next.

## What DDD solves

Domain-driven design puts what the program is about in the middle, and treats the rest as detail around it.

| Problem                    | What DDD does about it                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| Logic is scattered         | Rules live in one layer, `domain/`, under names that come from the subject                          |
| Rules are repeated         | A rule has one home, so there is somewhere to look before writing it again                          |
| Rules are hard to test     | The domain is plain functions over plain values. A test passes some in and looks at what comes out  |
| Technology leaks in        | The domain says what it needs as an interface. The database, HTTP and outside services plug into it |
| Every feature is different | Every feature has the same layers, and a layer always means the same thing                          |
| A change reaches too far   | A feature is one folder. Others may use its domain and nothing else                                 |

It also gives everyone one vocabulary. The word a person uses for something is the word in the code, so a request can be read straight into the place it belongs.

## Why it suits AI

Much of this code is written by AI. A model writes good code when it can see what good looks like, and it starts each session knowing nothing about the last one. Left to choose, it makes a sensible choice each time, and a different one each time. Ten sensible choices make an inconsistent codebase.

A strict structure takes those choices away:

- **There is one right place for everything.** "Where does this go?" has an answer in [a table](#where-does-it-go), not a judgment to make again. Two sessions given the same task produce the same files.
- **Every feature is an example of the next.** They have the same folders, file names and shapes, so a model can read one and repeat it. Good patterns spread the way bad ones usually do.
- **A name says what is inside.** `access.entity.ts`, `file.store.port.ts` and `backup.workflow.ts` can be found and understood without being opened. That leaves more of the model's attention for the task.
- **A task fits in view.** A feature is one folder and its neighbors are behind barrels, so a change can be made well without reading the whole repository.
- **Mistakes are caught by a machine.** Lint rules fail when a layer imports what it shouldn't, and each says how to fix it. The model corrects itself before a person has to look.
- **Its work can be checked quickly.** Rules are pure, so a model can write one, test it in milliseconds and know whether it is right. The person reviewing knows where the decisions are, and can skim the rest.

### The recipe

A new feature is always built in this order, by a person or by a model:

1. **Types.** What crosses the wire goes in `@voila/types`, as Zod schemas.
2. **Rules.** What is always true goes in the domain, as pure functions with tests.
3. **Ports.** What the domain needs from outside is an interface, a token and a fake.
4. **Adapters.** The repository, or whatever provides the port for real, with its own test.
5. **Service and routes.** Load, ask the rules, save. The route is one line.
6. **Wiring.** One line in `di/register.ts`.

Each step depends only on the ones before it, so each can be checked before the next begins.

## The ideas

Domain-driven design means organizing code around what the program is about, not around its technology. Here that is goals, access and reminders, not routes, queries and helpers. These are the words this document uses:

| Word              | Meaning                                                                                 | Here                                     |
| ----------------- | --------------------------------------------------------------------------------------- | ---------------------------------------- |
| **Entity**        | Something that stays the same thing while it changes. A renamed goal is still that goal | The `Goal` and `Session` types           |
| **Value object**  | Something that is only its value. Two equal dates are the same date                     | `LocalDate`, `GoalId`, `Area`            |
| **Rule**          | Something that is always true about entities. It has no identity and remembers nothing  | `GoalRules.apply`, `AccessEntity.isLive` |
| **Port**          | What the domain needs from outside, as an interface                                     | `GoalRepository`, `PasskeyVerifier`      |
| **Adapter**       | One way to provide a port, with a real technology                                       | `DrizzleGoalRepository`, `WebPushSender` |
| **Service**       | The order things happen in: load, ask a rule, save                                      | `GoalsService`, `AccessService`          |
| **Command**       | What a person did, as data that can be kept and sent later                              | `goal.finish`, `entry.add`               |
| **Feature slice** | Everything about one subject in one folder, from the route to the table                 | `features/goals`                         |

Clean architecture adds one law: **dependencies point inward**. The domain is in the middle and knows nothing about HTTP, SQL or Netlify. It says what it needs as a port, and the outside provides it.

```text
        http/  ─────►  domain/  ◄─────  db/
     routes, services  rules, schemas,  repositories
                       ports
                          ▲
                          │
                       adapters/
                    Blobs, passkeys, push
```

`domain/` may use `@voila/domain` and `@voila/types`, which depend on neither app.

## The monorepo

| Path              | Package         | Holds                                                                 |
| ----------------- | --------------- | --------------------------------------------------------------------- |
| `packages/types`  | `@voila/types`  | Zod wire shapes, commands, enums and branded IDs. Both apps import it |
| `packages/domain` | `@voila/domain` | The rules about goals, which both apps run                            |
| `apps/server`     | `@voila/server` | `features/`, `workflows/`, `shared/` and the function entry points    |
| `apps/client`     | `@voila/client` | The React app                                                         |

`packages/domain/src` has three folders: `rules/`, `errors/` and `testing/`, which makes commands for tests and is imported as `@voila/domain/testing`.

Neither package imports an app. The apps never import each other; they meet only at these shapes and rules.

**Bun is the toolchain, not the runtime.** Bun installs packages, runs scripts and runs tests. Netlify runs the deployed functions on Node.js, so nothing under `src/` may use `Bun.*` or `bun:*`. Test files may import `bun:test`.

## Three constraints that shape the code

1. **The address is public and the data is not.** Every route needs a signed-in session, except the few `access` mounts in a function of their own. Forgetting to think about access must fail closed.
2. **Nothing survives between requests.** A function may start cold on any call, so module-level state is a cache at best. Anything that matters is a row.
3. **There is one owner.** There are no user accounts, roles or tenant columns. The database enforces that a second owner can't be created.

## Layout

```text
apps/server/
  drizzle.config.ts           writes migrations to <root>/netlify/database/migrations
  dev/serve.ts                runs the API on your computer, on a local Postgres
  src/
    functions/                Netlify entry points, a few lines each
      access.mts              what a visitor can call before unlocking, with a strict rate limit
      api.mts                 everything else, behind the session check
      backup.mts, remind.mts, sweep.mts
                              the daily schedules
    di/
      di.ts                   InjectionToken, provide, inject, reset
      register.ts             the composition root: wires each token to its implementation
    features/
      <feature>/
        domain/               <name>.schemas.ts, <name>.entity.ts, ports, tokens, fakes
        http/                 <feature>.routes.ts, <name>.service.ts
        db/                   <name>.repo.ts
        adapters/             <technology>.<name>.adapter.ts
    workflows/                work that spans features or that no request waits for
    shared/                   no business meaning: nothing here imports a feature
      domain/                 DomainError and its subclasses, the clock port
      database/               connection, Drizzle schema, currentDb(), write()
      http/                   publicApp, privateApp, body and params, the session gate port
      config/                 environment variables, parsed once with Zod
    testing/                  setupFakes, setupDatabase, and local stand-ins for Postgres and Blobs
```

Migrations sit at the repository root because Netlify applies only what it finds in `netlify/database/migrations`. `@netlify/database` is listed in the root `package.json` as well as here for the same reason: Netlify looks there to decide whether to create a database at all.

## Features

| Feature     | Owns                                                                                                                  | Layers                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `access`    | The owner, passkeys, challenges, sessions, the setup code and how long a session lasts                                | domain, http, db, adapters |
| `goals`     | Goals with their steps, count, progress notes and which photos they have; someday; finishing and reopening; importing | domain, http, db           |
| `files`     | Uploading and opening files, which kinds are allowed, and clearing away unused ones                                   | domain, http, adapters     |
| `backups`   | One backup a day, and how long it is kept                                                                             | domain, http, adapters     |
| `reminders` | Which goals are due a mention, the devices that asked, and sending to them                                            | domain, http, db, adapters |

Uploaded files and backups are in Netlify Blobs, behind the `FileStore` and `BackupStore` ports. `files` knows nothing about goals: whoever uses a file keeps its ID, as `goals` does for its photos. Removing a photo removes that link, and the `backup` workflow deletes the file once no goal and no kept backup has it, so restoring a backup brings photos back too.

A file is identified by its first bytes, never by what the upload says it is. To allow another kind, add its signature to `FileRules` in `@voila/domain`. To use files in another feature, store the ID and add it to what the `backup` workflow counts as used, or it will be cleared away.

`goals` never asks who is calling. By the time one of its routes runs, `privateApp` has already checked the session.

The stack, the timeline and the year view are not server features. They are ways of looking at goals, so they live in the client.

## The layers

Dependencies point inward: `http`, `db` and `adapters` may import `domain`, and `domain` imports none of them.

### File names

Words are joined by dots, and the last one says what kind of file it is.

| File                                                          | Holds                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------- |
| `<name>.rules.ts`                                             | Rules both sides need, in `packages/domain`                         |
| `<name>.entity.ts`                                            | Rules only the server needs                                         |
| `<name>.schemas.ts`                                           | Shapes only the server needs                                        |
| `<name>.port.ts`                                              | An interface for something outside                                  |
| `<name>.token.ts`, `<name>.fake.ts`                           | How to ask for a port, and what stands in for it in tests           |
| `<name>.repo.ts`                                              | The Drizzle repository, in `db/`. Its port is `<name>.repo.port.ts` |
| `<technology>.<name>.adapter.ts`                              | Anything else that provides a port                                  |
| `<name>.service.ts`, `<name>.routes.ts`, `<name>.commands.ts` | What `http/` is made of                                             |
| `<name>.workflow.ts`                                          | Work that no request waits for                                      |

### `domain/`: rules, schemas and ports

Files are named by suffix:

- **Schemas** (`<name>.schemas.ts`): Zod schemas the server needs and the client never sees, with the inferred type beside each one. A shape that crosses the wire goes in `@voila/types`, and the domain imports it from there.
- **Entities** (`<name>.entity.ts`): an `as const` namespace named `<Name>Entity`, made of pure functions. Each takes a value and returns a new one or throws a `DomainError`.
- **Ports** (`goal.repo.port.ts`, `passkey.verifier.port.ts`): interfaces for what the domain needs from outside. Each has a **token** (`goal.repo.token.ts`) and an in-memory **fake** (`goal.repo.fake.ts`) beside it.
- **Tests** (`<name>.entity.test.ts`): beside the file, with no database and no network.

```ts
// features/reminders/domain/reminder.entity.ts
export const ReminderEntity = {
  /** The calendar day it is in a time zone. */
  today: (now: Date, timeZone: string): LocalDate =>
    LocalDate(new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(now)),
} as const;
```

Entities are pure: they don't inject repositories, read the clock or wait for anything. A service loads the data, passes it in with the time, and saves the result. That keeps every rule testable with plain objects. The one exception is `AccessEntity.newToken()`, because a token has to be random.

The name is a convention worth being exact about. The entity is the `Session` type. `AccessEntity` is the set of functions about it.

The rules about goals are in `GoalRules`, in `@voila/domain`, because the client runs them as well. `GoalRules.apply(goal, command, now)` is the whole of it: what a goal looks like after a command, or a `RuleError` that says why not.

#### `<Name>Rules` or `<Name>Entity`?

Ask one question: **if the server and the client disagreed about this, would it be a bug?** If so, it goes in `@voila/domain` as `<Name>Rules`, and both use it. If only one side ever asks, it goes in that side's `domain/` as `<Name>Entity`.

| Question                                                   | Who asks         | Where                                |
| ---------------------------------------------------------- | ---------------- | ------------------------------------ |
| What does this command do to the goal?                     | Both             | `GoalRules.apply`                    |
| Is it finished, in progress or kept for someday?           | Both             | `GoalRules.isFinished` and its two   |
| Is there room for another step or photo?                   | Both             | `GoalRules.hasRoomForStep`, `…Photo` |
| How long does a visit last?                                | Both             | `AccessRules`                        |
| What goes in a backup, and which of its goals are missing? | Both             | `BackupRules`                        |
| What kind of file is this?                                 | Both             | `FileRules`                          |
| Is the setup code right? Is this challenge still good?     | Only the server  | The server's `AccessEntity`          |
| What should today's notification say?                      | Only the server  | `ReminderEntity`                     |
| Which goals were finished in 2026, newest first?           | Only the screens | The client's `GoalEntity`            |

Both sides includes the stand-in server in Storybook, which runs on the client. That is why `GoalRules.restore` is shared.

A limit that a schema also checks, such as `STEP_LIMIT`, is a constant in `@voila/types`, because the rules may import the types and not the other way around.

Not everything that says no is a rule in this sense. "A deleted goal can't come back" and "the photo has to have arrived" can only be known by looking, so the service that looks decides them.

Rules worth knowing, because they are easy to break by accident:

- A goal is finished when `finishedOn` is set. There is no second status field that could disagree with it.
- Steps never finish a goal. You can finish with steps still open, and ticking the last step changes nothing else.
- Finishing a goal that is already finished changes its date and note.
- "Did it" creates a goal and finishes it with one command. It follows the same rules as any other finish.
- Dates a person picks are calendar days (`YYYY-MM-DD`), not instants, and date-fns does the arithmetic. The server runs in UTC, so a finish date may be up to one day ahead of the server's date, and no further.

### `http/`: routes and services

`<feature>.routes.ts` is a Hono app with the feature's routes. A route is one line: it reads the address and body with a Zod schema, calls a service and sends back what it returns.

```ts
// features/backups/http/backups.routes.ts
export const backupsRoutes = new Hono().get("/", async (c) => c.json(await BackupsService.days()));
```

`<feature>.commands.ts` is the same idea for changes. It hands each type of command to a service:

```ts
// features/goals/http/goals.commands.ts
export const goalCommands = defineCommands(GoalCommandSchema, {
  "goal.create": GoalsService.add,
  "goal.finish": GoalsService.change,
  // …one for every type in the schema, or it doesn't compile
});

// functions/api.mts
const app = privateApp().route("/commands", commandRoutes(goalCommands)).route("/goals", goalsRoutes);
```

**Services** (`<name>.service.ts`) do the orchestration: inject repositories, load, call the entity, save inside `write()`. If a service has an `if` about what is allowed, and the answer doesn't depend on what it just looked up, that `if` is a rule and belongs in the domain.

### `db/`: repositories

`db/` implements the domain's repository interfaces with Drizzle (`DrizzleGoalRepository implements GoalRepository`). Rows are mapped to domain types here, and a Drizzle row type never leaves this folder.

A repository loads and saves. It returns what it found and lets the domain judge it, so it never compares a date to decide whether something is allowed. Deleting what is over in bulk, as `sweep` does, is fine: that is tidying, and nothing relies on it.

Writes go through `write()` from `#shared/database`, which runs one transaction. Repositories reach the connection with `currentDb()`, so a repository called inside `write()` joins that transaction without being passed anything.

Guarantees that must hold when two requests race belong in the database as well as in the entity. Four matter here: one owner, one use per challenge, one row per credential ID, and one row per command.

### `adapters/`: everything else outside

An adapter implements a domain port against a library or service. Its file name starts with the technology and ends in `.adapter.ts`: `access/adapters/simplewebauthn.passkey.verifier.adapter.ts`. It is the only server file that imports `@simplewebauthn/server`, so `access` can be tested without real cryptography.

## Commands

A goal is never changed by sending what it should look like. The client sends **what the person did**, as a typed command, to `POST /api/commands`, and the server runs it. That is what lets a device work offline: it keeps the commands and sends them later, in order.

- **Each runs once.** A command's ID is made on the device and never changes. The `commands` table has a row for each that has run, written in the same transaction, so one that arrives twice gets its first answer again. The row says what type it was and how it ended, never what was in it.
- **A no is final.** `rejected` comes with a reason for the person, and the next command still runs. Anything unexpected is a 500 instead, and the device sends the batch again.
- **Say the change, not the result.** `goal.count` carries `by: 1`, so counting on two devices adds up. `goal.edit` carries only the fields that changed, so two edits to different fields both survive. For one field, the last to arrive wins. Deleting wins over everything.

To add a command: add it to the feature's schema in `packages/types`, say what it does in `packages/domain`, and name its handler in `<feature>.commands.ts`. A new feature exports its own handlers and is added to `commandRoutes(...)` in `functions/api.mts`.

Passkeys, settings, reminders and importing are ordinary routes, because they only make sense with a connection.

### What is new

`GET /api/goals?after=412` answers with the goals that changed since version 412, the IDs of those that were deleted, and the version it is now. Every `save` and `remove` takes the next number from `sync_state` with `nextVersion()`. That locks the row until the transaction ends, so versions appear in order and none can be skipped. Deleting sets `deleted_at` and takes a version like any other change, so devices hear about it. Repositories leave those rows out of everything but `changes`. After 30 days, when no backup has the goal any more, `sweep` erases what was in it and keeps the row.

To sync another table, spread `synced()` into its columns in `schema.ts`. That adds `version` and `deleted_at`.

## Requests

Addresses name things, and the method says what happens to them: `GET /api/goals`, `PUT /api/files/:id`. Goal text travels only in bodies, never in an address, where logs would keep it.

Every function starts from one of two Hono apps in `shared/http`:

- **`privateApp()`** checks the session before it matches a route. Anything mounted on it is private without doing anything, and a new route can't forget.
- **`publicApp()`** has no session check. Only `functions/access.mts` uses it, and only for `publicAccessRoutes`.

Both refuse a change whose `Origin` isn't this site, turn errors into one shape, and send `Cache-Control: no-store`. A test calls every private route as a stranger, and another lists the public routes exactly, so making something public always shows up in review.

### Errors

| Thrown                | Status | Meaning                                                                 |
| --------------------- | ------ | ----------------------------------------------------------------------- |
| Zod failure on input  | 400    | The first problem, in words, such as "Give the goal a name."            |
| `NotSignedInError`    | 401    | No session, or it has ended. The client shows the lock                  |
| `EntityNotFoundError` | 404    | The row doesn't exist                                                   |
| `BusinessLogicError`  | 409    | A rule said no. The message is written for the person                   |
| Anything else         | 500    | Logged by name and place only, and described to the client as a failure |

Logs never contain goal text, notes, the setup code, cookies or passkey responses.

## Access

Face ID reaches a website through passkeys (WebAuthn). The iPhone keeps the private key and the server stores only the public key.

**Setup happens once.** The owner enters `SETUP_CODE`, the phone creates a passkey, and the server creates the owner row and the passkey row in one transaction. From then on setup is refused, even with the right code. Another passkey can be added only from a signed-in session.

**Each visit** the server issues a challenge, the phone signs it after Face ID, and the server verifies the signature and creates a session.

The rules:

- User verification is required, and it is checked on the server too. The phone may accept its passcode in place of Face ID. A website can't prevent that, so nothing in the code or the interface should claim otherwise.
- A challenge is a row. It expires after five minutes, and answering it deletes it before anything is checked, so an answer can't be used twice.
- A session is a random token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. The database stores only its hash.
- A session ends a fixed time after unlocking: 15 minutes, 1 hour or 1 day. Locking deletes the row.
- Removing a passkey ends the sessions it opened. The last passkey can't be removed.
- Passkeys are bound to the site's domain. The expected origin comes from configuration, never from request headers. Changing the domain means setting up again.

Losing every passkey is recovered from Netlify, not from the site, so there is no reset endpoint to attack. The steps are in the README.

## Workflows

Most work is a service inside one feature. Code belongs in `workflows/` when it **spans features** or when **no request is waiting for it**.

A workflow is a plain function in `<name>.workflow.ts`. It calls feature services or ports, and a file in `functions/` triggers it. Only `functions/` knows that Netlify is the scheduler.

| Workflow | Trigger | Does                                                                                |
| -------- | ------- | ----------------------------------------------------------------------------------- |
| `sweep`  | Daily   | Deletes expired challenges and ended sessions, and erases goals deleted 30 days ago |
| `backup` | Daily   | Saves every goal, lets go of old backups, deletes unused files                      |
| `remind` | Daily   | Sends each device a notification about goals close to their target                  |

Three rules:

- **Safe to run twice.** A schedule can fire again and a background function is retried after an error. Write each step so that repeating it changes nothing.
- **Short, or in the background.** A scheduled function gets 30 seconds. Longer work needs a background function.
- **Never the only guard.** `sweep` tidies up. An expired session is refused because of its date, whether or not `sweep` has run.

There is no workflow engine: Restate needs a server that is always running, and functions aren't. If work appears that must resume halfway through, choose one then.

Features never import workflows.

## `shared/`

`shared/` is code with no business meaning, and it never imports a feature. Each concern is its own module with a barrel. If a file here starts to know what a goal is, move it into `goals`.

The session check looks like an exception. `shared/http` needs to ask "is this request signed in?", so it declares a `SessionGate` port, `access` implements it, and `di/register.ts` joins them.

## Dependency injection

Each port's token sits beside its interface. `di/register.ts` is the only file that connects tokens to real implementations, and `setupFakes()` from `testing/` connects the fakes.

`#di` exports `InjectionToken`, `provide`, `inject` and `reset`. It leaves out `register`, which entry points import from `#di/register`: `register.ts` imports every feature and every feature imports `#di`, so exporting it there would be a circle.

Name each injection at the top of the file, as a function called what the token is called, and use that everywhere below:

```ts
const fileStore = () => inject(fileStoreToken);

// then
await fileStore().get(id);
```

It has to be a function. An `inject()` that runs on import runs before anything is registered, and a test would keep the instance from the one before.

## Imports

There are no relative imports. Inside the server every import uses a `#` alias from `apps/server/package.json`, and another package is imported by name.

| Alias                                                  | Resolves to                          |
| ------------------------------------------------------ | ------------------------------------ |
| `#features/<f>/domain` (also `http`, `db`, `adapters`) | That layer's `index.ts`              |
| `#features/<f>/<layer>/<file>`                         | `src/features/<f>/<layer>/<file>.ts` |
| `#shared/<x>`                                          | `src/shared/<x>/index.ts`            |
| `#workflows/<file>`                                    | `src/workflows/<file>.ts`            |
| `#functions/<file>`                                    | `src/functions/<file>.mts`           |
| `#di`, `#testing`                                      | That folder's `index.ts`             |

A folder with an `index.ts` is a layer, and the `index.ts` is its barrel. Files in the same layer import each other directly, never through their own barrel. Everyone else imports the barrel.

One feature may read another only through `#features/<x>/domain`.

When you add a layer, add its key to `package.json` `imports`. An exact key wins over the `#features/*` catch-all.

## Enforcement

`bun run lint` runs Biome. The rules are in `biome.json`, and each says how to fix what it finds. It fails on:

- any relative import;
- an `if`, `while` or `? :` whose condition calls something or combines several checks. Give it a name first: `const isRight = timingSafeEqual(…); if (!isRight) …`. The rule is in `lint/name-conditions.grit`;
- `domain/` importing any feature's `http/`, `db/` or `adapters/`, or Drizzle, Hono, Netlify or SimpleWebAuthn packages;
- `http/` importing `db/` or `adapters/`, or either of those importing `http/`;
- `shared/` importing `#features/**` or `#workflows/**`, and a feature importing `#workflows/**`.

Importing past another layer's barrel, putting a rule in a service, and using `Bun.*` under `src/` are caught in review.

| Test                                  | Runs against                                                   |
| ------------------------------------- | -------------------------------------------------------------- |
| `*.entity.test.ts`                    | Plain values                                                   |
| `*.routes.test.ts`                    | The real routes and services, on the fakes from `setupFakes()` |
| `*.repo.test.ts`, `*.service.test.ts` | Postgres in Docker with the real migrations applied            |
| `bun run test:e2e`                    | The built app in a browser, on Postgres in Docker              |
| `bun run test:bundle`                 | The functions as Netlify bundles them, on Node                 |

Every repository has its own test beside it, in the feature's `db/`. `bunfig.toml` preloads `testing/setup.ts`, which starts one Postgres before the first server test and stops it after the last. A test calls `setupDatabase()` in `beforeEach` to empty it and wire the real repositories.

Run server tests with `bun run test`, or from `apps/server`, where Bun finds the `bunfig.toml`. They need Docker. GitHub Actions runs them, and Netlify's build doesn't.

When a service depends on a lock, add a test to `<feature>.service.test.ts` or `<feature>.commands.test.ts` that makes two requests at the same moment. It has to fail when you take the lock away.

Run `test:bundle` after adding a package or an alias. Netlify leaves packages out of the bundle as they are, and Node can't run TypeScript from one, so `tsconfig.json` has `paths` entries that make `@voila/types` and `@voila/domain` part of the bundle. `packages/domain` needs one of its own, for what it imports. Nothing else notices when that breaks.

## Worked example: is this challenge still good?

Signing in starts with a challenge, which is good for one answer within five minutes. That one sentence touches every layer, and each does only its own part.

**1. The domain has the rule.** It takes the challenge and the time, and knows nothing about where either came from:

```ts
// domain/access.entity.ts
challengeExpiresAt: (now: Date): Date => addMinutes(now, 5),
isFresh: (challenge: Challenge, now: Date): boolean => isBefore(now, challenge.expiresAt),
```

**2. The port says what is needed**, and that it happens once:

```ts
// domain/access.repo.port.ts
/** Deletes the challenge and returns it, so it can only ever be had once. Whether it is still good is a rule. */
takeChallenge(challenge: string, purpose: ChallengePurpose): Promise<Challenge | null>;
```

**3. The repository does only that.** "Once" stays in the database, because only the database can promise it when two requests arrive together.

**4. The service puts them in order:**

```ts
// http/access.service.ts
const challenge = await write(() => accessRepo().takeChallenge(claim.challenge, purpose));
const isGood = challenge !== null && AccessEntity.isFresh(challenge, clock().now());
if (!isGood) throw new BusinessLogicError("That took too long. Try again.");
```

**5. Each part has its own test.** The repository's test runs on Postgres and asks twice at once. The route's test runs on fakes, moves the clock five minutes and expects a no.

## Decisions

Each of these could have gone another way.

| Decision                                      | Instead of                                                     | Because                                                                                  | What it costs                                                                                   |
| --------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Functions in an `as const` namespace          | Classes with methods                                           | Goals cross the wire as plain data, and `GoalRules.apply` reads well wherever it is used | Nothing stops code from building a goal by hand. Review has to                                  |
| Entities are pure                             | Entities that load and save, as in `GoalEntity.softDelete(id)` | The client runs the same rules with no database. Tests need no fakes                     | A service could forget to ask. Sending every goal command through `apply` prevents most of that |
| Shared rules in a package                     | The server decides, and the client waits                       | The client has to work offline                                                           | A device with an old version runs old rules. The server decides in the end                      |
| Commands                                      | `PATCH` with the new goal                                      | Changes from two devices can both be kept                                                | Every new thing a person can do needs a command                                                 |
| Types come from Zod schemas in `@voila/types` | Types taken from the Drizzle tables                            | A goal is what we say it is, not how it is stored                                        | Repositories map rows by hand                                                                   |
| All tables in `shared/database/schema`        | Each feature with its own tables                               | Tables refer to each other across features, and features may not                         | `shared/` has to know the names of things                                                       |
| A small DI container                          | Passing repositories to every function                         | Services stay short, and tests swap everything in one call                               | What a file needs is at its top, not in its signature                                           |
| Deleting sets `deleted_at`                    | A table of deleted IDs                                         | Devices hear about a deletion the same way as any other change                           | Every query has to leave those rows out                                                         |
| Lint rules for the layers                     | Review                                                         | A rule nobody has to remember is a rule that holds                                       | `biome.json` is long                                                                            |

## What we leave out

- **Event sourcing.** The `commands` table says what ran, so nothing runs twice. Goals are not rebuilt from it.
- **Separate models for reading and writing.** One shape of a goal serves both.
- **Domain events.** Nothing needs to react to a goal being finished yet. Scheduled work goes in `workflows/`.
- **Aggregates as a pattern.** A goal is loaded and saved whole, with its steps, notes and photos. That is an aggregate, and it needs no more machinery than that.

Add one when something here can't be done well without it, and say so in this document.

## Changing the schema

1. Edit `shared/database/schema`.
2. Run `bun run db:generate`, and commit the migration with the code that needs it.
3. Netlify applies it during the deploy. A migration that fails stops the deploy.

Never edit a migration that has been applied; write another. Never push a schema straight to the hosted database. To rename or drop a column, add the new one first and remove the old one in a later deploy, because the old code is still running while the migration applies.

A deploy preview gets its own copy of the database, and that copy may contain real goals. Treat preview links as private.

## Where does it go?

| You are adding                                            | Put it in                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| A shape the client sends or receives                      | `packages/types`                                                           |
| A shape only the server uses                              | `features/<f>/domain/<name>.schemas.ts`                                    |
| A rule that both sides need                               | A function on `<Name>Rules` in `packages/domain`, with a test              |
| A rule that only the server needs                         | A function on `<Name>Entity`, with a test                                  |
| A route                                                   | A schema in `@voila/types`, then a route and a service function in `http/` |
| Storage for a feature                                     | An interface, token and fake in `domain/`, and a repository in `db/`       |
| A table or column                                         | `shared/database/schema`, then `bun run db:generate`                       |
| A library or service outside the process                  | A port in `domain/` and a class in `adapters/`                             |
| Scheduled, background or cross-feature work               | `workflows/<name>.workflow.ts`, triggered from `functions/`                |
| An environment variable                                   | The schema in `shared/config`, and the README                              |
| A utility with no business meaning that two features need | Its own module in `shared/`                                                |
| A new ID                                                  | A branded schema in `packages/types/src/ids.ts`                            |

If nothing fits, don't invent a new kind of file. Add the case here first.
