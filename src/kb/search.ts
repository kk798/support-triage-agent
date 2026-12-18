/**
 * Retrieval over the help-center articles: each article is split into sections and ranked with
 * BM25. Lexical retrieval is enough for a small, well-titled knowledge base, needs no embedding
 * model or API key, and gives the same results on every run.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Article {
  article_id: string;
  title: string;
  body: string;
}
export interface Chunk {
  article_id: string;
  title: string;
  section: string;
  text: string;
}
export interface SearchHit extends Chunk {
  score: number;
}

const DEFAULT_DIR = fileURLToPath(new URL('./articles/', import.meta.url));

export function loadArticles(dir = DEFAULT_DIR): Article[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const body = readFileSync(join(dir, f), 'utf8');
      const title = /^# (.+)$/m.exec(body)?.[1]?.trim() ?? f;
      return { article_id: f.slice(0, 6), title, body };
    });
}

export function chunkArticles(articles: Article[]): Chunk[] {
  return articles.flatMap((a) =>
    a.body
      .split(/^## /m)
      .slice(1)
      .map((part) => {
        const [heading = '', ...rest] = part.split('\n');
        return { article_id: a.article_id, title: a.title, section: heading.trim(), text: rest.join(' ').replace(/\s+/g, ' ').trim() };
      }),
  );
}

const STOP = new Set(
  'a an and are as at be by can do does for from has have how i if in into is it its my no not of on or our so that the their them then there these they this to up was we what when where which while who why will with you your'.split(' '),
);

export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9%.]+/g, ' ')
    .split(' ')
    .map((t) => t.replace(/\.+$/, ''))
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}

/** Deliberately light stemming: enough to match bounce/bounces/bounced. */
function stem(t: string): string {
  if (t.length > 5 && t.endsWith('ing')) return t.slice(0, -3);
  if (t.length > 4 && t.endsWith('ed')) return t.slice(0, -2);
  if (t.length > 4 && t.endsWith('es')) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

export function createIndex(chunks: Chunk[], k1 = 1.2, b = 0.75) {
  const docs = chunks.map((c) => tokenize(`${c.title} ${c.section} ${c.text}`));
  const avgLen = docs.reduce((s, d) => s + d.length, 0) / Math.max(1, docs.length);
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const N = docs.length;
  const idf = (t: string) => {
    const n = df.get(t) ?? 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
  };
  return {
    size: N,
    search(query: string, k = 3): SearchHit[] {
      const q = [...new Set(tokenize(query))];
      if (q.length === 0) return [];
      return docs
        .map((d, i) => {
          let score = 0;
          for (const t of q) {
            const tf = d.filter((x) => x === t).length;
            if (tf === 0) continue;
            score += idf(t) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avgLen)));
          }
          return { ...(chunks[i] as Chunk), score: +score.toFixed(3) };
        })
        .filter((h) => h.score > 0)
        .sort((x, y) => y.score - x.score)
        .slice(0, k);
    },
  };
}
