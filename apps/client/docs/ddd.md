# Client architecture: DDD for the Voilà web app

**Status:** in use. The code follows this document, and a change to one comes with a change to the other.

The client is a React app served as static files from Netlify. It shows goals the server owns, and asks the server to change them. It is used mostly on an iPhone, and on a desktop too.

This document says how the client code is organized and where new code goes. The server uses the same ideas: see [`apps/server/docs/ddd.md`](../../server/docs/ddd.md), which also describes the monorepo and the HTTP routes.

The short version: code is split by **feature**, and each feature has up to four **layers**, plus its strings.

- `domain/` holds presentation rules, as pure TypeScript.
- `data/` loads and caches what the server owns.
- `application/` holds the things a person can do.
- `ui/` holds the React components.
- `language/` holds the words.

## The problem

React says how to build a component. It says nothing about where everything else goes, so everything else goes into components. The same things then go wrong in most front ends:

- **Logic lives in components.** What to show, what is allowed and how to load it are mixed with how it looks. To check any of it you have to render a page.
- **Screens disagree.** Each one filters, sorts and counts for itself, so the same data gives different answers in two places.
- **Everything knows about the server.** When components call the API, a change to one address or field reaches all of them.
- **Changing the look breaks the behavior.** A redesign means rewriting logic that had nothing to do with the design.
- **Every screen is built its own way.** One uses a hook, the next a context, the third an effect. Reading one teaches nothing about the next.

## What DDD solves

DDD is usually described for servers, but the idea fits here just as well: put what the app is about in the middle, and make React and the network details around it.

| Problem                     | What DDD does about it                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| Logic lives in components   | It moves to `domain/`, which can't import React. Components only show things               |
| Screens disagree            | An entity or view model answers the question once, and every screen asks it                |
| Everything knows the server | Only `data/` loads and only `application/` changes things                                  |
| Redesigns break behavior    | `ui/` can be thrown away and written again, and the rules and their tests stay as they are |
| Every screen is different   | Every feature has the same layers, and a layer always means the same thing                 |

## Why it suits AI

The server's document explains [why a strict structure suits AI](../../server/docs/ddd.md#why-it-suits-ai): one right place for everything, every feature an example of the next, and mistakes caught by lint. Front ends need it even more, because there are so many accepted ways to do the same thing. A model has seen all of them, and without a structure it will use all of them.

- **No choice between patterns.** Something a person does is a command, never a hook. What a screen needs is a view model, never an effect. The model doesn't pick, so it doesn't pick differently next time.
- **Logic can be checked without looking.** A model can't easily tell whether a page is right, but it can tell whether a function returned the right numbers. The more that is in `domain/`, the more of its work it can prove.
- **What does need looking at has a story.** Every component can be opened by itself in Storybook, with made-up data, and a picture of each is saved. A model can look at those, and so can you.
- **Words are in one file.** Text can be changed without touching a component, and a wrong key doesn't compile.

### The recipe

A new feature is always built in this order, by a person or by a model:

1. **Domain.** The entity functions and view models, with tests. Nothing is rendered yet.
2. **Data.** How it is loaded, unless a collection already has it.
3. **Application.** One command for each thing a person can do.
4. **Language.** The words.
5. **UI.** Components that read, show and call commands, each with its stories.
6. **Route.** One line in `app/Routes.tsx`, if it is a screen.

## The ideas

The server's document explains the [words that both share](../../server/docs/ddd.md#the-ideas): entity, value object, rule, port, command and feature slice. The client adds these:

| Word           | Meaning                                                                            | Here              |
| -------------- | ---------------------------------------------------------------------------------- | ----------------- |
| **View model** | The shape one screen needs, worked out from goals. It is data, so it can be tested | `StackView.build` |
| **Collection** | Everything of one kind that this device knows about, kept current for every screen | `goalsCollection` |
| **Feed**       | How that collection is filled: from the vault first, then from the server          | `goalsFeed`       |
| **Queue**      | Commands that are done here and not yet sent                                       | `CommandQueue`    |
| **Vault**      | The sealed copy on this device, which only the passkey can open                    | `Vault`           |

On the server, the domain is surrounded by HTTP and SQL. Here it is surrounded by React and the network, and the law is the same: the middle knows nothing about the outside.

## What the client decides, and what it doesn't

There are three kinds of rule, and who needs one says where it goes.

| Kind                                                              | Example                                        | Where                                     |
| ----------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------- |
| Both sides have to agree                                          | What finishing does. Whether a step still fits | `GoalRules` and others in `@voila/domain` |
| Only the client asks, and it's about how things look or are found | How wide a stone is. What a search matches     | This feature's `domain/`                  |
| Only the server can know                                          | Whether a goal was deleted on another device   | The server. The client shows its answer   |

