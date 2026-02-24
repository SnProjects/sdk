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

import type { LanguageModelMiddleware } from "ai";

type Primitive = string | number | boolean;
type TelemetryMetadataValue = Primitive | Array<Primitive | null | undefined>;

export interface QuotaAISDKTelemetryEvent {
  requestId: string;
  operation: "generate" | "stream";
  providerId?: string;
  modelId?: string;
  startedAt: number;
  latencyMs?: number;
  error?: unknown;
}

export interface QuotaAISDKTelemetryOptions {
  functionId?: string;
  tracer?: unknown;
  recordInputs?: boolean;
  recordOutputs?: boolean;
  metadata?: Record<string, TelemetryMetadataValue>;

  // Quota correlation context
  customerId?: string;
  tags?: Record<string, string>;
  orgId?: string;

  // Whether to inject Quota proxy/correlation headers into provider calls.
  injectHeaders?: boolean;

  // Custom request ID generator for end-to-end correlation.
  createRequestId?: () => string;

  onStart?: (event: QuotaAISDKTelemetryEvent) => void | Promise<void>;
  onFinish?: (
    event: QuotaAISDKTelemetryEvent & { latencyMs: number },
  ) => void | Promise<void>;
  onError?: (
    event: QuotaAISDKTelemetryEvent & { latencyMs: number; error: unknown },
  ) => void | Promise<void>;
}

function defaultRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `qai_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function serializeTags(tags?: Record<string, string>): string | undefined {
  if (!tags) return undefined;
  const pairs = Object.entries(tags)
    .filter(([k, v]) => k && v != null && v !== "")
    .map(([k, v]) => `${k}=${v}`);
  return pairs.length > 0 ? pairs.join(",") : undefined;
}

function withHeaderObject(headers: unknown): Record<string, string> {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

function mergeTelemetry(
  existing: any,
  options: QuotaAISDKTelemetryOptions,
  requestId: string,
): any {
  const metadata: Record<string, TelemetryMetadataValue> = {
    ...(existing?.metadata ?? {}),
    ...(options.metadata ?? {}),
    quotaRequestId: requestId,
  };
  if (options.customerId) metadata.quotaCustomerId = options.customerId;
  if (options.orgId) metadata.quotaOrgId = options.orgId;
  if (options.tags)
    metadata.quotaTags = Object.entries(options.tags).map(
      ([k, v]) => `${k}:${v}`,
    );

  return {
    ...(existing ?? {}),
    isEnabled: existing?.isEnabled ?? true,
    recordInputs: existing?.recordInputs ?? options.recordInputs,
    recordOutputs: existing?.recordOutputs ?? options.recordOutputs,
    functionId: existing?.functionId ?? options.functionId,
    tracer: existing?.tracer ?? options.tracer,
    metadata,
  };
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
export function createQuotaAISDKTelemetryMiddleware(
  options: QuotaAISDKTelemetryOptions = {},
): LanguageModelMiddleware {
  const createRequestId = options.createRequestId ?? defaultRequestId;

  return {
    specificationVersion: "v3",
    async transformParams({ type, params, model }) {
      const requestId = createRequestId();
      const next: any = { ...(params as any) };

      // Expose correlation ID to wrapGenerate/wrapStream via params.
      next.providerOptions = {
        ...(next.providerOptions ?? {}),
        quota: {
          ...((next.providerOptions?.quota as Record<string, unknown>) ?? {}),
          requestId,
        },
      };

      next.experimental_telemetry = mergeTelemetry(
        next.experimental_telemetry,
        options,
        requestId,
      );

      if (options.injectHeaders !== false) {
        const headers = withHeaderObject(next.headers);
        headers["x-request-id"] = headers["x-request-id"] ?? requestId;
        if (options.customerId && !headers["x-quota-customer"]) {
          headers["x-quota-customer"] = options.customerId;
        }
        const serializedTags = serializeTags(options.tags);
        if (serializedTags && !headers["x-quota-tag"]) {
          headers["x-quota-tag"] = serializedTags;
        }
        next.headers = headers;
      }

      if (options.onStart) {
        await options.onStart({
          requestId,
          operation: type,
          startedAt: Date.now(),
          providerId: (model as any)?.provider,
          modelId: (model as any)?.modelId,
        });
      }

      return next;
    },
    async wrapGenerate({ doGenerate, params, model }) {
      const startedAt = Date.now();
      const requestId =
        ((params as any)?.providerOptions?.quota?.requestId as
          | string
          | undefined) ?? createRequestId();
      try {
        const result = await doGenerate();
        const latencyMs = Date.now() - startedAt;
        await options.onFinish?.({
          requestId,
          operation: "generate",
          startedAt,
          latencyMs,
          providerId: (model as any)?.provider,
          modelId: (model as any)?.modelId,
        });
        return result;
      } catch (error) {
        const latencyMs = Date.now() - startedAt;
        await options.onError?.({
          requestId,
          operation: "generate",
          startedAt,
          latencyMs,
          error,
          providerId: (model as any)?.provider,
          modelId: (model as any)?.modelId,
        });
        throw error;
      }
    },
    async wrapStream({ doStream, params, model }) {
      const startedAt = Date.now();
      const requestId =
        ((params as any)?.providerOptions?.quota?.requestId as
          | string
          | undefined) ?? createRequestId();
      try {
        const result = await doStream();
        const latencyMs = Date.now() - startedAt;
        // This is "stream opened" latency. Completion metrics come from AI SDK telemetry spans.
        await options.onFinish?.({
          requestId,
          operation: "stream",
          startedAt,
          latencyMs,
          providerId: (model as any)?.provider,
          modelId: (model as any)?.modelId,
        });
        return result;
      } catch (error) {
        const latencyMs = Date.now() - startedAt;
        await options.onError?.({
          requestId,
          operation: "stream",
          startedAt,
          latencyMs,
          error,
          providerId: (model as any)?.provider,
          modelId: (model as any)?.modelId,
        });
        throw error;
      }
    },
  };
}
