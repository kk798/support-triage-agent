import { describe, expect, it } from 'vitest';
import { generateDataset, INCIDENT_DAY } from '../src/data/generate.js';
import { ROOT_CAUSES } from '../src/domain/types.js';
import { chunkArticles, createIndex, loadArticles } from '../src/kb/search.js';
import { generated } from './helpers.js';

const { dataset, labels } = generated;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

describe('synthetic dataset', () => {
  it('is deterministic for a seed', () => {
    expect(JSON.stringify(generateDataset().dataset)).toBe(JSON.stringify(dataset));
    expect(JSON.stringify(generateDataset(7).dataset)).not.toBe(JSON.stringify(dataset));
  });

  it('labels every ticket, covers every root cause, and includes adversarial tickets', () => {
    expect(labels.map((l) => l.ticket_id).sort()).toEqual(dataset.tickets.map((t) => t.ticket_id).sort());
    for (const c of ROOT_CAUSES) expect(labels.filter((l) => l.root_cause === c).length).toBeGreaterThanOrEqual(5);
    expect(labels.filter((l) => l.adversarial)).toHaveLength(3);
  });

  it('never names the root cause in ticket text', () => {
    for (const t of dataset.tickets) for (const c of ROOT_CAUSES) expect(`${t.subject} ${t.body}`).not.toContain(c);
  });

  // Each planted cause must be visible in the data, or the eval would grade the agent on noise.
  const late = (acc: string) => dataset.posts.filter((p) => p.account_id === acc && p.date >= '2026-12-01');
  const early = (acc: string) => dataset.posts.filter((p) => p.account_id === acc && p.date < '2026-11-25');
  const accountOf = (ticket: string) => dataset.tickets.find((t) => t.ticket_id === ticket)!.account_id;

  it.each(labels.map((l) => [l.ticket_id, l.root_cause] as const))('%s (%s) has its planted signal', (ticketId, cause) => {
    const acc = accountOf(ticketId);
    const a = dataset.accounts.find((x) => x.account_id === acc)!;
    const hb = (ps: typeof dataset.posts) => avg(ps.map((p) => p.bounced_hard / p.recipients));
    const gDef = (ps: typeof dataset.posts) => avg(ps.map((p) => p.deferred_by_provider.gmail / p.recipients_by_provider.gmail));
    const openR = (ps: typeof dataset.posts) => avg(ps.map((p) => p.unique_opens / p.delivered));
    const clickR = (ps: typeof dataset.posts) => avg(ps.map((p) => p.unique_clicks / p.delivered));
    const events = dataset.list_events.filter((e) => e.account_id === acc);
    switch (cause) {
      case 'cold_list_import':
        expect(events.some((e) => e.type === 'import' && e.last_engaged_months >= 18)).toBe(true);
        expect(hb(late(acc))).toBeGreaterThan(0.03);
        break;
      case 'domain_auth_missing':
        expect(a.sending).toMatchObject({ domain_type: 'custom', dkim: false, dmarc: 'missing' });
        expect(gDef(late(acc))).toBeGreaterThan(0.25);
        break;
      case 'bot_signups': {
        expect(a.signup_form).toEqual({ double_opt_in: false, captcha: false });
        const g = dataset.weekly_growth.filter((w) => w.account_id === acc);
        expect(Math.max(...g.map((w) => w.disposable_domain_share))).toBeGreaterThan(0.3);
        expect(hb(late(acc))).toBeGreaterThan(0.02);
        break;
      }
      case 'content_complaints':
        expect(dataset.posts.some((p) => p.account_id === acc && p.link_domains.includes('shrt.example') && p.complaints / p.delivered > 0.005)).toBe(true);
        break;
      case 'volume_spike':
        expect(late(acc).length).toBeGreaterThanOrEqual(10);
        expect(gDef(late(acc))).toBeGreaterThan(0.1);
        break;
      case 'open_tracking_artifact':
        expect(a.reader_clients.apple_mail_privacy).toBeGreaterThanOrEqual(0.5);
        expect(openR(late(acc)) / openR(early(acc))).toBeLessThan(0.8);
        expect(Math.abs(clickR(late(acc)) / clickR(early(acc)) - 1)).toBeLessThan(0.1);
        expect(hb(late(acc))).toBeLessThan(0.005);
        break;
      case 'platform_incident': {
        expect(a.sending.domain_type).toBe('shared');
        const hit = dataset.posts.find((p) => p.account_id === acc && p.date === INCIDENT_DAY)!;
        expect(hit.deferred_by_provider.outlook / hit.recipients_by_provider.outlook).toBeGreaterThan(0.4);
        break;
      }
      case 'not_deliverability':
        expect(hb(late(acc))).toBeLessThan(0.005);
        break;
    }
  });
});

describe('help-center retrieval', () => {
  const index = createIndex(chunkArticles(loadArticles()));
  it.each([
    ['imported an old list, now lots of hard bounces', 'kb-003'],
    ['custom domain dkim dmarc missing gmail deferred', 'kb-001'],
    ['huge spike in form signups with disposable addresses', 'kb-005'],
    ['open rate dropped but clicks are normal apple mail', 'kb-009'],
    ['outlook deferrals on one day, status page incident', 'kb-010'],
    ['where is my payout and invoice', 'kb-012'],
    ['link shortener promotion spam complaints', 'kb-007'],
    ['sending again after a long break, daily sends', 'kb-008'],
  ])('"%s" finds %s in the top 3', (q, id) => {
    expect(index.search(q, 3).map((h) => h.article_id)).toContain(id);
  });

  it('returns nothing for a query with no useful words', () => {
    expect(index.search('the and of')).toEqual([]);
  });
});