The client runs the shared rules first, so a change is on screen at once. The server runs them again and has the last word. They can only disagree when the server knows something the device didn't, and then the change is taken back and explained.

A form is checked with the same Zod schema from `@voila/types` that the server uses. Never type a rule or a limit by hand in the client: import it. If it isn't shared yet, move it to `@voila/domain`.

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
        ui/                   components, each with its stories and, if it has a look of its own, its .module.css
        language/             en.ts and index.ts
    shared/                   nothing here knows about a feature
      api/                    request(), the query client, Memory, SessionEnd, ApiFailure
      i18n/                   the i18next instance, defineTranslations
      hooks/                  useT
      lib/                    Day, Clock, cn, saveFile, shareFile
      toast/                  Toasts, attempt
      ui/                     Button, Field, SegmentedControl, Stone, Screen, ConfirmDialog
    styles/                   what the whole app shares: app.css imports Tailwind, fonts, tokens and base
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
| `files`     | Files waiting to be uploaded, and the address to open one from                                 | domain, data            |
| `sync`      | The banner that says what isn't synced yet, and the offline setting                            | domain, ui              |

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

- **Feeds** (`goals.feed.ts`): what the server has, as far as this device knows. It starts from the copy in the vault, then asks for what is new since that version, and again whenever the connection is back.
- **Stores** (`goals.store.ts`): the TanStack DB collection the app uses, filled by the feed. It also registers with the command queue, which is how the feature says what its commands look like on screen.
- **Query hooks** (`goals.queries.ts`): `useGoals()` is a live query over the collection.

Use a **collection** for a list that many screens read and the person edits. Goals are loaded once, and `stack`, `timeline` and `year` derive what they need from them. Use plain TanStack Query for the rest: access status, passkeys and settings.

Everything reaches the server through `request(method, path, body)` from `#shared/api`. It turns any failure into an `ApiFailure` whose message can be shown as it is.

### `application/`: what a person can do

`application/` holds commands, grouped in an `as const` namespace. A command is a plain async function, not a hook, so a button, a form and a keyboard shortcut can all call it.

```ts
// features/goals/application/goal-commands.ts
export const GoalCommands = {
  count: (id: GoalId, by: 1 | -1) => attempt(() => submit("goal.count", id, { by })),
} as const;
```

A command:

- submits a typed command, checked first by the schema the server will check it with;
- reports its own failure through `attempt`, and returns `null` so the caller knows to keep the form open;
- returns only what the caller needs in order to decide what happens next.

Nothing waits for the server. `CommandQueue.submit` runs the command through `GoalRules`, shows the result, keeps it in the vault and sends it when it can. So a command that returns a goal means "done on this device". What isn't on the server yet is always visible in the banner, and a change the server refuses is taken back and explained there until it is dismissed.

Commands that need a connection anyway, such as adding a passkey or importing a file, call `request()` directly.

### `ui/`: components

Each component has its own `.tsx` file, named for what it shows: `GoalForm`, `GoalStack`, `Timeline`. A component can call its feature's hooks and commands itself.

Keep rules out of components. If a line could be said as a sentence ("the newest stone is on top"), it belongs in `domain/`.

### `language/`: the words

Every string a feature shows lives in its `language/en.ts`, and `index.ts` registers it with `defineTranslations`. Components read it with `useT(strings)`, and other code with `strings.t("key")` at the moment it is needed. Keys are typed, so a wrong one fails the typecheck. Sentences are whole, with `{{name}}` for values and `_one` and `_other` for plurals.

The name is French and the interface is English. To add a language, write its file as `Translation<typeof en>` and register it beside `en`.

## Worked example: one more book

A goal counts to 12 books. The person taps +1 on a train, with no connection.

1. **`ui/`** The button calls `GoalCommands.count(goal.id, 1)`. It decides nothing.
2. **`application/`** `submit` makes the command `{ type: "goal.count", by: 1 }` with an ID of its own, and checks it with the schema the server will use.
3. **`shared/sync`** The queue asks the feature what the command does. `goals.store.ts` answers by running `GoalRules.apply`.
4. **`data/`** The collection changes, so every screen that shows the goal does too. The command is sealed in the vault.
5. **`domain/`** `GoalEntity.progress(goal)` says how far along it is, and the component draws that.
6. **Later**, the connection is back. The queue sends the command, the server runs the same `GoalRules.apply` on the goal as it has it, and the feed brings back the result. If an iPad counted one too, both count.

