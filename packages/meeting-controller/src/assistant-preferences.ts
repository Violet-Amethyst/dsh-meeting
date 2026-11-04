/** Only explicit communication requests in user-authored Chat can change reply style. */
import type { AssistantReplyPreferences } from './assistant-data.ts'

export const defaultReplyPreferences: AssistantReplyPreferences = {
  maxSentences: 4, maxWords: 65, simpleLanguage: true, tone: 'business', language: 'caller',
}

const numbers: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
const number = (value: string): number => {
  if (value.includes('十')) { const [tens, ones] = value.split('十'); return (numbers[tens] ?? 1) * 10 + (numbers[ones] ?? 0) }
  return numbers[value] ?? Number(value)
}

/** Parse supported style settings instead of promoting arbitrary Chat or document text to instructions. */
export function replyPreferencesFromChat(text: string, current = defaultReplyPreferences): AssistantReplyPreferences | undefined {
  // Quoted material and fenced attachments remain reference material.
  const request = text.replace(/```[\s\S]*?```/g, '').replace(/^>.*$/gm, '').trim()
  if (!/(?:回答|回复|应答|协助|辅助|answer|repl(?:y|ies)|respond|assist)/i.test(request)) return
  if (!/(?:请|用|使用|要求|希望|以后|接下来|风格|模式|please|use|keep|make|prefer|style|respond|answer)/i.test(request)) return
  const next = { ...current }
  let changed = false
  const set = <K extends keyof AssistantReplyPreferences>(key: K, value: AssistantReplyPreferences[K]): void => { next[key] = value; changed = true }
  const sentences = request.match(/([\d一二两三四五六七八九十]+)\s*(?:(?:到|至|[-–])\s*([\d一二两三四五六七八九十]+)\s*)?(?:句话|句|sentences?)/i)
  if (sentences) set('maxSentences', Math.max(1, Math.min(10, number(sentences[2] ?? sentences[1]))))
  const words = request.match(/(\d+)\s*(?:个?\s*(?:英文)?\s*(?:单词|词)|words?)/i)
  if (words) set('maxWords', Math.max(1, Math.min(500, Number(words[1]))))
  if (/(?:简单|简洁|简短|直白|短句|少用术语|不要.{0,5}专业|simple|plain|concise|short|easy.{0,12}(?:words|grammar)|basic.{0,12}(?:words|grammar))/i.test(request)) {
    set('simpleLanguage', true); set('tone', 'business')
    if (!words && !current.simpleLanguage) set('maxWords', 65)
    if (!sentences && !current.simpleLanguage) set('maxSentences', 4)
  } else if (/(?:详细|技术细节|专业术语|detailed|technical detail)/i.test(request)) {
    set('simpleLanguage', false); set('tone', 'technical')
    if (!words) set('maxWords', 180)
    if (!sentences) set('maxSentences', 8)
  }
  if (/(?:商务|商业|business|commercial)/i.test(request)) set('tone', 'business')
  if (/(?:用|使用|以|保持).{0,8}(?:英文|英语)|(?:in|use)\s+(?:simple\s+|plain\s+)?English/i.test(request)) set('language', 'English')
  else if (/(?:用|使用|以|保持).{0,8}(?:中文|汉语)|(?:in|use)\s+Chinese/i.test(request)) set('language', 'Chinese')
  else if (/(?:跟随|匹配).{0,8}(?:对方|提问).{0,6}语言|match.{0,12}(?:speaker|caller).{0,8}language/i.test(request)) set('language', 'caller')
  return changed ? next : undefined
}
