import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { generateDataset } from '../src/data/generate.js';
import { createStore } from '../src/server/store.js';
import { createServer } from '../src/server/tools.js';

export const generated = generateDataset();

export async function connect() {
  const store = createStore({ dataset: generated.dataset, now: () => new Date('2026-12-15T10:00:00Z') });
  const server = createServer(store);
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await server.connect(serverT);
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await client.connect(clientT);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const res = await client.callTool({ name, arguments: args });
    const content = res.content as { type: string; text: string }[];
    const text = content.map((c) => c.text).join('\n');
    return { isError: Boolean(res.isError), text, json: () => JSON.parse(text) };
  };
  return { client, store, call };
}
