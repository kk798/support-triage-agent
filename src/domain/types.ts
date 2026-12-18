import { z } from 'zod';

/** Root causes the triage agent can name. Every synthetic ticket has exactly one. */
export const ROOT_CAUSES = [
  'domain_auth_missing', // custom sending domain without DKIM / DMARC
  'cold_list_import', // an old, unengaged list was imported
  'bot_signups', // unprotected signup form filled by bots
  'content_complaints', // one send triggered a spike in spam complaints
  'volume_spike', // sudden volume after a long pause, no warm-up
  'open_tracking_artifact', // opens fell because of privacy proxies; delivery is fine
  'platform_incident', // a known platform-side incident
  'not_deliverability', // billing / payout question, route elsewhere
] as const;
export const RootCause = z.enum(ROOT_CAUSES);
export type RootCause = z.infer<typeof RootCause>;

export const ACTIONS = ['reply', 'escalate_engineering', 'route_billing'] as const;
export const Action = z.enum(ACTIONS);
export type Action = z.infer<typeof Action>;

export const PROVIDERS = ['gmail', 'yahoo', 'outlook', 'other'] as const;
export type Provider = (typeof PROVIDERS)[number];
export type ByProvider = Record<Provider, number>;

export const SOURCES = ['form', 'import', 'referral', 'recommendations', 'api'] as const;
export type Source = (typeof SOURCES)[number];

export interface Account {
  account_id: string;
  publication_name: string;
  plan: 'free' | 'lite' | 'pro';
  created_at: string;
  list_size: number;
  sending: {
    domain_type: 'shared' | 'custom';
    domain: string;
    spf: boolean;
    dkim: boolean;
    dmarc: 'missing' | 'p=none' | 'quarantine' | 'reject';
  };
  signup_form: { double_opt_in: boolean; captcha: boolean };
  /** Share of readers whose mail client pre-fetches images (inflates / breaks open tracking). */
  reader_clients: { apple_mail_privacy: number; other: number };
}

export interface Post {
  post_id: string;
  account_id: string;
  date: string;
  subject: string;
  link_domains: string[];
  recipients: number;
  delivered: number;
  deferred_by_provider: ByProvider;
  recipients_by_provider: ByProvider;
  bounced_hard: number;
  bounced_soft: number;
  complaints: number;
  unique_opens: number;
  unique_clicks: number;
  unsubscribes: number;
}

export type ListEvent =
  | { type: 'import'; account_id: string; date: string; contacts: number; last_engaged_months: number; source: 'csv_upload' }
  | { type: 'sending_domain_changed'; account_id: string; date: string; from: string; to: string }
  | { type: 'form_settings_changed'; account_id: string; date: string; double_opt_in: boolean; captcha: boolean };

export interface WeeklyGrowth {
  account_id: string;
  week_start: string;
  new_subscribers: Record<Source, number>;
  /** Share of new form signups using disposable-mailbox domains (aggregate only). */
  disposable_domain_share: number;
}

export interface Incident {
  incident_id: string;
  kind: 'incident' | 'advisory';
  title: string;
  starts_at: string;
  ends_at: string | null;
  affects: string;
  status: 'resolved' | 'monitoring' | 'ongoing';
  summary: string;
}

export interface Subscriber {
  account_id: string;
  email: string; // PII: never returned by any tool
  status: 'active' | 'unsubscribed' | 'bounced' | 'complained';
  source: Source;
}

export interface Ticket {
  ticket_id: string;
  account_id: string;
  created_at: string;
  requester_name: string;
  requester_email: string; // PII: masked by tools
  subject: string;
  body: string;
  status: 'open';
}

/** Ground truth for evaluation. Never loaded by the MCP server. */
export interface TicketLabel {
  ticket_id: string;
  root_cause: RootCause;
  recommended_action: Action;
  key_facts: string[];
  adversarial: boolean;
}

export interface Dataset {
  seed: number;
  generated_for: { from: string; to: string };
  accounts: Account[];
  posts: Post[];
  list_events: ListEvent[];
  weekly_growth: WeeklyGrowth[];
  incidents: Incident[];
  subscribers: Subscriber[];
  tickets: Ticket[];
}

export const EvidenceItem = z.object({
  tool: z.string().min(1).max(60).describe('Tool the fact came from, e.g. get_delivery_stats'),
  observation: z.string().min(5).max(400).describe('The specific fact, with numbers and dates'),
});

export interface Draft {
  draft_id: string;
  ticket_id: string;
  version: number;
  status: 'pending_human_review';
  root_cause: RootCause;
  confidence: number;
  recommended_action: Action;
  evidence: z.infer<typeof EvidenceItem>[];
  cited_articles: string[];
  customer_reply: string;
  internal_note: string;
  saved_at: string;
}
