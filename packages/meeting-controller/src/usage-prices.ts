import type { TokenUsage } from '@deepseek-ai/dsh-llm/types'
import type { UsageAmounts } from './usage-types.ts'

// Public on-demand rates checked on 2026-11-30. Account discounts and credits are not available here.
// https://api-docs.deepseek.com/quick_start/pricing/
const deepSeekRates = new Map([
  ['deepseek-flash', [0.3, 0.006, 1.2]],
  ['deepseek-v4-flash', [0.3, 0.006, 1.2]],
  ['deepseek-v4-flash-vision-exp', [0.3, 0.006, 1.2]],
  ['deepseek-v4-pro', [1.32, 0.044, 3.96]],
])

/** Estimate the official DeepSeek route using its published peak rates. */
export function modelPrice(provider: string, model: string, usage: TokenUsage): UsageAmounts | undefined {
  if (provider !== 'deepseek-official' && provider !== 'deepseek') return undefined
  const rates = deepSeekRates.get(model)
  if (rates === undefined) return undefined
  const cached = usage.cacheReadTokens
  if (cached === undefined && usage.totalTokens !== usage.inputTokens + usage.outputTokens + (usage.cacheWriteTokens ?? 0)) return undefined
  const [input, read, output] = rates
  return { usd: ((usage.inputTokens + (usage.cacheWriteTokens ?? 0)) * input + (cached ?? 0) * read + usage.outputTokens * output) / 1_000_000, cny: 0 }
}

// xAI: https://docs.x.ai/developers/models/speech-to-text
// AssemblyAI default products: https://www.assemblyai.com/pricing and
// https://www.assemblyai.com/blog/streaming-speaker-diarization
// Youdao: https://ai.youdao.com/DOCSIRMA/html/tts/price/ssyysb/index.html and
// https://ai.youdao.com/DOCSIRMA/html/tts/price/cyyzx/index.html
// Bailian: https://help.aliyun.com/zh/model-studio/model-pricing
// Tencent: https://cloud.tencent.com/document/product/1093/35686
// Doubao: https://docs.volcengine.com/docs/doubao-voice/billing-instructions?lang=zh
const speechRates = new Map<string, {currency: keyof UsageAmounts; live: number; file: number}>([
  ['xai', { currency: 'usd', live: 0.20, file: 0.10 }],
  ['assemblyai', { currency: 'usd', live: 0.45, file: 0.23 }],
  ['youdao', { currency: 'cny', live: 3, file: 2 }],
  ['bailian', { currency: 'cny', live: 0.00033 * 3600, file: 0.00022 * 3600 }],
  ['tencent', { currency: 'cny', live: 3.20, file: 3.10 }],
  ['doubao', { currency: 'cny', live: 1, file: 4.50 }],
])

/** Estimate one transcription job from the duration that its product bills. */
export function speechPrice(provider: string, kind: 'recognition' | 'refine', ms: number, diarize: boolean, hasKeyterms: boolean): UsageAmounts | undefined {
  const rate = speechRates.get(provider)
  if (rate === undefined) return undefined
  let perHour = kind === 'recognition' ? rate.live : rate.file
  if (provider === 'assemblyai') {
    if (kind === 'recognition' && diarize) perHour += 0.12
    if (kind === 'refine' && hasKeyterms) perHour += 0.05
  }
  return { usd: 0, cny: 0, [rate.currency]: ms * perHour / 3_600_000 }
}
