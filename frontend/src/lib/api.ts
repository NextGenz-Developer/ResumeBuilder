const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim()
const API_BASE_URL = configuredApiBaseUrl?.replace(/\/$/, '') || (import.meta.env.PROD ? '' : 'http://localhost:8000')

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
  timeoutMs = 30000,
): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...options.headers,
      },
    })
    if (!response.ok) {
      let detail = `Request failed (${response.status})`
      try {
        const payload = await response.json()
        if (typeof payload.detail === 'string') detail = payload.detail
      } catch {
        // Keep the status-based fallback for non-JSON error responses.
      }
      throw new Error(detail)
    }
    if (response.status === 204) return undefined as T
    return await response.json() as T
  } finally {
    window.clearTimeout(timeout)
  }
}

export { API_BASE_URL }
