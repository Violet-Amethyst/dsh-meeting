import type { CloudSpeechId } from './catalog.ts'

// https://help.aliyun.com/zh/model-studio/fun-asr-client-events
// https://help.aliyun.com/zh/model-studio/newly-released-models
const bailian = 'auto zh en ja ko vi th id ms tl hi ar fr de es pt ru it nl sv da fi no el pl cs hu ro bg hr sk'.split(' ')

// https://cloud.tencent.com/document/api/1093/48982
// https://cloud.tencent.com/document/product/1093/52097
export const tencentEngines = new Map(
  'zh en yue ko ja th id vi ms fil pt tr ar es hi fr de'.split(' ').map(code => [code, `16k_${code}`]),
)
const tencent = ['auto', ...tencentEngines.keys()]

export const cloudLanguages: Record<CloudSpeechId, { languages: readonly string[]; fileLanguages: readonly string[] }> = {
  // https://ai.youdao.com/DOCSIRMA/html/tts/api/dmxssyysb/
  // https://ai.youdao.com/DOCSIRMA/html/tts/api/cyyzx/index.html
  youdao: { languages: ['auto', 'en', 'zh', 'ja'], fileLanguages: ['auto', 'en', 'zh', 'ja', 'ko', 'yue', 'es', 'pt', 'fr', 'de'] },
  bailian: { languages: bailian, fileLanguages: bailian },
  tencent: { languages: tencent, fileLanguages: tencent },
  // This Realtime endpoint auto-detects Chinese and English and has no language hint.
  // https://docs.volcengine.com/docs/doubao-voice/realtime-voice-access-guide?lang=zh
  doubao: { languages: ['auto'], fileLanguages: ['auto', 'en', 'zh'] },
}
