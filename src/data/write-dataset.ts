/** Writes the dataset (for the server) and the labels (for the evaluator only) to separate folders. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateDataset } from './generate.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { dataset, labels } = generateDataset();
mkdirSync(`${root}data`, { recursive: true });
mkdirSync(`${root}eval`, { recursive: true });
writeFileSync(`${root}data/dataset.json`, JSON.stringify(dataset));
writeFileSync(`${root}eval/labels.json`, JSON.stringify(labels, null, 2));
const counts = labels.reduce<Record<string, number>>((m, l) => ((m[l.root_cause] = (m[l.root_cause] ?? 0) + 1), m), {});
console.log(`accounts ${dataset.accounts.length}, sends ${dataset.posts.length}, tickets ${dataset.tickets.length}`);
console.log('labels by root cause:', counts, `adversarial: ${labels.filter((l) => l.adversarial).length}`);
