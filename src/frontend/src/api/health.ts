export async function isServerOnline(signal: AbortSignal): Promise<boolean> {
  const response = await fetch('/api/health', { signal, cache: 'no-store' })
  return response.ok && (await response.json()).status === 'ok'
}
