import React, { useEffect, useState } from 'react'
import type { MeetingUsageReport, UsageBreakdown, UsageTotal } from '../../packages/meeting-controller/src/usage-types.ts'

export const zhUsage = {
  usageTitle: '用量与费用', usageCurrent: '本次会议', usageOverall: '会议模式累计',
  usageEstimate: '按公开费率估算 · 自启用统计起',
  usageDetails: '公开费率估算。DeepSeek 按高峰费率，语音按所选服务的标准费率。优惠、赠送额度和服务商账单可能不同。',
  usagePending: '进行中 {count} 次', usageUnpriced: '{count} 次费用未知',
  usageUnavailable: '暂时无法读取用量', usageLoading: '正在读取用量…',
  usageIncomplete: '部分用量记录无法读取或保存。', usageEmpty: '当前还没有 API 或工具调用。',
  usageCalls: '{count} 次', usageTokens: '输入 {input} · 输出 {output} tokens', usageTime: '{minutes} 分 {seconds} 秒',
  usage_chat: '对话与子任务', usage_assist: '协助', usage_summary: '总结',
  usage_correction: '转写文本校正', usage_recognition: '实时识别', usage_refine: '录音校准', usage_tool: '工具调用',
}
export const enUsage: typeof zhUsage = {
  usageTitle: 'Usage and cost', usageCurrent: 'This meeting', usageOverall: 'Meeting mode total',
  usageEstimate: 'List price estimate · since metering began',
  usageDetails: 'Estimates use published rates. DeepSeek uses peak rates and speech uses standard rates. Discounts, credits and provider bills may differ.',
  usagePending: '{count} in progress', usageUnpriced: '{count} with unknown costs',
  usageUnavailable: 'Usage is temporarily unavailable', usageLoading: 'Loading usage…',
  usageIncomplete: 'Some usage could not be read or saved.', usageEmpty: 'No API or tool usage recorded yet.',
  usageCalls: '{count} calls', usageTokens: '{input} input · {output} output tokens', usageTime: '{minutes} min {seconds} sec',
  usage_chat: 'Chat and subtasks', usage_assist: 'Assist', usage_summary: 'Summary',
  usage_correction: 'Transcript correction', usage_recognition: 'Live recognition', usage_refine: 'Recording calibration', usage_tool: 'Tool calls',
}

type Translate = (key: keyof typeof zhUsage, values?: Record<string, string | number>) => string
type ReadUsage = (id: string | null) => Promise<MeetingUsageReport>

export function useMeetingUsage(read: ReadUsage, id: string | null, active: boolean) {
  const [state, setState] = useState<{ id: string | null; report?: MeetingUsageReport; failed?: boolean }>()
  useEffect(() => {
    if (!active) return
    let done = false
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const report = await read(id)
        if (!done) setState({ id, report })
      } catch {
        if (!done) setState(prior => ({ id, report: prior?.id === id ? prior.report : undefined, failed: true }))
      } finally {
        if (!done) timer = setTimeout(refresh, 2500)
      }
    }
    void refresh()
    return () => { done = true; clearTimeout(timer) }
  }, [read, id, active])
  return state?.id === id ? state : undefined
}

function money(usage: UsageTotal) {
  const format = (amount: number, symbol: string) => amount > 0 && amount < 0.0001
    ? `<${symbol}0.0001`
    : symbol + new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(amount)
  const known = [
    ...usage.cny > 0 ? [format(usage.cny, '¥')] : [],
    ...usage.usd > 0 ? [format(usage.usd, 'US$')] : [],
  ]
  if (known.length > 0) return known.join(' · ')
  if (usage.unpriced || usage.pending) return '—'
  return '¥0.00'
}

function Cost({ total, t }: { total: UsageTotal | null | undefined; t: Translate }) {
  return <div className="meeting-usage-cost">
    <strong>{total ? money(total) : '—'}</strong>
    {total !== null && total !== undefined && (total.unpriced > 0 || total.pending > 0) && <small>
      {[
        ...total.unpriced > 0 ? [t('usageUnpriced', { count: total.unpriced })] : [],
        ...total.pending > 0 ? [t('usagePending', { count: total.pending })] : [],
      ].join(' · ')}
    </small>}
  </div>
}

function Breakdown({ title, total, rows, t }: { title: string; total: UsageTotal; rows: UsageBreakdown[]; t: Translate }) {
  return <details className="meeting-usage-breakdown">
    <summary>{title} · {t('usageCalls', { count: total.calls })}</summary>
    <dl>{rows.map(row => {
      const seconds = Math.round(row.audioMs / 1000)
      return <div key={row.kind}>
        <dt>{t(`usage_${row.kind}`)}<small>{[
          t('usageCalls', { count: row.calls }),
          ...row.kind === 'recognition' || row.kind === 'refine' ? [t('usageTime', { minutes: Math.floor(seconds / 60), seconds: seconds % 60 })] : [],
          ...row.inputTokens || row.outputTokens ? [t('usageTokens', { input: row.inputTokens.toLocaleString(), output: row.outputTokens.toLocaleString() })] : [],
        ].join(' · ')}</small></dt>
        <dd><Cost total={row} t={t}/></dd>
      </div>
    })}</dl>
  </details>
}

export function UsageView({ state, detail, t }: { state: ReturnType<typeof useMeetingUsage>; detail?: boolean; t: Translate }) {
  const report = state?.report
  const notes = state?.failed ? t('usageUnavailable') : report?.incomplete ? t('usageIncomplete') : undefined
  return <section className="meeting-usage" data-detail={detail === true} aria-label={t('usageTitle')}>
    <div className="meeting-usage-title">
      <strong>{t('usageTitle')}</strong>
      <span title={t('usageDetails')}>{t('usageEstimate')}</span>
    </div>
    <dl className="meeting-usage-totals">
      <div><dt>{t('usageCurrent')}</dt><dd><Cost total={report?.current} t={t}/></dd></div>
      <div><dt>{t('usageOverall')}</dt><dd><Cost total={report?.overall} t={t}/></dd></div>
    </dl>
    {notes !== undefined && <p role="status">{notes}</p>}
    {report === undefined && !state?.failed && <p role="status">{t('usageLoading')}</p>}
    {detail && report && report.breakdown.length === 0 && <p>{t('usageEmpty')}</p>}
    {detail && report?.current && report.breakdown.length > 0 &&
      <Breakdown title={t('usageCurrent')} total={report.current} rows={report.breakdown} t={t}/>}
    {detail && report && report.overallBreakdown.length > 0 &&
      <Breakdown title={t('usageOverall')} total={report.overall} rows={report.overallBreakdown} t={t}/>}
  </section>
}
