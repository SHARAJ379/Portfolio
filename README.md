# Portfolio

Personal portfolio of Sharaj R Shetty. Plain HTML, CSS and vanilla JavaScript, with no build step.

**Live: https://sharaj379.github.io/Portfolio/**

[![The top of the site: the name in particles, beside a working terminal](docs/screenshot.jpg)](https://sharaj379.github.io/Portfolio/)

Each of the four projects has a small demo that runs in the page. [CHANGELOG.md](CHANGELOG.md) lists every feature with its pull request.

## Run it locally

From the repo root:

```bash
python -m http.server 8000
```

Then open http://localhost:8000. Use a server rather than opening the file directly, because browsers block ES modules on `file://`.

## Colours

The palette is Paper and Ink. The light theme is warm paper with red and blue, the dark one is charcoal with red and sand. Both themes are set at the top of `css/styles.css`, where a comment says what each colour is for. The page's background colour is also written in two places CSS cannot reach: the `theme-color` line in `index.html` and `BAR_COLOR` in `js/theme.js`, which tint the browser's address bar.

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

## Deploy to Cloudflare Pages (main option)

1. In the Cloudflare dashboard, open **Workers & Pages** and select **Create application**.
2. At the bottom of the page, select **Get started** (or **Continue to Pages**), then **Import an existing Git repository**.
3. Choose **GitHub**, sign in if asked, pick the `Portfolio` repo and select **Begin setup**.
4. Fill in the build settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | leave blank |
   | Build output directory | `/` (the repo root) |
   | Environment variables | none |

5. Select **Save and Deploy**. Every push to `main` then deploys again by itself.
6. Follow "Change the site address" below, because the site ships with the GitHub Pages address.

Cloudflare now suggests Workers for new static sites, but Pages is still supported.

## Deploy to GitHub Pages (fallback)

1. In the repo on GitHub, open **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the branch `main` and the folder `/ (root)`, then select **Save**.
4. After a minute or two the site is at https://sharaj379.github.io/Portfolio/.

Every path in the site is relative, so it works both at a domain root and under `/Portfolio/`.

## Change the site address

The public address is `https://sharaj379.github.io/Portfolio/`. Search engines and link previews need it written out in full, so it appears in three files:

- `index.html`, in the block marked `SITE ADDRESS` (canonical link, `og:url`, `og:image`, JSON-LD `url`)
- `sitemap.xml`
- `robots.txt`

To move the site, replace that address in those three files with the new one, keeping the `/` at the end. If you publish on both hosts, use the address you want people to find.

## After deploying

- Open the site on a phone and try the terminal, the "Go to" menu and the theme button.
- Paste the address into a LinkedIn or WhatsApp message to check the preview image.
- Search engines only read `robots.txt` at the root of a domain, so under `/Portfolio/` it is ignored. On GitHub Pages, submit `sitemap.xml` in Google Search Console instead.

## Fonts

Big Shoulders Display and IBM Plex Mono are served from `fonts/`, under the SIL Open Font License included there.
