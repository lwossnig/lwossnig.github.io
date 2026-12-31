#!/usr/bin/env python3
from __future__ import annotations

import re
import html
import json
from datetime import date, datetime
from pathlib import Path
from textwrap import dedent

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
SITE_URL = "https://lwossnig.github.io"
# Change this when styles or scripts change, so that no browser mixes old and new files.
ASSET_VERSION = "film-1"

profile = json.loads((CONTENT / "profile.json").read_text(encoding="utf-8"))
roles = json.loads((CONTENT / "roles.json").read_text(encoding="utf-8"))
writing = json.loads((CONTENT / "writing.json").read_text(encoding="utf-8"))
publications = json.loads((CONTENT / "publications.json").read_text(encoding="utf-8"))
interests = json.loads((CONTENT / "interests.json").read_text(encoding="utf-8"))

roles_by_id = {item["id"]: item for item in roles}
writing_by_id = {item["id"]: item for item in writing}
publications_by_id = {item["id"]: item for item in publications}
interests_by_id = {item["id"]: item for item in interests}


def e(value: object) -> str:
    return html.escape(str(value), quote=True)


def display_date(value: str) -> str:
    return datetime.strptime(value, "%Y-%m-%d").strftime("%d %b %Y")


def external_link(label: str, url: str, cls: str = "") -> str:
    return f'<a{f" class={e(cls)!r}" if cls else ""} href="{e(url)}" target="_blank" rel="noreferrer">{e(label)} ↗</a>'


def is_post(item: dict) -> bool:
    """Essays with a "post" file are hosted on this site; all others link out."""
    return bool(item.get("post"))


def essay_attrs(item: dict) -> str:
    return "" if is_post(item) else ' target="_blank" rel="noreferrer"'


def essay_arrow(item: dict) -> str:
    return "→" if is_post(item) else "↗"


def absolute_url(url: str) -> str:
    return SITE_URL + url if url.startswith("/") else url


def living_background() -> str:
    return dedent("""
      <div class="living-field" data-living-field data-film data-particle-count="30000" data-adaptive-density>
        <canvas aria-hidden="true"></canvas>
        <div class="living-field-vignette" aria-hidden="true"></div>
      </div>
      <fieldset class="green-tone-picker" data-green-tone-picker>
        <legend class="visually-hidden">Choose a green tone for the dark theme</legend>
        <span class="green-tone-heading"><span>Green tone</span><strong data-green-tone-label aria-live="polite">Editorial lime</strong></span>
        <div class="green-tone-options">
          <button type="button" data-green-tone-option="editorial" style="--tone-swatch:#e5f8d2" aria-label="Use Editorial lime, #E5F8D2" aria-pressed="true" title="Editorial lime · #E5F8D2"><span aria-hidden="true"></span></button>
          <button type="button" data-green-tone-option="mint" style="--tone-swatch:#3ecf8e" aria-label="Use Product mint, #3ECF8E" aria-pressed="false" title="Product mint · #3ECF8E"><span aria-hidden="true"></span></button>
          <button type="button" data-green-tone-option="signal" style="--tone-swatch:#1ed760" aria-label="Use Signal green, #1ED760" aria-pressed="false" title="Signal green · #1ED760"><span aria-hidden="true"></span></button>
          <button type="button" data-green-tone-option="interface" style="--tone-swatch:#3fb950" aria-label="Use Interface green, #3FB950" aria-pressed="false" title="Interface green · #3FB950"><span aria-hidden="true"></span></button>
          <button type="button" data-green-tone-option="sage" style="--tone-swatch:#86b98e" aria-label="Use Mineral sage, #86B98E" aria-pressed="false" title="Mineral sage · #86B98E"><span aria-hidden="true"></span></button>
        </div>
      </fieldset>
      <button class="living-field-status" type="button" data-field-toggle aria-pressed="false" aria-label="Pause the adaptive metal-pearl fractal field">
        <span class="live-mark"><span data-field-count>Up to 30,000 metal pearls</span></span>
        <span data-field-state>Sierpiński triangle · seed</span>
        <span class="field-help">Hover a cluster to hold it</span>
        <span class="field-action" data-field-action>Pause</span>
      </button>
    """).strip()


def nav_links(active: str | None = None) -> str:
    items = [("about", "About", "/about/"), ("work", "Work", "/work/"), ("writing", "Writing", "/writing/"), ("research", "Research", "/research/"), ("interests", "Interests", "/interests/")]
    out = []
    for key, label, href in items:
        current = ' aria-current="page"' if active == key else ""
        out.append(f'<a href="{href}"{current}>{label}</a>')
    return "".join(out)


