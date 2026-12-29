#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'content', 'writing.json');
const existing = JSON.parse(await readFile(target, 'utf8'));
// Essays hosted on this site keep the link to their first publication in "original".
const byUrl = new Map(existing.map((item) => [(item.original?.url ?? item.url).replace(/\?.*$/, ''), item]));

const feeds = [
  { url: 'https://medium.com/feed/@leowossnig', source: 'personal' },
  { url: 'https://forgent.medium.com/feed', source: 'forgent' },
];

const decode = (value) => value
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const strip = (value) => decode(value).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const field = (block, name) => {
  const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'));
  return match ? decode(match[1]).trim() : '';
};
const slug = (title) => title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);

let added = 0;
for (const feed of feeds) {
  const response = await fetch(feed.url, { headers: { 'user-agent': 'Leonard-Wossnig-site-refresh/1.0' } });
  if (!response.ok) throw new Error(`Failed to fetch ${feed.url}: ${response.status}`);
  const xml = await response.text();
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = strip(field(block, 'title'));
    const rawLink = strip(field(block, 'link'));
    const url = rawLink.replace(/\?.*$/, '');
    if (!title || !url || byUrl.has(url)) continue;
    const pubDate = new Date(strip(field(block, 'pubDate')));
    const categories = [...block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((match) => strip(match[1])).filter(Boolean);
    const description = strip(field(block, 'description')).slice(0, 280);
    const item = {
      id: slug(title),
      title,
      date: Number.isNaN(pubDate.valueOf()) ? new Date().toISOString().slice(0, 10) : pubDate.toISOString().slice(0, 10),
      source: feed.source,
      topics: categories.length ? categories.slice(0, 5) : ['Uncategorised'],
      summary: description || 'New Medium post. Add a curated summary in content/writing.json.',
      url,
      featured: false,
    };
    existing.push(item);
    byUrl.set(url, item);
    added += 1;
  }
}

existing.sort((a, b) => b.date.localeCompare(a.date));
await writeFile(target, `${JSON.stringify(existing, null, 2)}\n`);
console.log(added ? `Added ${added} new post(s).` : 'Writing archive already current.');
