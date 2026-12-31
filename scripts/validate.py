#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []

class Inspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title_depth = 0
        self.title_text: list[str] = []
        self.h1_count = 0
        self.main_id = False
        self.description = False
        self.ids: list[str] = []
        self.links: list[str] = []
        self.writing_items = 0
        self.research_items = 0
        self.fractal_particle_count = ''
        self.fractal_toggle = False
        self.film_script = False
        self.theme_toggle = False
        self.green_tone_picker = False
        self.green_tone_options = 0
        self.decorative_eyebrows = 0

    def handle_starttag(self, tag: str, attrs_raw: list[tuple[str, str | None]]) -> None:
        attrs = {k: v or '' for k, v in attrs_raw}
        if tag == 'title': self.title_depth += 1
        if tag == 'h1': self.h1_count += 1
        if tag == 'main' and attrs.get('id') == 'main-content': self.main_id = True
        if tag == 'meta' and attrs.get('name') == 'description' and attrs.get('content', '').strip(): self.description = True
        if attrs.get('id'): self.ids.append(attrs['id'])
        if 'data-writing-item' in attrs: self.writing_items += 1
        if 'data-research-item' in attrs: self.research_items += 1
        if 'data-living-field' in attrs: self.fractal_particle_count = attrs.get('data-particle-count', '')
        if 'data-field-toggle' in attrs: self.fractal_toggle = True
        if tag == 'script' and attrs.get('type') == 'module' and attrs.get('src') == '/assets/film/src/background.js': self.film_script = True
        if 'data-theme-toggle' in attrs: self.theme_toggle = True
        if 'data-green-tone-picker' in attrs: self.green_tone_picker = True
        if 'data-green-tone-option' in attrs: self.green_tone_options += 1
        if {'section-label', 'kicker'} & set(attrs.get('class', '').split()): self.decorative_eyebrows += 1
        attr = 'href' if tag in {'a','link'} else 'src' if tag in {'script','img'} else None
        if attr and attrs.get(attr): self.links.append(attrs[attr])

    def handle_endtag(self, tag: str) -> None:
        if tag == 'title' and self.title_depth: self.title_depth -= 1

    def handle_data(self, data: str) -> None:
        if self.title_depth: self.title_text.append(data)


def resolve_local(source: Path, raw: str) -> tuple[Path, str]:
    parsed = urlparse(raw)
    local = unquote(parsed.path)
    if local.startswith('/'):
        target = ROOT / local.lstrip('/')
    elif local:
        target = source.parent / local
    else:
        target = source
    if local.endswith('/'):
        target /= 'index.html'
    elif target.is_dir():
        target /= 'index.html'
    return target.resolve(), parsed.fragment

html_files = sorted(
    path
    for path in ROOT.rglob('*.html')
    if path.relative_to(ROOT).parts[0] not in {'dist', '_site', 'content'}
)
inspectors: dict[Path, Inspector] = {}
for file in html_files:
    parser = Inspector()
    file_text = file.read_text(encoding='utf-8')
    parser.feed(file_text)
    inspectors[file.resolve()] = parser
    rel = file.relative_to(ROOT)
    if not ''.join(parser.title_text).strip(): errors.append(f'{rel}: missing title')
    if not parser.description: errors.append(f'{rel}: missing meta description')
    if parser.h1_count != 1: errors.append(f'{rel}: expected one h1, found {parser.h1_count}')
    if not parser.main_id: errors.append(f'{rel}: missing #main-content')
    if parser.fractal_particle_count != '30000': errors.append(f'{rel}: living field must declare the 30,000-particle desktop tier')
    if not parser.fractal_toggle: errors.append(f'{rel}: missing fractal field pause control')
    if not parser.film_script: errors.append(f'{rel}: missing background film')
    if not parser.theme_toggle: errors.append(f'{rel}: missing day/night theme control')
    if not parser.green_tone_picker: errors.append(f'{rel}: missing dark-green tone picker')
    if parser.green_tone_options != 5: errors.append(f'{rel}: expected five green tone presets, found {parser.green_tone_options}')
    if parser.decorative_eyebrows: errors.append(f'{rel}: decorative eyebrow labels remain')
    if 'r.dataset.palette=p' not in file_text or "pv=['green','mono','blue']" not in file_text:
        errors.append(f'{rel}: missing pre-render colour palette bootstrap')
    if 'r.dataset.greenTone=g' not in file_text or "gv=['editorial','mint','signal','interface','sage']" not in file_text:
        errors.append(f'{rel}: missing pre-render green tone bootstrap')
    if "p=pv.includes(qp)?qp:'mono'" not in file_text:
        errors.append(f'{rel}: monochrome is not the default palette')
    duplicates = sorted({x for x in parser.ids if parser.ids.count(x) > 1})
    if duplicates: errors.append(f'{rel}: duplicate ids {duplicates}')

    for value in parser.links:
        if value.startswith(('http://','https://','mailto:','tel:','data:','#')): continue
        parsed = urlparse(value)
        if parsed.scheme: continue
        target, fragment = resolve_local(file, value)
        if not target.exists():
            errors.append(f'{rel}: missing local target {value}')
            continue
        if fragment and target.suffix.lower() == '.html':
            target_text = target.read_text(encoding='utf-8')
            if not re.search(rf'\bid=["\']{re.escape(fragment)}["\']', target_text):
                errors.append(f'{rel}: missing fragment #{fragment} in {target.relative_to(ROOT)}')