def header(active: str | None = None) -> str:
    return dedent(f"""
      <a class="skip-link" href="#main-content">Skip to content</a>
      <header class="site-header" data-site-header>
        <div class="header-inner">
          <a class="brand" href="/" aria-label="Leonard Wossnig home">
            <span class="brand-text"><strong>{e(profile['name'])}</strong></span>
          </a>
          <nav class="desktop-nav" aria-label="Primary navigation">{nav_links(active)}</nav>
          <button class="theme-toggle" type="button" data-theme-toggle aria-label="Switch colour theme"><span data-theme-icon aria-hidden="true">◐</span></button>
          <button class="quick-nav-button" type="button" data-command-open aria-label="Open quick navigation">Navigate <kbd>⌘K</kbd></button>
          <a class="header-link" href="{e(profile['links']['linkedin'])}" target="_blank" rel="noreferrer">Connect ↗</a>
          <button class="menu-toggle" type="button" data-menu-toggle aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu"><span class="menu-toggle-lines" aria-hidden="true"></span></button>
        </div>
      </header>
      <div class="mobile-menu" id="mobile-menu" data-mobile-menu aria-hidden="true">
        <nav aria-label="Mobile navigation">{nav_links(active)}</nav>
        <div class="mobile-menu-footer">
          {external_link('LinkedIn', profile['links']['linkedin'])}
          {external_link('Google Scholar', profile['links']['scholar'])}
          {external_link('GitHub', profile['links']['github'])}
        </div>
      </div>
    """).strip()


def footer() -> str:
    return dedent(f"""
      <footer class="site-footer">
        <div class="shell footer-inner">
          <div class="footer-brand">
            <a class="brand" href="/"><span class="brand-text"><strong>{e(profile['name'])}</strong></span></a>
            <p>Building intelligent systems and the organisations around them, from frontier research to dependable products and companies.</p>
          </div>
          <div class="footer-column">
            <h2>Explore</h2>
            <nav aria-label="Footer navigation">{nav_links()}</nav>
          </div>
          <div class="footer-column">
            <h2>Elsewhere</h2>
            <nav aria-label="External profiles">
              {external_link('LinkedIn', profile['links']['linkedin'])}
              {external_link('Google Scholar', profile['links']['scholar'])}
              {external_link('Personal Medium', profile['links']['medium'])}
              {external_link('Forgent AI Medium', profile['links']['forgent_medium'])}
              {external_link('GitHub', profile['links']['github'])}
            </nav>
          </div>
        </div>
        <div class="shell footer-bottom"><span>© {date.today().year} Leonard Wossnig</span><span>Static · accessible · deliberately lightweight</span></div>
      </footer>
    """).strip()


def command_dialog() -> str:
    interest_links = "".join(f'<a class="command-link" data-command-link href="/interests/{e(item["id"])}/"><span>{e(item["title"])}</span><span>{e(item["number"])}</span></a>' for item in sorted(interests, key=lambda item: item['number']))
    role_links = "".join(f'<a class="command-link" data-command-link href="/work/#{e(item["id"])}"><span>{e(item["company"])} · {e(item["title"])}</span><span>Work</span></a>' for item in roles[:5])
    return dedent(f"""
      <dialog class="command-dialog" data-command-dialog aria-label="Quick navigation">
        <div class="command-top">
          <label class="visually-hidden" for="command-search">Search the website</label>
          <input id="command-search" type="search" placeholder="Go to a page, interest or role…" autocomplete="off" data-command-search>
          <button class="command-close" type="button" data-command-close aria-label="Close quick navigation">Esc</button>
        </div>
        <div class="command-results">
          <div data-command-group><p class="command-group-label" data-command-group-label>Navigate</p>{''.join(f'<a class="command-link" data-command-link href="{href}"><span>{label}</span><span>Open →</span></a>' for _, label, href in [("about","About","/about/"),("work","Work","/work/"),("writing","Writing","/writing/"),("research","Research","/research/"),("interests","Interests","/interests/")])}</div>
          <div data-command-group><p class="command-group-label" data-command-group-label>Interests</p>{interest_links}</div>
          <div data-command-group><p class="command-group-label" data-command-group-label>Professional work</p>{role_links}</div>
        </div>
      </dialog>
    """).strip()


