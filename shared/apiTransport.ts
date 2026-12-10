/**
 * Transport API bersama untuk reader dan admin.
 * Kebijakan fallback tetap ditentukan tiap aplikasi lewat callback.
 */
type RequestOptions = RequestInit & { timeoutMs?: number };
type TransportError = Error & {
  network?: boolean;
  timeout?: boolean;
  status?: number;
};

const isTransportError = (error: unknown): error is TransportError =>
  error instanceof Error;

export const createApiTransport = ({
  fallbackOrigin,
  timeoutMs,
  canUseFallback,
}: {
  fallbackOrigin: string;
  timeoutMs: number;
  canUseFallback: (path: string) => boolean;
}) => {
  const offlineError = () => {
    const error = new Error('Server tidak dapat dihubungi.') as TransportError;
    error.network = true;
    return error;
  };

  const timeoutError = () => {
    const error = new Error('Server tidak membalas dalam batas waktu.') as TransportError;
    error.network = true;
    error.timeout = true;
    return error;
  };

  const fetchWithTimeout = async (url: string, options: RequestOptions = {}) => {
    const { timeoutMs: requestTimeoutMs, ...rest } = options;
    if (rest.signal) return fetch(url, rest);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), requestTimeoutMs || timeoutMs);
    try {
      return await fetch(url, { ...rest, signal: controller.signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw timeoutError();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };

  const apiRequest = async (path: string, options: RequestOptions = {}) => {
    try {
      return await fetchWithTimeout(path, options);
    } catch (error) {
      if (isTransportError(error) && error.timeout) throw error;
      if (!canUseFallback(path)) throw offlineError();

      try {
        return await fetchWithTimeout(`${fallbackOrigin}${path}`, options);
      } catch (fallbackError) {
        if (isTransportError(fallbackError) && fallbackError.timeout) throw fallbackError;
        throw offlineError();
      }
    }
  };

  const apiJson = async (path: string, options: RequestOptions = {}) => {
    const response = await apiRequest(path, options);
    const payload: unknown = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message =
        typeof payload === 'object' &&
        payload !== null &&
        'message' in payload &&
        typeof payload.message === 'string'
          ? payload.message
          : 'Permintaan ke server gagal.';
      const error = new Error(message) as TransportError;
      error.status = response.status;
      throw error;
    }
    return payload;
  };

  const apiJsonSend = (
    path: string,
    body: unknown,
    { method = 'POST', headers, ...rest }: RequestOptions = {},
  ) =>
    apiJson(path, {
      ...rest,
      method,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  return { apiRequest, apiJson, apiJsonSend };
};

export const readableError = (error: unknown) => {
  const transportError = isTransportError(error) ? error : null;
  if (transportError?.timeout) return 'Server tidak membalas tepat waktu. Coba lagi.';
  if (transportError?.network) return 'Server tidak dapat dihubungi.';
  if (transportError?.status === 503 || transportError?.status === 500)
    return 'Server menolak permintaan (basis data mungkin mati).';
  return transportError?.message || 'Data gagal dimuat.';
};
