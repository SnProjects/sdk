import { LanguageModelMiddleware } from 'ai';

/**
 * Quota SDK Types
 */
interface QuotaConfig {
    /** Your Quota API key */
    apiKey: string;
    /** API base URL (defaults to https://api.usequota.dev) */
    baseUrl?: string;
}
interface TrackParams {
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
interface CheckParams {
    /** Customer ID to check */
    customerId: string;
    /** Feature to check limits for */
    feature?: string;
    /** Estimated tokens for this request */
    estimatedTokens?: number;
}
interface CheckResult {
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
interface InvoiceParams {
    /** Customer ID */
    customerId: string;
    /** Billing period (YYYY-MM format) */
    period: string;
}
interface InvoiceLineItem {
    /** Feature name */
    feature: string;
    /** Model used */
    model?: string;
    /** Total tokens */
    tokens: number;
    /** Amount in dollars */
    amount: number;
}
interface Invoice {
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
interface UsageParams {
    /** Customer ID */
    customerId: string;
    /** Start date */
    startDate?: Date;
    /** End date */
    endDate?: Date;
}
interface UsageRecord {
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
interface UsageResponse {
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

/**
 * Quota Billing API
 */

declare class QuotaBilling {
    private apiKey;
    private baseUrl;
    constructor(apiKey: string, baseUrl: string);
    /**
     * Get invoice for a customer and billing period
     */
    getInvoice(params: InvoiceParams): Promise<Invoice>;
    /**
     * Get usage records for a customer
     */
    getUsage(params: UsageParams): Promise<UsageResponse>;
    /**
     * Sync usage to Stripe as usage records
     */
    syncToStripe(params: {
        customerId: string;
        stripeCustomerId: string;
        period: string;
    }): Promise<{
        success: boolean;
        stripeUsageRecordId?: string;
    }>;
}

/**
 * Quota SDK Client
 */

declare class Quota {
    private apiKey;
    private baseUrl;
    /** Billing API */
    billing: QuotaBilling;
    constructor(config: QuotaConfig);
    /**
     * Track usage for a customer
     *
     * @example
     * ```ts
     * await quota.track({
     *   customerId: 'cus_abc123',
     *   feature: 'ai-summarization',
     *   model: 'gpt-4o-mini',
     *   tokens: { input: 150, output: 89 }
     * });
     * ```
     */
    track(params: TrackParams): Promise<void>;
    /**
     * Check if a customer has quota remaining
     *
     * @example
     * ```ts
     * const result = await quota.check({
     *   customerId: 'cus_abc123',
     *   feature: 'ai-summarization',
     *   estimatedTokens: 500
     * });
     *
     * if (!result.allowed) {
     *   return res.status(429).json({
     *     error: 'Usage limit reached',
     *     upgradeUrl: result.upgradeUrl
     *   });
     * }
     * ```
     */
    check(params: CheckParams): Promise<CheckResult>;
    /**
     * Get or create a customer record
     *
     * @example
     * ```ts
     * const customer = await quota.getOrCreateCustomer({
     *   externalId: 'user_123',
     *   name: 'John Doe',
     *   email: 'john@example.com'
     * });
     * ```
     */
    getOrCreateCustomer(params: {
        externalId: string;
        name?: string;
        email?: string;
    }): Promise<{
        id: string;
        status: string;
    }>;
}

/**
 * AI SDK middleware for Quota correlation + telemetry enablement.
 *
 * This middleware does 3 things:
 * 1. Enables `experimental_telemetry` by default (OpenTelemetry spans in AI SDK)
 * 2. Injects correlation metadata (request ID, tenant/customer context)
 * 3. Optionally injects proxy headers so proxy + app spans can be correlated
 *
 * Works with AI SDK language model middleware (`LanguageModelV3Middleware`).
 */

type Primitive = string | number | boolean;
type TelemetryMetadataValue = Primitive | Array<Primitive | null | undefined>;
interface QuotaAISDKTelemetryEvent {
    requestId: string;
    operation: "generate" | "stream";
    providerId?: string;
    modelId?: string;
    startedAt: number;
    latencyMs?: number;
    error?: unknown;
}
interface QuotaAISDKTelemetryOptions {
    functionId?: string;
    tracer?: unknown;
    recordInputs?: boolean;
    recordOutputs?: boolean;
    metadata?: Record<string, TelemetryMetadataValue>;
    customerId?: string;
    tags?: Record<string, string>;
    orgId?: string;
    injectHeaders?: boolean;
    createRequestId?: () => string;
    onStart?: (event: QuotaAISDKTelemetryEvent) => void | Promise<void>;
    onFinish?: (event: QuotaAISDKTelemetryEvent & {
        latencyMs: number;
    }) => void | Promise<void>;
    onError?: (event: QuotaAISDKTelemetryEvent & {
        latencyMs: number;
        error: unknown;
    }) => void | Promise<void>;
}
/**
 * Create AI SDK language-model middleware that enables telemetry and Quota correlation.
 *
 * Usage:
 * ```ts
 * import { wrapLanguageModel } from "ai";
 * import { createQuotaAISDKTelemetryMiddleware } from "@quotadev/sdk";
 *
 * const model = wrapLanguageModel({
 *   model: openai("gpt-4o"),
 *   middleware: createQuotaAISDKTelemetryMiddleware({
 *     functionId: "chat.reply",
 *     customerId: "cus_123",
 *     tags: { feature: "chat" },
 *   }),
 * });
 * ```
 */
declare function createQuotaAISDKTelemetryMiddleware(options?: QuotaAISDKTelemetryOptions): LanguageModelMiddleware;

export { type CheckParams, type CheckResult, type Invoice, type InvoiceLineItem, type InvoiceParams, Quota, type QuotaAISDKTelemetryEvent, type QuotaAISDKTelemetryOptions, QuotaBilling, type QuotaConfig, type TrackParams, type UsageParams, type UsageRecord, type UsageResponse, createQuotaAISDKTelemetryMiddleware };
