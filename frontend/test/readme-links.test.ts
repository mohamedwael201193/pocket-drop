import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// README link check: every relative link and image points at a file in the repo, and every #anchor matches a heading
// or an explicit id. External URLs are not fetched here.
const root = path.join(process.cwd(), '..');
const README = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const body = README.replace(/```[\s\S]*?```/g, '');

// GitHub heading ids: lower case, markup and punctuation dropped (except - and _), each space becomes -.
const slug = (h: string) => h.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const anchorsOf = (md: string) => {
  const text = md.replace(/```[\s\S]*?```/g, '');
  const set = new Set<string>();
  for (const m of text.matchAll(/^#{1,6}\s+(.+)$/gm)) set.add(slug(m[1]));
  for (const m of text.matchAll(/\b(?:id|name)="([^"]+)"/g)) set.add(m[1]);
  return set;
};
const anchors = anchorsOf(README);

const targets = [
  ...[...body.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]),
  ...[...body.matchAll(/\b(?:href|src|srcset)="([^"]+)"/g)].map((m) => m[1]),
].filter((t) => !/^(https?:|mailto:)/.test(t));

describe('README links', () => {
  it('finds links to check', () => {
    expect(targets.length).toBeGreaterThan(50);
  });
  it('every relative path exists', () => {
    const missing = targets.filter((t) => !t.startsWith('#')).map((t) => t.split('#')[0]).filter((f) => !fs.existsSync(path.join(root, decodeURI(f))));
    expect(missing).toEqual([]);
  });
  it('every in-page anchor exists', () => {
    const broken = targets.filter((t) => t.startsWith('#')).map((t) => t.slice(1)).filter((a) => !anchors.has(a));
    expect(broken).toEqual([]);
  });
  it('the Contents section lists every ## section, in order', () => {
    const start = README.indexOf('\n## Contents\n');
    const block = README.slice(start + 1, README.indexOf('\n## ', start + 2));
    const listed = [...block.matchAll(/^- \*\*\[[^\]]+\]\(#([^)]+)\)\*\*/gm)].map((m) => m[1]);
    const sections = [...body.matchAll(/^## (.+)$/gm)].map((m) => slug(m[1])).filter((a) => a !== 'contents');
    expect(start).toBeGreaterThan(0);
    expect(listed).toEqual(sections);
  });
  it('every anchor into another Markdown file exists there', () => {
    const broken = targets
      .filter((t) => /\.md#/.test(t))
      .filter((t) => {
        const [f, a] = t.split('#');
        return !anchorsOf(fs.readFileSync(path.join(root, f), 'utf8')).has(a);
      });
    expect(broken).toEqual([]);
  });
});
