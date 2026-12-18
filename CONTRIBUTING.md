# Contributing to Clapboard

Thanks for helping. Clapboard keeps a script and its shots together, in the open Fountain format. Changes that keep scripts portable and private are the easiest to accept.

## Before you start

- **Bugs:** open an issue with the "Something's broken" form. Say what you did, what you expected and what you saw.
- **Ideas:** open an issue with the "Idea" form before writing code, so we can agree on the shape first.
- **Small fixes** (typos, docs, a clear bug) can go straight to a pull request.

## Working on the code

You need [Node.js](https://nodejs.org) 22 or newer. There's nothing to install.

```bash
npm run dev     # open http://localhost:4321
npm test        # run the tests
```

How it fits together:

| Path | What it does |
| --- | --- |
| `app/lib/fountain.js` | Reads Fountain screenplay text into scenes, action, dialogue and more. |
| `app/lib/render.js` | Lays a parsed script out as industry-format pages, on screen and for printing. |
| `app/lib/shots.js` | Shot lists linked to scenes, matched by scene heading even after you reorder. |
| `app/lib/project.js` | A project: its script, shots and the sample. Packs and checks project files. |
| `app/lib/db.js` | Saves projects and frame pictures in this browser (IndexedDB). |
| `app/lib/export.js` | Final Draft (.fdx) export and safe file names. |
| `app/app.js` | The screens: write, board, export, and the sketch pad. |
| `app/script.css`, `app/print-*.css` | Screenplay page layout, on screen and for printing on Letter or A4. |
| `app/index.html` | The app page. Open it straight from GitHub Pages or any static host. |
| `app/app.css` | All styling, with the brand colours as CSS variables at the top. |
| `app/fonts/` | The brand fonts, served from the app itself. |
| `scripts/serve.mjs` | A tiny local server for `npm run dev`. No dependencies. |
| `test/` | Tests using Node's built-in test runner. |

## Guidelines

- **No build step and no runtime dependencies.** The `app/` folder is the whole app and must work when copied to any static host.
- **Private by design.** Nothing a person opens or types may leave their browser. No analytics, no fonts or scripts from other sites.
- **Logic lives in `app/lib/`** as plain functions with no DOM access, so it can be tested in Node.
- **Accessible by default.** Everything works with a keyboard, controls have labels, and text keeps at least 4.5:1 contrast.
- **Fountain first.** Scripts are stored as plain Fountain text so they open in any other screenwriting app. Don't add formatting that only Clapboard understands to the script itself.
- **Plain language.** Messages and docs are read by people who aren't developers. Say what to do, not what went wrong inside.
- Add or update tests with your change, and run `npm test` before opening a pull request.

## Pull requests

Keep each one to a single change, describe what someone would see before and after, and add a screenshot for anything visual.

By contributing, you agree that your contribution is licensed under the [GNU Affero General Public Licence, version 3](LICENSE).

## Be kind

Assume good intent, keep feedback about the work, and help newcomers. Harassment of any kind isn't welcome here.