def person_schema() -> str:
    obj = {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": profile["name"],
        "alternateName": profile["short_name"],
        "url": SITE_URL,
        "jobTitle": "Co-founder and Chief Technology Officer",
        "affiliation": [
            {"@type": "Organization", "name": "Forgent AI", "url": profile["links"]["forgent"]},
            {"@type": "CollegeOrUniversity", "name": "University College London", "url": profile["links"]["ucl"]},
        ],
        "sameAs": list(profile["links"].values()),
        "knowsAbout": [item["title"] for item in interests],
    }
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def article_schema(item: dict, image: str) -> str:
    obj = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": item["title"],
        "description": item["summary"],
        "datePublished": item["date"],
        "url": absolute_url(item["url"]),
        "mainEntityOfPage": absolute_url(item["url"]),
        "image": SITE_URL + image,
        "inLanguage": "en-GB",
        "keywords": item["topics"],
        "author": {"@type": "Person", "name": profile["name"], "url": SITE_URL},
    }
    if item.get("original"):
        obj["sameAs"] = item["original"]["url"]
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def page(*, title: str, description: str, path: str, body: str, active: str | None = None, scripts: list[str] | None = None, og_type: str = "website", og_title: str | None = None, image: str = "/assets/img/og-card-mono.png", head: str = "") -> str:
    canonical = SITE_URL + path
    if path.endswith("/") is False and path != "/404.html":
        canonical += "/"
    script_names = ["site.js", "fractal.js"] + (scripts or [])
    script_tags = "".join(f'<script src="/assets/js/{e(name)}?v={ASSET_VERSION}" defer></script>' for name in dict.fromkeys(script_names))
    script_tags += '<script type="module" src="/assets/film/src/background.js"></script>'
    return dedent(f"""<!doctype html>
      <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="description" content="{e(description)}">
        <meta name="theme-color" content="#f8f7f5">
        <meta name="color-scheme" content="light dark">
        <title>{e(title)}</title>
        <link rel="canonical" href="{e(canonical)}">
        <link rel="icon" href="/assets/img/favicon.svg?v=recursive-1" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/assets/img/icon-192.png">
        <link rel="manifest" href="/site.webmanifest">
        <link rel="alternate" type="application/rss+xml" title="Leonard Wossnig: Writing" href="/rss.xml">
        <meta property="og:type" content="{e(og_type)}">
        <meta property="og:title" content="{e(og_title or title)}">
        <meta property="og:description" content="{e(description)}">
        <meta property="og:url" content="{e(canonical)}">
        <meta property="og:image" content="{SITE_URL}{e(image)}">
        <meta property="og:image:width" content="1200">
        <meta property="og:image:height" content="630">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{e(og_title or title)}">
        <meta name="twitter:description" content="{e(description)}">
        <meta name="twitter:image" content="{SITE_URL}{e(image)}">
        <script>(()=>{{const r=document.documentElement,q=new URLSearchParams(location.search),pv=['green','mono','blue'],tv=['light','dark'],gv=['editorial','mint','signal','interface','sage'],qp=q.get('palette'),qt=q.get('theme'),qg=q.get('tone'),p=pv.includes(qp)?qp:'mono',h=new Date().getHours();let t=tv.includes(qt)?qt:(h>=19||h<7?'dark':'light'),g=gv.includes(qg)?qg:'editorial';if(!tv.includes(qt))try{{const s=sessionStorage.getItem('leonard-theme-override');if(tv.includes(s))t=s}}catch(_){{}}if(!gv.includes(qg))try{{const s=localStorage.getItem('leonard-green-tone');if(gv.includes(s))g=s}}catch(_){{}}r.dataset.palette=p;r.dataset.theme=t;r.dataset.greenTone=g;r.style.colorScheme=t;window.__SITE_APPEARANCE__={{palette:p,theme:t,greenTone:g,carryPalette:pv.includes(qp),carryTheme:tv.includes(qt),carryTone:gv.includes(qg)}};const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=p==='mono'?(t==='dark'?'#0b0b0a':'#f8f7f5'):p==='blue'?(t==='dark'?'#0c1018':'#f8f8f6'):(t==='dark'?'#0d1016':'#fafaf9')}})()</script>
        <link rel="stylesheet" href="/assets/css/site.css?v={ASSET_VERSION}">
        <script type="application/ld+json">{person_schema()}</script>{head}
        {script_tags}
      </head>
      <body>
        {header(active)}
        {living_background()}
        <main id="main-content">{body}</main>
        {footer()}
        {command_dialog()}
      </body>
      </html>
    """)


def section_heading(title: str, note: str = "") -> str:
    return f'<div class="section-heading reveal"><div><h2>{e(title)}</h2></div>{f"<p>{e(note)}</p>" if note else ""}</div>'


def read_on(url: str) -> str:
    if url.startswith("/"):
        return "Read on this site"
    host = re.sub(r"^https?://(www\.)?", "", url).split("/")[0]
    if host.endswith("linkedin.com"):
        return "Read on LinkedIn"
    if host.endswith("medium.com"):
        return "Read on Medium"
    return f"Read on {host}"


def essay_card(item: dict, h: str = "h3") -> str:
    return dedent(f"""
      <a class="essay-card reveal" href="{e(item['url'])}"{essay_attrs(item)}>
        <span class="essay-meta">{e('Personal' if item['source']=='personal' else 'Forgent AI')} · {e(display_date(item['date']))}</span>
        <{h}>{e(item['title'])}</{h}>
        <p>{e(item['summary'])}</p>
        <span class="card-link"><span>{e(read_on(item['url']))}</span><span>{essay_arrow(item)}</span></span>
      </a>
    """).strip()


