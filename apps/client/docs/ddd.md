# Client architecture: DDD for the Voilà web app

The client is a React app served as static files from Netlify. It shows goals the server owns, and asks the server to change them. It is used mostly on an iPhone, and on a desktop too.

This document says how the client code is organized and where new code goes. The server uses the same ideas: see [`apps/server/docs/ddd.md`](../../server/docs/ddd.md), which also describes the monorepo and the HTTP routes.

The short version: code is split by **feature**, and each feature has up to four **layers**, plus its strings.

- `domain/` holds presentation rules, as pure TypeScript.
- `data/` loads and caches what the server owns.
- `application/` holds the things a person can do.
- `ui/` holds the React components.
- `language/` holds the words.

## What the client decides, and what it doesn't

The server decides whether a change is allowed. The client decides how things look: which year a goal belongs to, how wide its stone is, what a search matches.

The client may check a form before sending it, using the same Zod schema from `@voila/types`. It never copies a server rule by hand. If the server says no, the client shows the message the server sent.

## Layout

```text
apps/client/
  .storybook/                 main.ts, preview.tsx, and MSW's service worker in public/
  scripts/screenshots.ts      saves a picture of every story, and fails if one breaks
  src/
    main.tsx                  entry
    app/
      App.tsx                 providers, toasts, the access gate, the shell
      Routes.tsx              every address in the app, and the screen it shows
      Shell.tsx               navigation: the bottom bar on a phone, the top bar on a desktop
    features/
      <feature>/
        index.ts              the feature's public API (its barrel)
        domain/               entities, value objects, view models
        data/                 collections, stores and query hooks
        application/          commands
        ui/                   components, each with its stories
        language/             en.ts and index.ts
    shared/                   nothing here knows about a feature
      api/                    request(), the query client, Memory, SessionEnd, ApiFailure
      i18n/                   the i18next instance, defineTranslations
      hooks/                  useT
      lib/                    Day, Clock, cn, saveFile, shareFile
      toast/                  Toasts, attempt
      ui/                     Button, Field, SegmentedControl, Stone, Screen, ConfirmDialog
    styles/app.css            Tailwind and the design tokens
    testing/                  Faker factories, fixtures and MSW handlers
```

## Features

| Feature     | Owns                                                                                           | Layers                  |
| ----------- | ---------------------------------------------------------------------------------------------- | ----------------------- |
| `access`    | The lock screen, first setup, passkeys, "Lock again after", `AccessGate`                       | all four                |
| `goals`     | The goals collection, `GoalEntity`, areas and their colors, `GoalCommands`, the goal screens   | all four                |
| `stack`     | The pile of stones on the home screen, `StackView`                                             | domain, ui              |
| `timeline`  | Finished goals by year, with search and filters                                                | domain, ui              |
| `year`      | One year's count by area, its photos and notes, the image to save, and the December invitation | domain, application, ui |
| `memories`  | Something finished around today in an earlier year                                             | domain, ui              |
| `backups`   | The download file and how it is read back, importing, and restoring a daily backup             | all four                |
| `reminders` | Whether this device gets notifications, and turning them on and off                            | all four                |

`stack`, `timeline`, `year` and `memories` are ways of looking at the same list, so they depend on `goals`. They leave each other alone, with one exception: `year` reads `StackView` from `stack/domain`, so that the image it saves has the same pile as the home screen. `goals` depends on none of them. Keep the graph one-way: if two features need each other, the shared part is a third feature or belongs in `shared/`.

## The layers

Dependencies point inward: `ui → application → data → domain`. A component may also read `data/` and `domain/` directly.

### `domain/`: presentation rules

`domain/` holds what would stay the same if the screens were redrawn. It imports types from `@voila/types`, helpers from `#shared/lib` and other features' `domain/`. It may use its own feature's strings. It never imports React, TanStack or the API.

Three kinds of file live here, each with a test beside it:

- **Entities** (`*.entity.ts`): an `as const` namespace of functions over one wire type, such as `GoalEntity.nextStep(goal)`. Take `Pick<Goal, ...>` when a function needs only a few fields.
- **Value objects** (`*.value-objects.ts`): small ideas with no identity, such as `Area` and its color.
- **View models** (`*.view-model.ts`): the shape one screen needs. `StackView.build(goals, year)` returns the stones from top to bottom with their widths and offsets.

`StackView` shows why this layer is worth having. How a year with one goal looks, or a year with sixty, is a rule. It is tested as numbers, with nothing rendered.

Pass the year or the time in as an argument. Anything that needs "today" reads it from `Day` or `Clock` in `#shared/lib`, never from `new Date()`, so stories and tests can stop time. date-fns does the arithmetic.