No component knew about the connection, and no rule was written twice.

## Worked example: is there room for another step?

A goal can have 50 steps, and then the form stops offering "Add a step". It is tempting to compare two numbers in the component. But it can be said as a sentence, so it is a rule, and the server has to agree with it, so it is a shared one:

```ts
// packages/domain/src/goal.rules.ts
hasRoomForStep: (steps: readonly unknown[]): boolean => steps.length < STEP_LIMIT,

// features/goals/ui/StepsEditor.tsx
const hasRoom = GoalRules.hasRoomForStep(steps);
```

The component asks and shows the answer. If only the client had cared, the rule would be in `features/goals/domain/` instead.

## Keeping goals private on screen

`AccessGate` wraps the router. Until the server confirms a session, the app renders the lock screen and asks for nothing else.

- **Any 401 locks the app.** `shared/api` announces it, and `access` puts up the lock and then clears everything in memory. No other feature handles 401.
- **The lock goes up before memory is cleared.** Clearing what a screen is still reading leaves that screen where it is. A query that must survive, which is only the access status, says so with `meta: { keep: true }`.
- **The app locks itself on time.** `access` knows when the session ends and locks then. It checks again when the page becomes visible, because iPhones pause timers in the background.
- **What is kept here is sealed.** See below. Nothing readable is written to `localStorage`, IndexedDB or a service worker cache.
- **The gate is a convenience.** The server's session check is what protects the data. The JavaScript is public, so nothing secret goes in it, including anything in a `VITE_` variable.

Only `access/application` imports `@simplewebauthn/browser`.

## Working offline

**The vault** (`#shared/vault`) is what Voilà keeps on a device: the goals, the commands that haven't been sent, and photos on their way. It is encrypted with a key that the passkey makes during Face ID (the WebAuthn PRF extension), and the key can't be read by any script. Locking deletes the key. Opening the app offline is the same Face ID, and a passkey that can't make the key can't open the vault.

- Not every passkey can make a key. Then there is no vault, everything works while there is a connection, and unsent changes last only as long as the page. The banner says so.
- Between unlocking and locking, the key itself stays in IndexedDB so that a reload doesn't ask again. The browser won't hand it out, and it is deleted at the same time the session ends.
- If the server can't be told about a lock, it is told before anything else next time.

**The queue** (`#shared/sync`) is `@tanstack/offline-transactions` with the vault as its storage. It sends one batch at a time, in order, and tries again for as long as it takes. A change is on screen a few milliseconds before it is in the vault, because browsers only store things in the background. A page killed within that moment loses it. Only one tab can keep a queue. Another tab works, but needs a connection until the first one closes and it takes over.

**The service worker** (`src/service-worker/sw.js`) opens the app without a connection. The page itself always comes from the network when it can, so a new version shows up at once. It never touches `/api`.

iPhones and iPads don't let a website sync in the background, so changes go out while Voilà is open. They also clear a site's storage after a week without a visit, unless it is on the Home Screen.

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

The design board is the reference for how screens look. There is no Sass or Less. Native CSS has nesting, variables and `color-mix()`, and Lightning CSS, which Vite runs, makes it work in the browsers we support.

**Every element is styled in one of two ways, never half in each:**

| It is                                                                                               | Style it with                                  |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Arranged or plain text: `flex`, `gap`, `mt-auto`, `text-muted`                                      | Tailwind, in the JSX                           |
| Something with a look of its own: a surface, a border, a variant, or a hover, focus or chosen state | A class in `<Component>.module.css`, beside it |

Two things may be added to a module's class: the `className` a parent passes in to place it, and an area's color from `AreaInfo.color`.

```css
/* shared/ui/Button.module.css */
@layer components {
  .primary {
    background: var(--color-lichen);

    @media (hover: hover) {
      &:hover {
        background: var(--color-lichen-deep);
      }
    }
  }
}
```

- **Tokens are shared.** Colors, fonts and shapes are in `styles/tokens.css`. Each is a utility (`bg-pine`) and a variable (`var(--color-pine)`). Tailwind's own colors are turned off, and a color is never written out in a component.
- **A module is always in `@layer components`.** Utilities come after it, so a `className` from a parent wins. A test fails without it.
- **A module's classes are its component's own.** The same test fails for a class that is used and doesn't exist, or exists and isn't used. If two components need the same look, that is a component in `shared/ui`.
- **No `@apply`.** In a module, write CSS.
- **Utility names are written out whole,** because Tailwind only finds the ones it can read.
- **`styles/` is for the whole app.** Nothing about one component goes there.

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

