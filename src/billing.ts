/**
 * Quota Billing API
 */

import type { Invoice, InvoiceParams, UsageParams, UsageResponse } from './types';

export class QuotaBilling {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, baseUrl: string) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  /**
   * Get invoice for a customer and billing period
   */
  async getInvoice(params: InvoiceParams): Promise<Invoice> {
    const response = await fetch(`${this.baseUrl}/sdk/invoice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `Failed to get invoice: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Get usage records for a customer
   */
  async getUsage(params: UsageParams): Promise<UsageResponse> {
    const body: Record<string, unknown> = {
      customerId: params.customerId,
    };

    if (params.startDate) {
      body.startDate = params.startDate.toISOString();
    }
    if (params.endDate) {
      body.endDate = params.endDate.toISOString();
    }

    const response = await fetch(`${this.baseUrl}/sdk/usage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `Failed to get usage: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Sync usage to Stripe as usage records
   */
  async syncToStripe(params: {
    customerId: string;
    stripeCustomerId: string;
    period: string;
  }): Promise<{ success: boolean; stripeUsageRecordId?: string }> {
    const response = await fetch(`${this.baseUrl}/sdk/stripe-sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `Failed to sync to Stripe: ${response.status}`);
    }

    return response.json();
  }
}