content = {}
for filename in ('profile.json','roles.json','publications.json','interests.json','writing.json'):
    try:
        content[filename] = json.loads((ROOT/'content'/filename).read_text(encoding='utf-8'))
    except Exception as exc:
        errors.append(f'content/{filename}: invalid JSON ({exc})')

writing_page = inspectors.get((ROOT/'writing/index.html').resolve())
research_page = inspectors.get((ROOT/'research/index.html').resolve())
profile_content = content.get('profile.json', {})
if 'role' in profile_content:
    errors.append('content/profile.json: logo role line should be removed')
for page_path in inspectors:
    if 'Founder · CXO · Researcher' in page_path.read_text(encoding='utf-8'):
        errors.append(f'{page_path.relative_to(ROOT)}: legacy logo role line remains')
if writing_page and writing_page.writing_items != len(content.get('writing.json', [])):
    errors.append(f'writing/index.html: rendered {writing_page.writing_items} entries, content has {len(content.get("writing.json", []))}')
if research_page and research_page.research_items != len(content.get('publications.json', [])):
    errors.append(f'research/index.html: rendered {research_page.research_items} entries, content has {len(content.get("publications.json", []))}')

roles = {x['id'] for x in content.get('roles.json', [])}
pubs = {x['id'] for x in content.get('publications.json', [])}
writes = {x['id'] for x in content.get('writing.json', [])}
for interest in content.get('interests.json', []):
    for key, known in [('role_ids',roles),('publication_ids',pubs),('writing_ids',writes)]:
        missing = set(interest.get(key, [])) - known
        if missing: errors.append(f"content/interests.json: {interest['id']} has missing {key}: {sorted(missing)}")

required = [
    'assets/css/site.css','assets/js/site.js','assets/js/fractal.js','assets/js/fractal-worker.js','assets/js/writing.js','assets/js/research.js',
    'assets/img/favicon.svg','assets/img/icon-192.png','assets/img/icon-512.png','assets/img/og-card-v2.png','assets/img/og-card-blue.png','assets/img/og-card-mono.png',
    'assets/film/src/background.js','assets/film/src/worker.js','assets/film/src/maker.js','assets/film/assets/planet.bin','assets/film/assets/sand.bin','assets/film/assets/tree.bin',
    'scripts/validate-fractals.mjs','rss.xml','sitemap.xml','robots.txt','site.webmanifest','.nojekyll',
]
for rel in required:
    if not (ROOT/rel).exists(): errors.append(f'missing required file {rel}')

fractal_script = (ROOT/'assets/js/fractal.js').read_text(encoding='utf-8')
site_script = (ROOT/'assets/js/site.js').read_text(encoding='utf-8')
site_styles = (ROOT/'assets/css/site.css').read_text(encoding='utf-8')
if 'const MAX_PARTICLE_COUNT = 30000;' not in fractal_script:
    errors.append('assets/js/fractal.js: missing 30,000-particle desktop tier')
if 'const DEFAULT_PARTICLE_COUNT = 20000;' not in fractal_script:
    errors.append('assets/js/fractal.js: missing 20,000-particle standard tier')
if 'u_dark_theme' not in fractal_script or 'site-theme-change' not in fractal_script:
    errors.append('assets/js/fractal.js: missing theme-aware pearl materials')
if 'u_monochrome_palette' not in fractal_script or "dataset.palette === 'mono'" not in fractal_script:
    errors.append('assets/js/fractal.js: missing monochrome pearl material switch')
if 'u_blue_palette' not in fractal_script or "dataset.palette === 'blue'" not in fractal_script:
    errors.append('assets/js/fractal.js: missing blue pearl material switch')
for material in ('blackChrome', 'monoGraphite', 'monoTitanium', 'gunmetal', 'paleSilver'):
    if material not in fractal_script:
        errors.append(f'assets/js/fractal.js: missing monochrome pearl material {material}')
for material in ('blueBlackChrome', 'blueSteel', 'blueTitanium', 'stormSteel', 'mineralSilver', 'iceSteel'):
    if material not in fractal_script:
        errors.append(f'assets/js/fractal.js: missing blue pearl material {material}')
for token in ('softForestMetal', 'paleForestMetal', 'limePearl', 'u_green_tone_low', 'u_green_tone_mid', 'u_green_tone_high', 'GREEN_TONE_MATERIALS', "['rgba(27,25,23,.70)', 'rgba(69,65,61,.64)'"):
    if token not in fractal_script:
        errors.append(f'assets/js/fractal.js: missing dark-green/light-preserving pearl token {token}')
