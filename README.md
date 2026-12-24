<div align="center">

# Sharaj R Shetty | Portfolio

A name made of particles, a working terminal, and four projects you can try on the page.<br>
Plain HTML, CSS and JavaScript, with no build step.

[![Live site](https://img.shields.io/badge/live-sharajshetty.vercel.app-ff5a3c?style=flat-square&labelColor=17181a)](https://sharajshetty.vercel.app/)
[![Release](https://img.shields.io/github/v/release/SHARAJ379/Portfolio?style=flat-square&labelColor=17181a&color=1d49c9)](https://github.com/SHARAJ379/Portfolio/releases)
![Build step: none](https://img.shields.io/badge/build_step-none-d8cdb4?style=flat-square&labelColor=17181a)

<a href="https://sharajshetty.vercel.app/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.jpg">
    <img src="docs/screenshot.jpg" alt="The top of the site: the name in particles, beside a working terminal">
  </picture>
</a>

</div>

## Try the projects

Each project window on the site has a "Try it" button that runs a small demo.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/demo-chameleon.jpg" alt="Chameleon demo: a 1.2 MB PNG turned into a 165 KB JPG"><br>
      <b><a href="https://github.com/SHARAJ379/Chameleon">Chameleon</a></b><br>
      Turn an image into JPG or WebP in the browser. Nothing is uploaded.
    </td>
    <td width="50%" valign="top">
      <img src="docs/demo-launch-doctor.png" alt="Launch Doctor demo: a made-up bad page gets an F"><br>
      <b><a href="https://github.com/SHARAJ379/Launch-Doctor">Launch Doctor</a></b><br>
      Run eight real checks on the page and get a grade. The F is a made-up bad example.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/demo-twin.png" alt="Twin demo: copy A answers 200 and copy B answers 401"><br>
      <b><a href="https://github.com/SHARAJ379/Twin">Twin</a></b><br>
      See two copies of one app disagree about who is logged in.
    </td>
    <td width="50%" valign="top">
      <img src="docs/demo-bordermesh.png" alt="BorderMesh demo: tampering found at record 2"><br>
      <b>BorderMesh</b> (private repo)<br>
      Change one record and watch every later SHA-256 link break.
    </td>
  </tr>
</table>

## What else is in it

- **Particles that react.** Push the flakes around with your cursor or finger. As you scroll, they form a new symbol for each section.
- **A working terminal.** Type `help` to see its commands, or press <kbd>Ctrl</kbd> <kbd>K</kbd> for the "Go to" menu.
- **Its own history as the background.** The faint lines are a Git graph of this repo's merged pull requests.
- **Two themes.** The site opens on warm paper. Press "Dark theme" and charcoal spreads as a circle from the button. The site remembers your choice.
- **Calm when you want it.** "Pause motion" stops the animation, and the site respects your reduced motion setting.

## Run it locally

```bash
git clone https://github.com/SHARAJ379/Portfolio.git
cd Portfolio
python -m http.server 8000
```

Then open http://localhost:8000. Use a server rather than opening the file directly, because browsers block ES modules on `file://`.

## Find your way around

| Path | What is there |
|---|---|
| `index.html` | the page and its text |
| `css/` | the styles, with one extra file per demo |
| `js/` | one small module per feature, started from `main.js` |
| `js/particles/` | the WebGL2 particles |
| `js/background/` | the Git graph behind the page |
| `js/demos/` | the four project demos |
| `data/pulls.json` | the pull requests the graph draws |

[**Maintaining the site**](docs/MAINTAINING.md) covers colours, particles, adding a demo and hosting. The [**changelog**](CHANGELOG.md) lists every feature with its pull request.

## Contact

[Website](https://sharajshetty.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/sharajrshetty) · [GitHub](https://github.com/SHARAJ379)

<sub>Fonts: Big Shoulders Display and IBM Plex Mono, under the SIL Open Font License in <a href="fonts/">fonts/</a>.</sub>
