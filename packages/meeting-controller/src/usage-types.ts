/** The operations metered by the meeting workspace. */
export const usageKinds = ['chat', 'assist', 'summary', 'correction', 'recognition', 'refine', 'tool'] as const
export type UsageKind = typeof usageKinds[number]

/** Monetary amounts in each provider's billing currency, before discounts. */
export interface UsageAmounts {
  usd: number
  cny: number
}

/** Usage for one operation or a sum of operations. */
export interface UsageTotal extends UsageAmounts {
  calls: number
  unpriced: number
  pending: number
  inputTokens: number
  outputTokens: number
  audioMs: number
}

export interface UsageBreakdown extends UsageTotal {
  kind: UsageKind
}

export interface MeetingUsageReport {
  current: UsageTotal | null
  overall: UsageTotal
  breakdown: UsageBreakdown[]
  overallBreakdown: UsageBreakdown[]
  incomplete: boolean
}
