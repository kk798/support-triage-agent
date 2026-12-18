import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { generateDataset } from '../data/generate.js';
import type { Dataset, Draft } from '../domain/types.js';
import { chunkArticles, createIndex, loadArticles, type Article } from '../kb/search.js';

export interface AuditEntry {
  at: string;
  tool: string;
  args: unknown;
  ok: boolean;
  error?: string;
  result_chars: number;
}

export interface StoreOptions {
  dataset?: Dataset;
  datasetFile?: string;
  draftsFile?: string;
  auditFile?: string;
  now?: () => Date;
}

/**
 * Everything the MCP server can see. Note what is NOT here: the evaluation labels.
 * The server only ever loads the dataset, so the agent cannot read the answers.
 */
export function createStore(opts: StoreOptions = {}) {
  const dataset: Dataset =
    opts.dataset ??
    (opts.datasetFile && existsSync(opts.datasetFile)
      ? (JSON.parse(readFileSync(opts.datasetFile, 'utf8')) as Dataset)
      : generateDataset().dataset);
  const articles: Article[] = loadArticles();
  const index = createIndex(chunkArticles(articles));
  const drafts = new Map<string, Draft>();
  const audit: AuditEntry[] = [];
  const now = opts.now ?? (() => new Date());

  if (opts.draftsFile && existsSync(opts.draftsFile)) {
    for (const d of JSON.parse(readFileSync(opts.draftsFile, 'utf8')) as Draft[]) drafts.set(d.ticket_id, d);
  }

  const ensureDir = (f: string) => mkdirSync(dirname(f), { recursive: true });

  return {
    dataset,
    articles,
    index,
    drafts,
    audit,
    now,
    saveDraft(d: Draft) {
      drafts.set(d.ticket_id, d);
      if (opts.draftsFile) {
        ensureDir(opts.draftsFile);
        writeFileSync(opts.draftsFile, JSON.stringify([...drafts.values()], null, 2));
      }
    },
    log(entry: AuditEntry) {
      audit.push(entry);
      if (opts.auditFile) {
        ensureDir(opts.auditFile);
        appendFileSync(opts.auditFile, JSON.stringify(entry) + '\n');
      }
    },
  };
}
export type Store = ReturnType<typeof createStore>;