### `data/`: reading and caching

- **Collections** (`goals.collection.ts`): `createGoalsCollection(queryClient, request)` builds a TanStack DB collection. It takes its gateway as an argument, so a test can hand it another.
- **Stores** (`goals.store.ts`): the one collection the app uses, wired to the real gateway.
- **Query hooks** (`goals.queries.ts`): `useGoals()` is a live query over the collection.

Use a **collection** for a list that many screens read and the person edits. Goals are loaded once, and `stack`, `timeline` and `year` derive what they need from them. Use plain TanStack Query for the rest: access status, passkeys and settings. Both share one `QueryClient`.

Everything reaches the server through `request(method, path, body)` from `#shared/api`. It turns any failure into an `ApiFailure` whose message can be shown as it is.

### `application/`: what a person can do

`application/` holds commands, grouped in an `as const` namespace. A command is a plain async function, not a hook, so a button, a form and a keyboard shortcut can all call it.

```ts
// features/goals/application/goal-commands.ts
export const GoalCommands = {
  finish: (id: GoalId, input: FinishGoal) =>
    attempt(async () => keep(await request<Goal>("PUT", `/goals/${id}/finish`, input))),
} as const;
```

A command:

- calls the server and writes the goal that comes back into the collection, so every screen shows it without asking again;
- reports its own failure through `attempt`, and returns `null` so the caller knows to keep the form open;
- returns only what the caller needs in order to decide what happens next.

Ticking a step is the one optimistic change: `goalsCollection.update` shows it at once and rolls back if the server refuses. Everything else waits for the server, because telling someone a goal is saved when it isn't is the worst mistake this app can make.

### `ui/`: components

Each component has its own `.tsx` file, named for what it shows: `GoalForm`, `GoalStack`, `Timeline`. A component can call its feature's hooks and commands itself.

Keep rules out of components. If a line could be said as a sentence ("the newest stone is on top"), it belongs in `domain/`.

### `language/`: the words

Every string a feature shows lives in its `language/en.ts`, and `index.ts` registers it with `defineTranslations`. Components read it with `useT(strings)`, and other code with `strings.t("key")` at the moment it is needed. Keys are typed, so a wrong one fails the typecheck. Sentences are whole, with `{{name}}` for values and `_one` and `_other` for plurals.

The name is French and the interface is English. To add a language, write its file as `Translation<typeof en>` and register it beside `en`.

## Keeping goals private on screen

`AccessGate` wraps the router. Until the server confirms a session, the app renders the lock screen and asks for nothing else.

- **Any 401 locks the app.** `shared/api` announces it, and `access` puts up the lock and then clears everything in memory. No other feature handles 401.
- **The lock goes up before memory is cleared.** Clearing what a screen is still reading leaves that screen where it is. A query that must survive, which is only the access status, says so with `meta: { keep: true }`.
- **The app locks itself on time.** `access` knows when the session ends and locks then. It checks again when the page becomes visible, because iPhones pause timers in the background.
- **Goals stay in memory.** They are never written to `localStorage`, IndexedDB or a service worker cache.
- **The gate is a convenience.** The server's session check is what protects the data. The JavaScript is public, so nothing secret goes in it, including anything in a `VITE_` variable.

Only `access/application` imports `@simplewebauthn/browser`.

## Routes

Every screen has an address, so the back gesture works and a goal can be bookmarked. `app/Routes.tsx` is the only file that lists them, using wouter, and a route does nothing except choose a screen.

| Address             | Screen                                |
| ------------------- | ------------------------------------- |
| `/`                 | Home: the stack and goals in progress |
| `/goals/new`        | Add a goal                            |
| `/goals/:id`        | One goal                              |
| `/goals/:id/edit`   | Change a goal                         |
| `/goals/:id/finish` | Mark it done                          |
| `/timeline`         | Timeline, search and filters          |
| `/year/:year`       | One year                              |
| `/settings`         | Passkeys, lock time, data download    |

Addresses hold IDs and years. They never hold a goal's title or a search term.

## State

| State                                | Lives in                                 |
| ------------------------------------ | ---------------------------------------- |
| Anything the server owns             | The goals collection, or the query cache |
| Which screen, which goal, which year | The address                              |
| What is being typed                  | The form's component                     |
| Whether the app is locked            | `access/data`                            |

There is no global store. Before adding one, check that the state isn't already in this table.

## Look and accessibility

The design board is the reference for how screens look. Styling is Tailwind. Colors, fonts and the stone shapes are tokens in `styles/app.css` (`bg-pine`, `font-display`, `rounded-stone-a`), and class names are written out whole, because Tailwind only finds the ones it can read.

