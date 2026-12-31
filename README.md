# Leonard Wossnig — personal website

A dependency-free static personal website. It can be served from any ordinary static host.

## Run locally

```bash
npm run build
npm run validate
npm run serve
```

Open `http://localhost:8080`.

## Edit content

The content is separated from presentation:

```text
content/profile.json
content/roles.json
content/publications.json
content/interests.json
content/writing.json
```

To host an essay on this site, save its HTML body in `content/posts/` and add an entry to `content/writing.json` with `"url": "/writing/<slug>/"`, `"post": "<file>.html"` and, optionally, an `"image"` for link previews. If the essay first appeared elsewhere, add `"original": {"name": "Medium", "url": "…"}`; the page then shows "Originally published" with the link. Pictures go in `assets/img/writing/<slug>/`: the class `tone-grey` shows them in grey, `tone-line` also inverts charts and tables on a white background in the dark theme.

After an edit, rebuild, validate and stage the site:

```bash
npm run build
npm run validate
npm run stage
```

The upload-ready static files will be in `_site/`. Do not hand-edit generated HTML unless the same change is also made in the relevant content file or `scripts/build.py`.

## Background film

`assets/film/` holds the background: fractal figures made of metal pearls, with short scenes between them. It needs WebGL2 and draws in a worker, away from the page.

- `src/background.js` connects the film to the page: the pause button, the theme, the window size and the first figure of each page.
- `assets/js/fractal.js` is the simple version with up to 30,000 pearls. It draws the first moments of every visit. It also takes over for visitors who prefer reduced motion or save data, and on computers without a suitable graphics chip.
- A short test on arrival chooses the number of pearls: up to 800,000 for a figure on a fast computer and 160,000 on a phone. If the drawing falls behind, the film shows fewer pearls.

In the browser console, `__film.seek(seconds)` shows a moment of the film, and `__film.stats()` shows its state.

## Use a custom domain

Update `SITE_URL` near the top of `scripts/build.py` before rebuilding. This ensures canonical URLs, the sitemap, RSS, metadata and social-preview links use the correct public domain.

## Optional GitHub Pages workflow

The included `.github/workflows/pages.yml` builds and deploys `_site/` on pushes to the `main` branch. Configure GitHub Pages to use **GitHub Actions** as its source. If you use another hosting provider, deploy the contents of `_site/` instead.

## Writing refresh

To discover newly published public Medium posts:

```bash
npm run refresh-writing
npm run build
npm run validate
```

The optional weekly GitHub workflow can perform this refresh automatically.

## Privacy and performance

The site contains no analytics, cookies, backend or framework runtime. The animation pauses for hidden tabs, respects reduced-motion preferences and caps its frame rate.