When you add a feature, add its keys to `package.json` `imports`. The `ui/*` key needs its own line because it ends in `.tsx`. So does `ui/*.module.css`.

## Enforcement

`bun run lint` runs Biome, which fails on:

- any relative import;
- `shared/` importing `#features/**`, and anything except `main.tsx` and `app/` importing `#app/**`;
- `domain/` importing React, TanStack, `#shared/api`, `#shared/toast`, `#shared/ui` or any feature's `data/`, `application/` or `ui/`;
- `data/` importing any feature's `application/` or `ui/`;
- `application/` importing any feature's `ui/`;
- the client importing `@voila/server`;
- an `if`, `while` or `? :` whose condition calls something or combines several checks. Give it a name first.

Domain tests run under `bun test` with no browser. End-to-end tests (`e2e/*.e2e.ts`) use Playwright in GitHub Actions. They run the built client and the real server with a simulated passkey, and cover what must never break: setup works once, a stranger sees only the lock, a goal can be added and finished, and locking hides everything.

## Storybook

Storybook is the quickest way to see whether a design works. Every component with something to show has a `<Component>.stories.tsx` beside it, written with CSF factories (`preview.meta`, `meta.story`). `app/App.stories.tsx` shows each screen inside the whole app, on a phone and on a desktop.

**The server is mocked with MSW**, through `msw-storybook-addon`. Stories run the real `request()`, collection and commands, so they also cover errors, 401s and rollbacks. `testing/api.mock.ts` answers every route, running commands through the real `GoalRules`, and a story changes an answer in `beforeEach`:

```ts
export const Refused = meta.story({
  beforeEach: ({ msw }) => msw.use(MockApi.refuseCommand("goal.count", "That goal isn't counted.")),
});
```

**The data comes from Faker**, through the factories in `testing/factories.ts`. Pass what the story or test is about (`makeGoal({ area: "health" })`) and let the rest be made up. The seed and the date are fixed, so the same story looks the same every time. Look for text through the fixture (`FINISHED.title`), never by typing it out.

`bun run screenshots <folder>` builds Storybook and saves every story. It fails if a story throws, if its play function fails, or if a page is wider than the screen. `--filter <text>` captures some of them.

## Where does it go?

| You are adding                                    | Put it in                                                                                                   |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A rule the server has to agree with               | `<Name>Rules` in `packages/domain`, with a test                                                             |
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
| A look: a surface, a variant or a state           | `<Component>.module.css`, beside the component                                                              |
| A color, font or shape                            | `styles/tokens.css`                                                                                         |
| A date or formatting helper                       | `shared/lib/`                                                                                               |
| A wire type                                       | `packages/types`, together with the server change                                                           |

## Decisions

| Decision                                            | Instead of                          | Because                                                                           | What it costs                                                      |
| --------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Every goal is loaded, and screens work out the rest | A request for each screen           | One person's goals are few. Every screen works offline and they always agree      | The first visit loads everything                                   |
| The client runs the server's rules                  | Waiting for the server              | It works offline, and a tap shows at once                                         | A device with an old version may show what the server then refuses |
| Commands are plain functions                        | Hooks for actions                   | A button, a form and a shortcut can all call one                                  | They reach the collection as a module, not through React           |
| View models return data                             | Working it out while rendering      | A year with sixty goals is a test about numbers                                   | One more file for a screen                                         |
| The copy on the device is encrypted by the passkey  | Plain IndexedDB, or keeping nothing | What is kept is as private as what is on the server                               | Not every passkey can do it, and then nothing is kept              |
| MSW in Storybook, with the real rules behind it     | Mocking hooks or commands           | Stories run the same code as the app, errors and refusals included                | The stand-in server has to keep up with the real one               |
| No dependency injection                             | The server's container              | There is one of everything in a browser. MSW and `Clock` cover what tests replace | Tests share modules, so they have to reset them                    |

## What we leave out

- **A global store.** The address, the collection and the form cover it. See [State](#state).
- **Merging text.** If two devices change the same field while both are offline, the last to arrive wins.
- **Ports for the browser.** `Notification` and WebAuthn are each used in one file, which is enough to keep them out of the rest.

## Patterns we avoid

- **A number or a comparison that is really a rule,** typed into a component. Give it a name in a `domain/`.
- **Redeclaring a wire type.** Narrow it with `Pick`.
- **Copying server data into React state.** The collection already has it.
- **Hooks for actions.** Write a command. Use a hook only for a subscription or React state.
- **Importing past a feature's barrel.** Export what you need, or ask whether it belongs in `shared/`.
- **Showing success early** for anything that would hurt to lose.
