#!/usr/bin/env python3
"""Create a minimal GitHub Pages deployment directory from generated site files."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "_site"
DIRECTORIES = ("assets", "about", "work", "research", "writing", "interests")
FILES = (
    "index.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
    "rss.xml",
    "site.webmanifest",
)

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()

for name in DIRECTORIES:
    source = ROOT / name
    if not source.exists():
        raise SystemExit(f"Missing generated directory: {source}")
    shutil.copytree(source, OUT / name)

for name in FILES:
    source = ROOT / name
    if not source.exists():
        raise SystemExit(f"Missing generated file: {source}")
    shutil.copy2(source, OUT / name)

for optional in ("CNAME", ".nojekyll"):
    source = ROOT / optional
    if source.exists():
        shutil.copy2(source, OUT / optional)

print(f"Staged site in {OUT}")