for token in ('#005032', '#0d1016', '#fafaf9', '--accent-fill'):
    if token not in site_styles:
        errors.append(f'assets/css/site.css: missing restrained brand palette token {token}')
for token in ('--accent-text: #e5f8d2', '--accent-display: #e5f8d2', '--accent-fill: #e5f8d2', '--accent-fill-hover: #f0ffe1', '--on-accent: #0d1016'):
    if token not in site_styles:
        errors.append(f'assets/css/site.css: missing pale dark-green token {token}')
for tone, colour in (('mint', '#3ecf8e'), ('signal', '#1ed760'), ('interface', '#3fb950'), ('sage', '#86b98e')):
    if f'data-green-tone="{tone}"' not in site_styles or colour not in site_styles:
        errors.append(f'assets/css/site.css: missing {tone} dark-green preset')
for logo_override in ('--brand-colour:', '.site-header .brand { color:'):
    if logo_override in site_styles:
        errors.append(f'assets/css/site.css: header logo colour override remains {logo_override}')
if 'html[data-palette="green"][data-theme="dark"] .field-help { opacity: .92; }' not in site_styles:
    errors.append('assets/css/site.css: dark-green field help remains too faint')
for token in ('--accent-display: #005032', 'html[data-palette="mono"]', '#0b0b0a', '#f8f7f5', '--accent-fill: #f2f1ee', '--accent-fill: #171716'):
    if token not in site_styles:
        errors.append(f'assets/css/site.css: missing review palette token {token}')
for token in ('html[data-palette="blue"]', '#0c1018', '#f8f8f6', '--accent-fill: #8caeda', '--accent-fill: #315c8f'):
    if token not in site_styles:
        errors.append(f'assets/css/site.css: missing blue review palette token {token}')
for legacy_mismatch in ('#669f5f', '#137447', '#219b6b', '#2aa873'):
    if legacy_mismatch in site_styles:
        errors.append(f'assets/css/site.css: mismatched dark green remains: {legacy_mismatch}')
for appearance_feature in ("['green', 'mono', 'blue']", "['editorial', 'mint', 'signal', 'interface', 'sage']", 'site-appearance-change', 'site-green-tone-change', 'syncReviewLinks', 'carryPalette', 'carryTheme', 'carryGreenTone'):
    if appearance_feature not in site_script:
        errors.append(f'assets/js/site.js: missing review appearance feature {appearance_feature}')
if site_script.count("? root.dataset.palette : 'mono'") != 2:
    errors.append('assets/js/site.js: monochrome must be the runtime default palette')

try:
    manifest = json.loads((ROOT/'site.webmanifest').read_text(encoding='utf-8'))
    if manifest.get('background_color') != '#f8f7f5' or manifest.get('theme_color') != '#f8f7f5':
        errors.append('site.webmanifest: monochrome light background must be the install theme')
except Exception as exc:
    errors.append(f'site.webmanifest: invalid JSON ({exc})')
for legacy_colour in ('#a9ffc6', '#98e9ff', 'rgba(169,255,198', 'rgba(152,233,255'):
    if legacy_colour in site_styles or legacy_colour in fractal_script:
        errors.append(f'legacy neon colour remains in live styles or pearl renderer: {legacy_colour}')
for timing in ('SEED_HOLD_SECONDS', 'BUILD_SECONDS', 'FULL_HOLD_SECONDS', 'TRANSITION_SECONDS'):
    if timing not in fractal_script:
        errors.append(f'assets/js/fractal.js: missing recursive animation phase {timing}')
for formation in (
    'Sierpiński triangle',
    'Koch snowflake',
    'Apollonian gasket',
    'Binary canopy',
    'Sierpiński carpet',
    'Hilbert curve',
    'Recursive H-tree',
    'Gosper flowsnake',
    'Sierpiński arrowhead',
    'Barnsley fern',
    'Heighway dragon',
    'Filled Julia · Basilica',
    'Brownian tree',
    'Filled Julia · Period-4 rosette',
):
    if formation not in fractal_script:
        errors.append(f'assets/js/fractal.js: missing fractal formation {formation}')
for token in ('juliaConnectedStages', 'juliaFilledPoints', 'juliaOrbitProfile', 'finaliseSharedFrameStages'):
    if token not in fractal_script:
        errors.append(f'assets/js/fractal.js: missing structured Julia generator {token}')

expected_html_files = 7 + len(content.get('interests.json', [])) + sum(1 for item in content.get('writing.json', []) if item.get('post'))
if len(html_files) != expected_html_files: errors.append(f'expected {expected_html_files} HTML pages, found {len(html_files)}')
if errors:
    print('Validation failed:')
    for error in errors: print(f'- {error}')
    sys.exit(1)
print(f"Validated {len(html_files)} HTML pages, {len(content.get('writing.json', []))} writing entries and {len(content.get('publications.json', []))} publications.")
