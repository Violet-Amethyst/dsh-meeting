/** Client-safe setup metadata. Multi-field configurations are saved under one credential reference. */
export const cloudSpeech = {
  youdao: {
    label: '网易有道智云', fileLabel: '网易有道智云 · 长语音转写', ref: 'YOUDAO_ASR_CREDENTIALS',
    console: 'https://ai.youdao.com/console/',
    fields: [{ id: 'appId', label: 'App ID', secret: false }, { id: 'appSecret', label: 'App Secret', secret: true }],
  },
  bailian: {
    label: '阿里云百炼 · Fun-ASR', fileLabel: '阿里云百炼 · Fun-ASR-Flash', ref: 'BAILIAN_ASR_CREDENTIALS',
    console: 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key',
    fields: [{ id: 'workspaceId', label: 'Workspace ID（北京）', secret: false }, { id: 'apiKey', label: 'API Key', secret: true }],
  },
  tencent: {
    label: '腾讯云语音识别', fileLabel: '腾讯云 · 录音文件识别极速版', ref: 'TENCENT_ASR_CREDENTIALS',
    console: 'https://console.cloud.tencent.com/cam/capi',
    activate: 'https://console.cloud.tencent.com/asr',
    account: 'https://console.cloud.tencent.com/developer',
    fields: [{ id: 'appId', label: 'AppID', secret: false }, { id: 'secretId', label: 'SecretID', secret: false }, { id: 'secretKey', label: 'SecretKey', secret: true }],
  },
  doubao: {
    label: '豆包语音 · 火山引擎', fileLabel: '豆包语音 · 录音文件识别极速版', ref: 'VOLCENGINE_ASR_API_KEY',
    console: 'https://console.volcengine.com/speech/new/setting/apikeys?projectName=default',
    activate: 'https://console.volcengine.com/speech/new/setting/activate?projectName=default',
    fields: [{ id: 'apiKey', label: 'API Key', secret: true }],
  },
} as const

export type CloudSpeechId = keyof typeof cloudSpeech

export function cloudSpeechSetup(id: string) {
  return Object.hasOwn(cloudSpeech, id) ? cloudSpeech[id as CloudSpeechId] : undefined
}

/** Keep identifier fields safe for use in a fixed vendor hostname, path or signature. */
export function validCloudSpeechField(id: string, field: string, value: string): boolean {
  if (!value || /[\r\n]/u.test(value)) return false
  if (id === 'bailian' && field === 'workspaceId') return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(value)
  if (id === 'tencent' && field === 'appId') return /^\d+$/u.test(value)
  return true
}
