/**
 * Quota SDK Types
 */

export interface QuotaConfig {
  /** Your Quota API key */
  apiKey: string;
  /** API base URL (defaults to https://api.usequota.dev) */
  baseUrl?: string;
}

export interface TrackParams {
  /** Customer ID in your system */
  customerId: string;
  /** Feature being used (e.g., "ai-summarization", "chat") */
  feature?: string;
  /** Model used (e.g., "gpt-4o-mini", "claude-3-5-sonnet") */
  model?: string;
  /** Token counts */
  tokens?: {
    input: number;
    output: number;
  };
  /** Cost in cents (if known) */
  costCents?: number;
  /** Additional metadata */
  metadata?: Record<string, string>;
}

export interface CheckParams {
  /** Customer ID to check */
  customerId: string;
  /** Feature to check limits for */
  feature?: string;
  /** Estimated tokens for this request */
  estimatedTokens?: number;
}

export interface CheckResult {
  /** Whether the request is allowed */
  allowed: boolean;
  /** Reason if not allowed */
  reason?: string;
  /** Current usage stats */
  usage?: {
    tokens: number;
    limit?: number;
    spendCents: number;
    spendLimitCents?: number;
  };
  /** URL for upgrade (if configured) */
  upgradeUrl?: string;
}

export interface InvoiceParams {
  /** Customer ID */
  customerId: string;
  /** Billing period (YYYY-MM format) */
  period: string;
}

export interface InvoiceLineItem {
  /** Feature name */
  feature: string;
  /** Model used */
  model?: string;
  /** Total tokens */
  tokens: number;
  /** Amount in dollars */
  amount: number;
}

export interface Invoice {
  /** Invoice line items */
  lineItems: InvoiceLineItem[];
  /** Total amount in dollars */
  total: number;
  /** Billing period */
  period: string;
  /** Customer ID */
  customerId: string;
  /** Stripe usage record ID (if synced) */
  stripeUsageRecordId?: string;
}

export interface UsageParams {
  /** Customer ID */
  customerId: string;
  /** Start date */
  startDate?: Date;
  /** End date */
  endDate?: Date;
}

export interface UsageRecord {
  /** Date */
  date: string;
  /** Feature */
  feature?: string;
  /** Model */
  model?: string;
  /** Input tokens */
  tokensIn: number;
  /** Output tokens */
  tokensOut: number;
  /** Total tokens */
  tokensTotal: number;
  /** Cost in cents */
  costCents: number;
  /** Request count */
  requests: number;
}

export interface UsageResponse {
  /** Usage records */
  records: UsageRecord[];
  /** Summary */
  summary: {
    totalTokensIn: number;
    totalTokensOut: number;
    totalTokens: number;
    totalCostCents: number;
    totalRequests: number;
  };
}
