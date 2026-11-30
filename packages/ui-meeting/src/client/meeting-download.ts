export function requestDownload(url: string, fileName = ''): void {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  try { link.click() }
  finally { link.remove() }
}

/** Check the authenticated recording URL before asking the browser to download it. */
export async function saveRecording(url: string): Promise<void> {
  const head = await fetch(url, { method: 'HEAD' })
  if (!head.ok) throw new Error(`HTTP ${String(head.status)}`)
  requestDownload(url)
}
