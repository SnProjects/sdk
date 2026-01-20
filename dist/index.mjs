// src/billing.ts
var QuotaBilling = class {
  constructor(apiKey, baseUrl) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }
  /**
   * Get invoice for a customer and billing period
   */
  async getInvoice(params) {
    const response = await fetch(`${this.baseUrl}/sdk/invoice`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(params)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `Failed to get invoice: ${response.status}`);
    }
    return response.json();
  }
  /**
   * Get usage records for a customer
   */
  async getUsage(params) {
    const body = {
      customerId: params.customerId
    };
    if (params.startDate) {
      body.startDate = params.startDate.toISOString();
    }
    if (params.endDate) {
      body.endDate = params.endDate.toISOString();
    }
    const response = await fetch(`${this.baseUrl}/sdk/usage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `Failed to get usage: ${response.status}`);
    }
    return response.json();
  }
  /**
   * Sync usage to Stripe as usage records
   */
  async syncToStripe(params) {
    const response = await fetch(`${this.baseUrl}/sdk/stripe-sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(params)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `Failed to sync to Stripe: ${response.status}`);
    }
    return response.json();
  }
};

// src/client.ts
var DEFAULT_BASE_URL = "https://api.usequota.dev";
var Quota = class {
  constructor(config) {
    if (!config.apiKey) {
      throw new Error("Quota API key is required");
    }
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || DEFAULT_BASE_URL;
    this.billing = new QuotaBilling(this.apiKey, this.baseUrl);
  }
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
  async track(params) {
    const response = await fetch(`${this.baseUrl}/sdk/track`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        customerId: params.customerId,
        feature: params.feature,
        model: params.model,
        tokensIn: params.tokens?.input ?? 0,
        tokensOut: params.tokens?.output ?? 0,
        costCents: params.costCents,
        metadata: params.metadata
      })
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `Failed to track usage: ${response.status}`);
    }
  }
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
  async check(params) {
    const response = await fetch(`${this.baseUrl}/sdk/check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        customerId: params.customerId,
        feature: params.feature,
        estimatedTokens: params.estimatedTokens
      })
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `Failed to check limits: ${response.status}`);
    }
    return response.json();
  }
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
  async getOrCreateCustomer(params) {
    const response = await fetch(`${this.baseUrl}/sdk/customer`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(params)
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || `Failed to get/create customer: ${response.status}`);
    }
    return response.json();
  }
};
export {
  Quota,
  QuotaBilling
};