def home_body() -> str:
    route_data = [
        ("01", "Professional work", "Company, product and technical leadership across AI, drug discovery and procurement.", "/work/"),
        ("02", "Writing & ideas", "Essays on applied AI, learning systems, organisations, science and ownership.", "/writing/"),
        ("03", "Scientific work", "Research across machine learning, learning theory, quantum computing and society.", "/research/"),
        ("04", "Interests", "Questions on learning systems, applied AI, organisations, science and society.", "/interests/"),
    ]
    routes = "".join(dedent(f"""
      <a class="route-card reveal" href="{href}"><span class="route-number">{num}</span><h3>{e(title)}</h3><p>{e(text)}</p><span class="card-link"><span>Open section</span><span>↗</span></span></a>
    """) for num, title, text, href in route_data)
    timeline = "".join(dedent(f"""
      <a class="timeline-row reveal" href="/work/#{e(item['id'])}"><span class="period">{e(item['period'])}</span><div><strong>{e(item['company'])}</strong><small>{e(item['title'])}</small></div><em>{e(item['strapline'])}</em><span class="arrow">↗</span></a>
    """) for item in roles[:5])
    return dedent(f"""
      <section class="shell home-hero home-hero-ambient">
        <div class="hero-copy reveal">
          <h1>Applying AI <span class="accent-word">to important problems.</span></h1>
          <p class="hero-lede">{e(profile['intro'])}</p>
          <div class="hero-actions"><a class="button primary" href="/work/">Explore my work (CV) →</a><a class="button" href="/writing/">Read my writing →</a></div>
          <dl class="hero-facts"><div><dt>Current</dt><dd>Co-founder & CTO, Forgent AI</dd></div><div><dt>Research</dt><dd>Honorary Research Fellow, UCL</dd></div><div><dt>Throughline</dt><dd>Learning systems · Applied AI · Organisations</dd></div></dl>
        </div>
      </section>
      <section class="section"><div class="shell statement-grid"><div class="reveal"><h2>Designing systems and processes that continuously improve.</h2></div><div class="statement-copy reveal"><p>Learning and improvement operate at several scales: in AI systems that learn from evidence, and in organisations where technology, processes and culture turn experience into better decisions and capability.</p><p>At the organisational level, I am interested in applying a systems lens: creating feedback loops, building high-performing cultures that reward continuous improvement, and increasingly equipping teams with AI. Together, these turn learning into compounding advantage.</p></div></div></section>
      <section class="section"><div class="shell">{section_heading('Choose a path through the work.','The site is organised by the kind of question you are trying to answer, not as a conventional résumé.')}<div class="route-grid">{routes}</div></div></section>
      <section class="section"><div class="shell">{section_heading('Applied AI, from science to procurement.','Open the full timeline for the mandate, work and context behind each role.')}<div class="timeline-preview">{timeline}</div><p style="margin-top:28px"><a class="button" href="/work/">Open the full timeline →</a></p></div></section>
      <section class="section compact"><div class="shell"><div class="cta-panel reveal"><div><h2>For company-building, technical or research conversations.</h2><p>The most reliable route is LinkedIn. For scientific work, the full publication record is available on Google Scholar.</p></div><div class="cta-actions"><a class="button primary" href="{e(profile['links']['linkedin'])}" target="_blank" rel="noreferrer">Connect on LinkedIn ↗</a><a class="button" href="{e(profile['links']['scholar'])}" target="_blank" rel="noreferrer">Google Scholar ↗</a></div></div></div></section>
    """)


def about_body() -> str:
    links = "".join([external_link("LinkedIn", profile['links']['linkedin'], "button"), external_link("Google Scholar", profile['links']['scholar'], "button"), external_link("UCL profile", profile['links']['ucl'], "button"), external_link("GitHub", profile['links']['github'], "button")])
    bio = "".join(f'<p>{e(p)}</p>' for p in profile['bio'])
    short_bio = "Leonard Wossnig trained as a physicist and computer scientist at University College London, ETH Zurich and the University of Oxford. He is a serial entrepreneur and researcher whose career spans commercial and technical leadership. As a founder and CXO, he has been involved in fundraises totalling more than $800 million across multiple companies, shaped strategy across AI, biotechnology, drug discovery and procurement, and led commercial conversations resulting in six- and seven-figure B2B partnerships and contracts. He is Co-founder and CTO of Forgent AI, where his mandate spans company and commercial strategy, product and technical direction, agent architecture, evaluation and building an AI-native product and organisation for procurement. Previously, Leonard was CTO at LabGenius, VP of AI at Odyssey Therapeutics, and co-founder and CEO of Rahko. He holds a PhD in Computer Science from UCL, was a Google PhD Fellow and remains an Honorary Research Fellow. His research spans machine learning, statistical learning theory, randomized numerical linear algebra, quantum computing and quantum machine learning."
    return dedent(f"""
      <section class="shell page-hero no-visual"><div class="reveal"><h1>The person.</h1><p class="lede">Physicist, computer scientist, serial entrepreneur and researcher with a keen interest in learning systems.</p></div></section>
      <section class="section"><div class="shell bio-layout"><aside class="bio-aside reveal"><h2>Commercial operator, technical leader and researcher.</h2><dl class="bio-facts"><div><dt>Current</dt><dd>Co-founder & CTO, Forgent AI</dd></div><div><dt>Leadership</dt><dd>Founder · CEO · CTO · VP of AI</dd></div><div><dt>Commercial</dt><dd>Fundraising · B2B sales · Pharma partnerships</dd></div><div><dt>Research</dt><dd>ML · Learning theory · Quantum computing · Applied AI</dd></div></dl></aside><div class="bio-copy reveal" id="long-bio">{bio}<div class="profile-links">{links}</div></div></div></section>
      <section class="section compact"><div class="shell"><div class="cta-panel reveal"><div><h2>For introductions, events and profiles.</h2><p id="short-bio">{e(short_bio)}</p><p class="mono" aria-live="polite" data-copy-status></p></div><div class="cta-actions"><button class="button primary" type="button" data-copy-target="#short-bio" data-copy-status="[data-copy-status]">Copy short bio</button><a class="button" href="/work/">Professional timeline →</a></div></div></div></section>
    """)


