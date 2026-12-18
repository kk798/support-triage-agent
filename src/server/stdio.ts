import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { createServer } from './tools.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const store = createStore({
  datasetFile: process.env.DATASET_FILE ?? `${root}data/dataset.json`,
  draftsFile: process.env.DRAFTS_FILE ?? `${root}.data/drafts.json`,
  auditFile: process.env.AUDIT_FILE ?? `${root}.data/audit.jsonl`,
});
const server = createServer(store);
await server.connect(new StdioServerTransport());
// stdout carries the protocol; log to stderr only.
console.error(`support-triage MCP server ready: ${store.dataset.tickets.length} tickets, ${store.articles.length} help articles`);
