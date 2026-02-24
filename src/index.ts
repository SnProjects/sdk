/**
 * @usequota/sdk - Usage-based billing for AI features
 *
 * @example
 * ```ts
 * import { Quota } from '@usequota/sdk';
 *
 * const quota = new Quota({ apiKey: process.env.QUOTA_KEY });
 *
 * // Track usage
 * await quota.track({
 *   customerId: 'cus_abc123',
 *   feature: 'ai-summarization',
 *   model: 'gpt-4o-mini',
 *   tokens: { input: 150, output: 89 }
 * });
 *
 * // Check limits before expensive calls
 * const allowed = await quota.check({
 *   customerId: 'cus_abc123',
 *   feature: 'ai-summarization',
 *   estimatedTokens: 500
 * });
 *
 * if (!allowed.permitted) {
 *   return res.status(429).json({
 *     error: 'Usage limit reached',
 *     upgradeUrl: allowed.upgradeUrl
 *   });
 * }
 *
 * // Get invoice
 * const invoice = await quota.billing.getInvoice({
 *   customerId: 'cus_abc123',
 *   period: '2025-01'
 * });
 * ```
 */

export { Quota } from "./client";
export { QuotaBilling } from "./billing";
export { createQuotaAISDKTelemetryMiddleware } from "./ai-sdk-telemetry";
export type {
  QuotaConfig,
  TrackParams,
  CheckParams,
  CheckResult,
  InvoiceParams,
  Invoice,
  InvoiceLineItem,
  UsageParams,
  UsageResponse,
  UsageRecord,
} from "./types";
export type {
  QuotaAISDKTelemetryOptions,
  QuotaAISDKTelemetryEvent,
} from "./ai-sdk-telemetry";