def role_html(item: dict, open_first: bool = False) -> str:
    impact = "".join(f"<li>{e(x)}</li>" for x in item['impact'])
    tags = "".join(f'<span class="tag">{e(x)}</span>' for x in item['tags'])
    links = "".join(external_link(label, url) for label, url in item['links'])
    return dedent(f"""
      <details class="role-entry" id="{e(item['id'])}"{' open' if open_first else ''}>
        <summary><span class="role-period">{e(item['period'])}</span><span class="role-name"><strong>{e(item['company'])}</strong><span>{e(item['title'])}</span></span><span class="role-strapline">{e(item['strapline'])}</span><span class="role-icon" aria-hidden="true"></span></summary>
        <div class="role-panel"><div class="role-panel-grid"><div class="role-block"><h3>Company</h3><p>{e(item['company_text'])}</p></div><div class="role-block"><h3>Mandate</h3><p>{e(item['mandate'])}</p></div><div class="role-block"><h3>Work and impact</h3><ul>{impact}</ul></div><div class="role-block"><h3>Focus</h3><div class="tag-list">{tags}</div></div></div>{f'<div class="role-links">{links}</div>' if links else ''}</div>
      </details>
    """).strip()


def work_body() -> str:
    timeline = "".join(role_html(item, i == 0) for i, item in enumerate(roles))
    return dedent(f"""
      <section class="shell page-hero no-visual"><div class="reveal"><p class="breadcrumb"><a href="/">Home</a> / Work</p><h1>Applying AI where the problems matter.</h1><p class="lede">From early research in machine learning, learning theory and quantum computing to AI and robotics for drug discovery and agentic procurement. A career spanning commercial, product and technical leadership.</p></div></section>
      <section class="section flush-top"><div class="shell"><div class="timeline">{timeline}</div></div></section>
      <section class="section compact"><div class="shell"><div class="cta-panel reveal"><div><h2>The recurring work is building systems that learn and improve.</h2><p>Products, teams and companies improve when evidence moves quickly: from use to evaluation, from experiments to decisions, and from local lessons to reusable capability.</p></div><div class="cta-actions"><a class="button primary" href="/interests/recursive-improvement/">Recursive improvement →</a><a class="button" href="/about/">About Leonard →</a></div></div></div></section>
    """)


def paper_card(item: dict) -> str:
    return dedent(f"""
      <a class="paper-card reveal" href="{e(item['url'])}" target="_blank" rel="noreferrer"><span class="paper-top"><span>{e(item['theme'])}</span><span>{e(item['year'])}</span></span><h3>{e(item['title'])}</h3><p>{e(item['summary'])}</p><small>{e(item['venue'])} · {e(item['authors'])}</small></a>
    """).strip()


def research_body() -> str:
    featured = "".join(paper_card(item) for item in publications if item.get('featured'))
    themes = ["all"] + sorted({item['theme'] for item in publications})
    filters = "".join(f'<button class="filter-pill" type="button" data-research-filter="{e(theme)}" aria-pressed="{str(theme=="all").lower()}">{e("All" if theme=="all" else theme)}</button>' for theme in themes)
    items = "".join(dedent(f"""
      <a class="research-item" data-research-item data-theme="{e(item['theme'])}" href="{e(item['url'])}" target="_blank" rel="noreferrer"><span class="year">{e(item['year'])}</span><div class="research-title"><h3>{e(item['title'])}</h3><span>{e(item['theme'])} · {e(item['venue'])}</span></div><div><p>{e(item['summary'])}</p><small>{e(item['authors'])}</small></div><span class="arrow">↗</span></a>
    """) for item in sorted(publications, key=lambda x: (-x['year'], x['title'])))
    research_streams = "".join(
        f'<article class="principle-card research-stream reveal"><span>{n}</span><h3>{e(title)}</h3><p>{e(text)}</p></article>'
        for n, title, text in [
            ("01", "Quantum machine learning", "Quantum computation for machine learning on classical and quantum data, together with machine learning for understanding, training and optimising quantum systems."),
            ("02", "Statistical learning theory", "Sample complexity, generalisation and formal limits on quantum learning, including when statistical guarantees reduce claimed exponential advantages to at most polynomial speedups."),
            ("03", "Randomized linear algebra", "Randomized classical algorithms using subsampling and Nyström low-rank approximations for Hermitian matrix exponentials and Hamiltonian dynamics."),
            ("04", "Small-data machine learning", "Methods for small, expensive scientific datasets; largely unpublished research later commercialised at Rahko in molecular design and property prediction."),
            ("05", "Quantum computing", "Algorithms for dense linear systems, non-sparse Hamiltonian simulation and high-dimensional optimisation."),
            ("06", "AI for science & society", "Later work in biotechnology and drug discovery, alongside questions about economics, ownership and sovereignty."),
        ]
    )
    return dedent(f"""
      <section class="shell page-hero no-visual"><div class="reveal"><p class="breadcrumb"><a href="/">Home</a> / Research</p><h1>AI, science and society.</h1><p class="lede">My research began primarily in quantum machine learning, spanning both quantum methods for machine learning and machine learning for quantum systems. It also includes statistical learning theory, randomized numerical linear algebra and machine learning for small, expensive datasets.</p></div></section>
      <section class="section"><div class="shell research-intro"><div class="reveal"><h2>Learning under real constraints.</h2></div><div class="research-intro-copy reveal"><p>My doctoral research was centred on quantum machine learning, but deliberately worked in both directions: quantum algorithms for machine learning and machine-learning methods for understanding and optimising quantum systems. The deeper thread was to test the assumptions behind a claimed advantage: data access, sample complexity, generalisation and the strength of classical baselines.</p><p>A parallel strand used randomized numerical linear algebra, including subsampling and Nyström methods, to construct classical approximations to Hamiltonian dynamics under strong sampling and structural assumptions. Another, largely unpublished strand asked how machine learning can work with small, expensive scientific datasets; that research became part of the technical foundation commercialised at Rahko for molecular design and property prediction.</p><p>Those same concerns now extend to drug discovery and applied AI: what evidence is available, what can generalise and what changes a real decision.</p><p><a class="button primary" href="{e(profile['links']['scholar'])}" target="_blank" rel="noreferrer">Complete record on Google Scholar ↗</a></p></div></div></section>
      <section class="section"><div class="shell">{section_heading('Six connected research strands.','From the limits of learning and numerical methods to quantum systems, medicines and institutions, each asks what can be inferred from the evidence available.')}<div class="principle-grid research-stream-grid">{research_streams}</div></div></section>
      <section class="section"><div class="shell">{section_heading('A cross-section of the work.','Each summary describes the practical question rather than reproducing the abstract.')}<div class="featured-research">{featured}</div></div></section>
      <section class="section"><div class="shell">{section_heading('Filter by research theme.')}<div class="filter-bar"><div class="filter-pills" role="group" aria-label="Filter research by theme">{filters}</div><p class="results-line" data-research-count aria-live="polite"></p></div><div class="research-list" data-research-list>{items}</div></div></section>
    """)


