<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/clapboard-logo.svg">
    <img src="assets/brand/clapboard-logo-on-light.svg" alt="Clapboard" width="320">
  </picture>
</p>

<p align="center"><b>Your script and storyboard, finally in the same place.</b><br>Write your screenplay and plan every shot beside it. Free, private, and it runs in your browser.</p>

<p align="center">
  <a href="https://amancollective.github.io/clapboard/"><b>Open Clapboard</b></a> ·
  <a href="#use-it">Use it</a> ·
  <a href="#writing-in-fountain">Writing in Fountain</a> ·
  <a href="#host-your-own-copy">Host your own copy</a>
</p>

## What it does

Most short films and small shoots juggle a script in one app, a storyboard in another and a shot list in a spreadsheet, and they drift apart the moment the script changes. Clapboard keeps all three together.

- **Write** in plain text and see properly formatted screenplay pages as you type: Courier 12, standard margins, about a minute a page.
- **Board** every scene: add shots with size, angle, movement and lens, and give each one a frame. Upload a picture, paste one, drop one in, or draw it on the sketch pad.
- **Shots follow the script.** Rename a scene and its shots go with it. Delete a scene and Clapboard keeps its shots aside and asks what to do with them, so nothing disappears.
- **Print or save as PDF** the script, the storyboard and the shot list, on US Letter or A4, with or without scene numbers.
- **Hand it over:** download the script as Fountain or Final Draft (.fdx), and the shot list as a spreadsheet (CSV).
- **Private.** Everything stays in your browser. Save a project file to back up or move to another computer.

Clapboard opens with a short sample script, *The Last Bus*, so you can see how it fits together. Press **New** when you're ready to start your own.

## Use it

1. Open **[amancollective.github.io/clapboard](https://amancollective.github.io/clapboard/)**.
2. Press **New**, and start writing in the **Write** tab. The page on the right shows your script as it will print. Click a line there to jump to it.
3. Open **Board** to add shots under each scene and give them frames.
4. Open **Export** to print, save a PDF or download files.

Clapboard saves as you go. To keep a copy somewhere else, use **Export > Save project file**, and **Open a file** to bring it back. Open a `.fountain` file the same way to carry on a script from another app.

## Writing in Fountain

Clapboard uses [Fountain](https://fountain.io), the plain-text screenplay format that Highland, Slugline, WriterSolo and many other apps also read. You type normally and the formatting follows a few simple habits:

| You type | You get |
| --- | --- |
| A line starting `INT.` or `EXT.` after a blank line | A scene heading |
| A NAME IN CAPITALS on its own line, with their lines straight after | Dialogue |
| `(quietly)` on its own line inside dialogue | A parenthetical |
| `CUT TO:` in capitals on its own line | A transition |
| `MARA (V.O.)` or `MARA (O.S.)` | A voice-over or off-screen line |
| `JO ^` | Jo speaks at the same time as the character before |
| `*italic*`, `**bold**`, `_underline_` | Emphasis |
| `[[a note to yourself]]` | A note that doesn't print |
| `===` | A page break |
| `INT. CAR - NIGHT #12A#` | A fixed scene number |

The toolbar above the editor puts in a scene, a character, a parenthetical or a transition for you, if you'd rather not remember. Anything else you type is action.

A title page goes at the very top:

```
Title: The Last Bus
Credit: Written by
Author: Your Name
Draft date: First draft
```

## Printing and PDFs

On the **Export** tab, choose **The script**, **The storyboard** or **The shot list**. Your browser's print window opens. Pick a printer, or choose **Save as PDF** as the destination. Set the paper size in Clapboard first so the pages match.

Final Draft files keep scene headings, action, characters, parentheticals, dialogue and transitions. Check the result in Final Draft before you send it to a production, since every app reads layout a little differently.

## Host your own copy

The `app` folder is the whole app: plain files with no server code. Each copy keeps its own projects in the browser that opens it.

### Netlify, in one click

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/amancollective/clapboard)

Netlify copies this project into your GitHub account and publishes it at a web address of your own.

### GitHub Pages

1. Sign in to GitHub and press **Fork** at the top of this page.
2. In your copy, go to **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Publish to GitHub Pages** and press **Run workflow**. Your copy appears at `https://your-name.github.io/clapboard/`.

### Any web server

Copy everything inside the `app` folder to your web server.

### On your own computer

You need [Node.js](https://nodejs.org) 22 or newer. Nothing else gets installed.

```bash
git clone https://github.com/amancollective/clapboard.git
cd clapboard
npm run dev
```

Then open http://localhost:4321.

## Privacy

Clapboard is a web page that does its work inside your browser. Your scripts and frames are kept in the browser's own storage on your computer. There is no server, no account and no tracking. The page loads nothing from other companies and its security policy stops it from contacting any other site.

That also means clearing your browser's data clears your projects. Save a project file now and then.

## Questions

**Is it free?** Yes. Clapboard is open source and runs in your browser, so there's nothing to pay for.

**Can I write with someone else?** Not at the same time. Send them your project file, or the `.fountain` script, and they can open it in their own Clapboard.

**Can I bring in a Final Draft script?** Not directly yet. Export it from Final Draft as Fountain, or as plain text, and open that.

**Does it work on a tablet?** Yes. Drawing frames on the sketch pad works well with a pen or a finger.

## Want help?

Clapboard is made by **Aman Dudeja**. If you'd like it set up for your production, or a version built for your film school or studio, get in touch at **[amandudeja.com](https://amandudeja.com)**.

## Contributing

Bug reports, Fountain edge cases and fixes are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Brand files and rules for the logo are in [docs/brand.md](docs/brand.md).

## Licence

Clapboard is released under the [GNU Affero General Public Licence, version 3](LICENSE). You can use it, change it and host it for free. If you change it and offer it to other people as a service, you share your changes under the same licence, so hosted versions stay as open and private as this one.

The fonts in `app/fonts`, including Courier Prime for the script pages, keep their own [SIL Open Font Licence](app/fonts/README.md). The Clapboard name and logo are covered by the rules in [docs/brand.md](docs/brand.md#using-the-name-and-logo).