- Each area of life has a color, and its name always appears with it. Color is never the only signal.
- Touch targets are at least 44 pixels.
- Buttons are `<button>`, links are `<a>`, and every field has a label.
- With Reduce Motion on, a stone appears in place instead of dropping.

## Imports

There are no relative imports. Inside the client every import uses a `#` alias from `apps/client/package.json`.

| Alias                                                           | Resolves to                           |
| --------------------------------------------------------------- | ------------------------------------- |
| `#features/<f>`                                                 | The feature's barrel                  |
| `#features/<f>/domain` (also `data`, `application`, `language`) | That layer's `index.ts`               |
| `#features/<f>/ui/<Component>`                                  | `src/features/<f>/ui/<Component>.tsx` |
| `#features/<f>/<layer>/<file>`                                  | `src/features/<f>/<layer>/<file>.ts`  |
| `#shared/<x>`                                                   | `src/shared/<x>/index.ts`             |
| `#app/<Component>`                                              | `src/app/<Component>.tsx`             |

- From outside a feature, import its barrel: `#features/goals`.
- The exception is `domain/`, which reads another feature's rules through `#features/<x>/domain`, so that it doesn't pull in React.
- Files in the same layer import each other directly, never through their own barrel.

When you add a feature, add its keys to `package.json` `imports`. The `ui/*` key needs its own line because it ends in `.tsx`.

## Enforcement

`bun run lint` runs Biome, which fails on:

- any relative import;
- `shared/` importing `#features/**`, and anything except `main.tsx` and `app/` importing `#app/**`;
- `domain/` importing React, TanStack, `#shared/api`, `#shared/toast`, `#shared/ui` or any feature's `data/`, `application/` or `ui/`;
- `data/` importing any feature's `application/` or `ui/`;
- `application/` importing any feature's `ui/`;
- the client importing `@voila/server`.

Domain tests run under `bun test` with no browser. End-to-end tests (`e2e/*.e2e.ts`) use Playwright in GitHub Actions. They run the built client and the real server with a simulated passkey, and cover what must never break: setup works once, a stranger sees only the lock, a goal can be added and finished, and locking hides everything.

## Storybook

Storybook is the quickest way to see whether a design works. Every component with something to show has a `<Component>.stories.tsx` beside it, written with CSF factories (`preview.meta`, `meta.story`). `app/App.stories.tsx` shows each screen inside the whole app, on a phone and on a desktop.

**The server is mocked with MSW**, through `msw-storybook-addon`. Stories run the real `request()`, collection and commands, so they also cover errors, 401s and rollbacks. `testing/api.mock.ts` answers every route, and a story changes an answer in `beforeEach`:

```ts
export const Refused = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.refuse("post", "/goals", "That name is already on another goal.")),
});
```

**The data comes from Faker**, through the factories in `testing/factories.ts`. Pass what the story or test is about (`makeGoal({ area: "health" })`) and let the rest be made up. The seed and the date are fixed, so the same story looks the same every time. Look for text through the fixture (`FINISHED.title`), never by typing it out.

`bun run screenshots <folder>` builds Storybook and saves every story. It fails if a story throws, if its play function fails, or if a page is wider than the screen. `--filter <text>` captures some of them.

## Where does it go?

| You are adding                                    | Put it in                                                                                                   |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A presentation rule about one thing               | `domain/<name>.entity.ts`, with a test                                                                      |
| A small idea with no identity                     | `domain/<name>.value-objects.ts`                                                                            |
| The shape one screen needs                        | `domain/<screen>.view-model.ts`, with a test                                                                |
| Reading from the server                           | A collection for a list people edit, otherwise a hook in `data/<name>.queries.ts`                           |
| Something a person does                           | A command in `application/<name>-commands.ts`                                                               |
| A component                                       | `ui/<Component>.tsx` with its stories. Export it from the barrel only if another feature or `app/` needs it |
| Text a person reads                               | The feature's `language/en.ts`                                                                              |
| Made-up data                                      | `testing/factories.ts`                                                                                      |
| A screen                                          | A component in the feature's `ui/`, and a line in `app/Routes.tsx`                                          |
| A button, field or shape with no business meaning | `shared/ui/`                                                                                                |
| A date or formatting helper                       | `shared/lib/`                                                                                               |
| A wire type                                       | `packages/types`, together with the server change                                                           |

## Patterns we avoid

- **Redeclaring a wire type.** Narrow it with `Pick`.
- **Copying server data into React state.** The collection already has it.
- **Hooks for actions.** Write a command. Use a hook only for a subscription or React state.
- **Importing past a feature's barrel.** Export what you need, or ask whether it belongs in `shared/`.
- **Showing success early** for anything that would hurt to lose.