def writing_body() -> str:
    topics = sorted({topic for item in writing for topic in item['topics']}, key=str.lower)
    years = sorted({item['date'][:4] for item in writing}, reverse=True)
    topic_options = '<option value="all">All topics</option>' + "".join(f'<option value="{e(t.lower())}">{e(t)}</option>' for t in topics)
    year_options = '<option value="all">All years</option>' + "".join(f'<option value="{e(y)}">{e(y)}</option>' for y in years)
    items = "".join(dedent(f"""
      <a class="archive-item" data-writing-item data-source="{e(item['source'])}" data-topics="{e('|'.join(t.lower() for t in item['topics']))}" data-title="{e(item['title'])}" data-summary="{e(item['summary'])}" data-date="{e(item['date'])}" href="{e(item['url'])}"{essay_attrs(item)}><span class="archive-date">{e(display_date(item['date']))}</span><div class="archive-title"><h2>{e(item['title'])}</h2><span>{e('Personal' if item['source']=='personal' else 'Forgent AI')} · {' · '.join(e(t) for t in item['topics'][:2])}</span></div><p>{e(item['summary'])}</p><span class="arrow">{essay_arrow(item)}</span></a>
    """) for item in sorted(writing, key=lambda x: x['date'], reverse=True))
    return dedent(f"""
      <section class="shell page-hero no-visual"><div class="reveal"><p class="breadcrumb"><a href="/">Home</a> / Writing</p><h1>Find an essay by question, topic or source.</h1><p class="lede">Notes on AI, science, organisations and economics, all in full on this site. Most first appeared on Medium, LinkedIn or the Forgent AI blog.</p></div></section>
      <section class="section flush-top"><div class="shell">
        <div class="writing-controls" aria-label="Writing filters">
          <label class="search-field"><span class="visually-hidden">Search writing</span><input type="search" data-writing-search placeholder="Search titles, summaries and topics…"></label>
          <div class="source-controls" role="group" aria-label="Filter by source"><button class="source-pill" type="button" data-writing-source="all" aria-pressed="true">All</button><button class="source-pill" type="button" data-writing-source="personal" aria-pressed="false">Personal</button><button class="source-pill" type="button" data-writing-source="forgent" aria-pressed="false">Forgent AI</button></div>
          <label><span class="visually-hidden">Filter by topic</span><select class="control-select" data-writing-topic>{topic_options}</select></label>
          <label><span class="visually-hidden">Sort writing</span><select class="control-select" data-writing-sort><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option></select></label>
          <label><span class="visually-hidden">Filter by year</span><select class="control-select" data-writing-year>{year_options}</select></label>
        </div>
        <p class="results-line" data-writing-count aria-live="polite"></p>
        <div class="archive-list" data-writing-list>{items}</div><div class="empty-state" data-writing-empty hidden>No essays match the current filters.</div>
      </div></section>
      <section class="section"><div class="shell">{section_heading('Follow the publications directly.','Essays that first appeared elsewhere link to their original.')}<div class="source-grid"><a class="source-card reveal" href="{e(profile['links']['medium'])}" target="_blank" rel="noreferrer"><p class="meta-label">Personal</p><h3>Leo Wossnig on Medium</h3><p>Writing on scientific ML, drug discovery, economic ownership and related questions.</p><span class="card-link"><span>Open publication</span><span>↗</span></span></a><a class="source-card reveal" href="{e(profile['links']['forgent_medium'])}" target="_blank" rel="noreferrer"><p class="meta-label">Forgent AI</p><h3>Forgent AI on Medium</h3><p>Applied lessons on agents, reliable AI products and AI-native engineering organisations.</p><span class="card-link"><span>Open publication</span><span>↗</span></span></a></div></div></section>
    """)


