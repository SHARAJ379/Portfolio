# Portfolio

Personal portfolio of Sharaj R Shetty. Plain HTML, CSS and vanilla JavaScript, with no build step.

**Live: https://sharajshetty.vercel.app/**

[![The top of the site: the name in particles, beside a working terminal](docs/screenshot.jpg)](https://sharajshetty.vercel.app/)

Each of the four projects has a small demo that runs in the page. [CHANGELOG.md](CHANGELOG.md) lists every feature with its pull request.

## Run it locally

From the repo root:

```bash
python -m http.server 8000
```

Then open http://localhost:8000. Use a server rather than opening the file directly, because browsers block ES modules on `file://`.

## Colours

The palette is Paper and Ink. The light theme is warm paper with red and blue, the dark one is charcoal with red and sand. Every new visitor gets the light theme, whatever their device is set to. The site remembers dark once someone picks it. Both themes are set at the top of `css/styles.css`, where a comment says what each colour is for. The page's background colour is also written in two files CSS cannot reach: the `theme-color` line and the early script in `index.html`, and `BAR_COLOR` in `js/theme.js`, which tint the browser's address bar.

## The particle name

The name and each section's symbol are ordinary text and SVG, marked `data-form` in `index.html`. `js/particles/` traces them, and a WebGL2 canvas of flakes stands in for them while it runs. Without WebGL, with reduced motion, in a background tab or after "Pause motion", visitors see the originals.

| File in `js/particles/` | What it does |
|---|---|
| `index.js` | starts, stops and follows the scroll position |
| `forms.js` | turns text or SVG into flakes |
| `shaders.js`, `engine.js` | the physics and the drawing, on the graphics card |
| `input.js` | cursor, touch and taps |
| `words.js` | finds the words with open ground behind them; the drawing leaves flakes out there |
| `quality.js` | steps down when frames run slow |

To change a symbol, edit its SVG. Paths with `class="hot"` use the accent colour.

Flakes take on colour with their speed: from the text colour through the accent to `--flake-fast`, which is set beside the forms in `css/styles.css`.

## The graph behind the page

The faint lines behind the page are the history of this site. Every dot is a merged pull request, and pull requests that were open at the same time run side by side. The page reads them from `data/pulls.json` and never calls GitHub. `js/background/` lays the lines through the empty parts of the page, so a changed layout needs no change there.

After merging pull requests, refresh the file from the repo root in Git Bash, with the [GitHub CLI](https://cli.github.com) signed in, and commit it:

```bash
gh pr list --state merged --limit 500 --json number,title,url,createdAt,mergedAt > data/pulls.json
```

Do not edit the file by hand: it should hold exactly what GitHub returned. (Windows PowerShell can save it in an encoding that browsers cannot read, so use Git Bash there.)

## The demos in the project windows

A project window with `data-demo="name"` in `index.html` gets a "Try it" button. Pressing it loads `js/demos/name.js` and `css/demo-name.css` and shows the demo in place of the picture. `js/demos.js` lets one demo run at a time and tells it to stop when its window leaves the screen.

A demo exports `open(box)`. It fills `box` and returns `stop()`, which ends whatever is moving, and `close()`, which cleans up.

The BorderMesh demo needs https or `localhost`, because browsers offer `crypto.subtle` only there. Elsewhere it shows a message.

## Where it is hosted

The main address is https://sharajshetty.vercel.app/, on Vercel's free Hobby plan. The project `sharajshetty` is linked to this repo, so every merge to `main` deploys by itself.

To set it up again, import the repo in Vercel with these settings:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | Other |
| Build, install and output settings | leave blank |
| Root directory | the repo root |
| Environment variables | none |

`.vercelignore` lists the files visitors don't need, such as the changelog.

### The copy on GitHub Pages

The site also runs at https://sharaj379.github.io/Portfolio/. Its canonical link points search engines to the main address. In the repo on GitHub, **Settings** > **Pages** is set to **Deploy from a branch**, with `main` and `/ (root)`.

Every path in the site is relative, so it works both at a domain root and under `/Portfolio/`.

## Change the site address

Search engines and link previews need the main address written out in full, so it appears in four files:

- `index.html`, in the block marked `SITE ADDRESS` (canonical link, `og:url`, `og:image`, JSON-LD `url`)
- `sitemap.xml`
- `robots.txt`
- `js/demos/border-mesh.js`, in the link shown on a page opened over plain http

To move the site, replace the address in those files and in this README, keeping the `/` at the end.

## After deploying

- Open the site on a phone and try the terminal, the "Go to" menu and the theme button.
- Paste the address into a LinkedIn or WhatsApp message to check the preview image.
- Search engines read `robots.txt` only at the root of a domain, so the one on GitHub Pages is ignored.

## Fonts

Big Shoulders Display and IBM Plex Mono are served from `fonts/`, under the SIL Open Font License included there.