def post_body(item: dict) -> str:
    text = (CONTENT / "posts" / item["post"]).read_text(encoding="utf-8").strip()
    prose = re.sub(r"<figure>.*?</figure>", " ", text, flags=re.S)
    minutes = max(1, round(len(re.sub(r"<[^>]+>", " ", prose).split()) / 230))
    contents = "".join(f'<li><a href="#{sid}">{label}</a></li>' for sid, label in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', text))
    head, _, tail = item["title"].partition(": ")
    heading = re.sub(r"\w+-\w+", r'<span class="nowrap">\g<0></span>', e(head))
    subtitle = f'<p class="lede">{e(tail[:1].upper() + tail[1:])}</p>' if tail else ""
    toc = f'<details class="post-contents"><summary>Contents</summary><ol>{contents}</ol></details>' if contents.count("<li>") > 1 else ""
    date = f'<time datetime="{e(item["date"])}">{e(display_date(item["date"]))}</time>'
    original = item.get("original")
    if original:
        meta = f'{e(profile["name"])} · {minutes} min read</p>\n          <p class="post-meta post-origin">Originally published: {date} on <a href="{e(original["url"])}" target="_blank" rel="noreferrer">{e(original["name"])} ↗</a>'
    else:
        meta = f'{e(profile["name"])} · {date} · {minutes} min read'
    return f"""
      <article class="shell post">
        <header class="post-header">
          <p class="breadcrumb"><a href="/">Home</a> / <a href="/writing/">Writing</a></p>
          <h1>{heading}</h1>
          {subtitle}
          <p class="post-meta">{meta}</p>
        </header>
        {toc}
        <div class="post-body">
{text}
        </div>
        <footer class="post-footer"><a class="button primary" href="/writing/">All writing →</a><a class="button" href="{e(profile['links']['linkedin'])}" target="_blank" rel="noreferrer">Connect on LinkedIn ↗</a></footer>
      </article>
    """


def interests_body() -> str:
    cards = "".join(dedent(f"""
      <a class="interest-card reveal" href="/interests/{e(item['id'])}/"><span class="interest-number">{e(item['number'])}</span><h3>{e(item['title'])}</h3><p>{e(item['short'])}</p><span class="arrow">Explore question →</span></a>
    """) for item in sorted(interests, key=lambda item: item['number']))
    return dedent(f"""
      <section class="shell page-hero no-visual"><div class="reveal"><p class="breadcrumb"><a href="/">Home</a> / Interests</p><h1>The questions behind my work.</h1><p class="lede">Seven connected questions about how systems improve, how AI becomes useful, how products and organisations compound learning, and how the resulting capability changes science, economics and sovereignty.</p></div></section>
      <section class="section flush-top"><div class="shell"><div class="interest-grid">{cards}</div></div></section>
      <section class="section compact"><div class="shell"><div class="cta-panel reveal"><div><h2>Start with the problem, then follow the connections.</h2><p>Each interest page links the relevant essays, publications and professional roles so the continuity is visible.</p></div><div class="cta-actions"><a class="button primary" href="/writing/">Browse writing →</a><a class="button" href="/research/">Browse research →</a></div></div></div></section>
    """)


def interest_body(item: dict) -> str:
    questions = "".join(f"<li>{e(q)}</li>" for q in item['questions'])
    wlinks = "".join(f'<a class="related-link" href="{e(writing_by_id[x]["url"])}"{essay_attrs(writing_by_id[x])}><strong>{e(writing_by_id[x]["title"])}</strong><span>Essay · {e(display_date(writing_by_id[x]["date"]))} {essay_arrow(writing_by_id[x])}</span></a>' for x in item['writing_ids']) or '<p class="muted">No linked essays yet.</p>'
    own_research = "".join(f'<a class="related-link" href="{e(publications_by_id[x]["url"])}" target="_blank" rel="noreferrer"><strong>{e(publications_by_id[x]["title"])}</strong><span>Research · {e(publications_by_id[x]["year"])} ↗</span></a>' for x in item['publication_ids'])
    external_research = "".join(f'<a class="related-link" href="{e(url)}" target="_blank" rel="noreferrer"><strong>{e(title)}</strong><span>{e(meta)} ↗</span></a>' for title, meta, url in item.get('external_research', []))
    plinks = own_research + external_research or '<p class="muted">No linked publications yet.</p>'
    rlinks = "".join(f'<a class="related-link" href="/work/#{e(x)}"><strong>{e(roles_by_id[x]["company"])}</strong><span>{e(roles_by_id[x]["title"])} →</span></a>' for x in item['role_ids']) or '<p class="muted">This theme cuts across the work rather than one role.</p>'
    return dedent(f"""
      <section class="shell page-hero no-visual interest-hero"><div class="reveal"><p class="breadcrumb"><a href="/">Home</a> / <a href="/interests/">Interests</a> / {e(item['number'])}</p><h1>{e(item['title'])}</h1><p class="lede">{e(item['short'])}</p></div></section>
      <section class="section"><div class="shell interest-detail-layout"><div class="reveal"><h2 class="visually-hidden">Position</h2><p class="interest-statement">{e(item['statement'])}</p></div><div class="reveal"><h2 class="visually-hidden">Questions</h2><ol class="question-list">{questions}</ol></div></div></section>
      <section class="section"><div class="shell">{section_heading('Where this question appears in the work.','Follow the theme through essays, foundational research, scientific publications and operating roles.')}<div class="related-grid"><div class="related-column"><h3>Writing</h3>{wlinks}</div><div class="related-column"><h3>Research</h3>{plinks}</div><div class="related-column"><h3>Professional work</h3>{rlinks}</div></div></div></section>
      <section class="section compact"><div class="shell"><div class="cta-panel reveal"><div><h2>Explore another part of the map.</h2><p>The interest index connects the full set of questions across AI, science, economics and company building.</p></div><div class="cta-actions"><a class="button primary" href="/interests/">All interests →</a><a class="button" href="/writing/">Writing archive →</a></div></div></div></section>
    """)


def not_found_body() -> str:
    return dedent("""
      <section class="shell not-found"><div><h1>This path does not exist.</h1><p class="hero-lede">The site has been organised around work, writing, research and interests. Use one of those paths to continue.</p><div class="hero-actions"><a class="button primary" href="/">Return home →</a><button class="button" type="button" data-command-open>Open navigation</button></div></div><div class="not-found-code" aria-hidden="true">404</div></section>
    """)


def write(rel: str, content: str) -> None:
    target = ROOT / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content.strip() + "\n", encoding="utf-8")


pages = [
    ("index.html", page(title="Leonard Wossnig | Applied AI, Science & Learning Systems", description=profile['intro'], path="/", body=home_body())),
    ("about/index.html", page(title="About Leonard Wossnig", description="Leonard Wossnig is a physicist, computer scientist, serial entrepreneur and researcher with commercial and technical leadership experience.", path="/about/", body=about_body(), active="about")),
    ("work/index.html", page(title="Professional Work | Leonard Wossnig", description="Commercial, product and technical leadership across Forgent AI, LabGenius, Odyssey Therapeutics, Rahko and University College London.", path="/work/", body=work_body(), active="work")),
    ("writing/index.html", page(title="Writing | Leonard Wossnig", description="Essays by Leonard Wossnig and Forgent AI on applied AI, science, organisations and economics.", path="/writing/", body=writing_body(), active="writing", scripts=["writing.js"])),
    ("research/index.html", page(title="AI, Science & Society | Leonard Wossnig", description="Research across quantum machine learning, statistical learning theory, randomized numerical linear algebra, small-data ML and AI for science.", path="/research/", body=research_body(), active="research", scripts=["research.js"])),
    ("interests/index.html", page(title="Areas of Interest | Leonard Wossnig", description="Seven questions behind Leonard Wossnig’s work across self-improvement, applied AI, products, organisations, science, economics and sovereignty.", path="/interests/", body=interests_body(), active="interests")),
]
for item in interests:
    pages.append((f"interests/{item['id']}/index.html", page(title=f"{item['title']} | Leonard Wossnig", description=item['short'], path=f"/interests/{item['id']}/", body=interest_body(item), active="interests")))
posts = [item for item in writing if is_post(item)]
for item in posts:
    image = item.get("image", "/assets/img/og-card-mono.png")
    schema = f'\n        <meta property="article:published_time" content="{e(item["date"])}">\n        <script type="application/ld+json">{article_schema(item, image)}</script>'
    pages.append((f"{item['url'].strip('/')}/index.html", page(title=f"{item['title']} | {profile['name']}", og_title=item["title"], description=item["summary"], path=item["url"], body=post_body(item), active="writing", og_type="article", image=image, head=schema)))
pages.append(("404.html", page(title="Page not found | Leonard Wossnig", description="The requested page does not exist.", path="/404.html", body=not_found_body())))

for rel, content in pages:
    write(rel, content)

# Sitemap
urls = ["/", "/about/", "/work/", "/writing/", "/research/", "/interests/"] + [f"/interests/{item['id']}/" for item in interests] + [item["url"] for item in posts]
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(f"  <url><loc>{SITE_URL}{u}</loc></url>" for u in urls) + "\n</urlset>")
write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml")

# RSS archive
rss_items = []
for item in sorted(writing, key=lambda x: x['date'], reverse=True):
    dt = datetime.strptime(item['date'], "%Y-%m-%d").strftime("%a, %d %b %Y 00:00:00 +0000")
    rss_items.append(f"<item><title>{e(item['title'])}</title><link>{e(absolute_url(item['url']))}</link><guid>{e(absolute_url(item['url']))}</guid><pubDate>{dt}</pubDate><description>{e(item['summary'])}</description></item>")
write("rss.xml", f'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Leonard Wossnig: Writing</title><link>{SITE_URL}/writing/</link><description>Writing on AI, science, organisations and economics.</description>{"".join(rss_items)}</channel></rss>')

manifest = {
    "name": "Leonard Wossnig", "short_name": "LW", "description": profile['intro'], "start_url": "/", "display": "standalone",
    "background_color": "#f8f7f5", "theme_color": "#f8f7f5",
    "icons": [
        {"src": "/assets/img/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "/assets/img/icon-512.png", "sizes": "512x512", "type": "image/png"},
    ],
}
write("site.webmanifest", json.dumps(manifest, ensure_ascii=False, indent=2))
write(".nojekyll", "")
print(f"Built {len(pages)} HTML pages")
