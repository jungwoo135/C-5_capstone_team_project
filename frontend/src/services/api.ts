
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');

export function requireSecureApi() {
  if (!API_BASE_URL?.startsWith('https://')) {
    throw new ApiError('로그인이 필요한 기능을 사용하려면 HTTPS 서버 주소를 설정해 주세요.');
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public detail?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function resolveUploadedImageUri(uri?: string | null) {
  const value = uri?.trim();
  if (!value?.startsWith('/api/files/')) return value;
  if (!API_BASE_URL) return undefined;
  try {
    return new URL(value, API_BASE_URL).href;
  } catch {
    return undefined;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  { skipBody = false, timeoutMs = 10000, ...options }: RequestInit & { skipBody?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(
      'API 서버 주소가 설정되지 않았습니다.'
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(
      `${API_BASE_URL}/${endpoint.replace(/^\/+/, '')}`,
      {
        ...options,
        headers: {
          Accept: 'application/json',
          ...(options.body && !(options.body instanceof FormData)
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...options.headers,
        },
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new ApiError(
        `API 요청 실패 (${response.status})`,
        response.status,
        typeof body?.detail === 'string' ? body.detail : undefined
      );
    }

    if (skipBody || response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (
      error instanceof Error &&
      error.name === 'AbortError'
    ) {
      throw new ApiError(
        '서버 응답 시간이 초과되었습니다.'
      );
    }

    throw new ApiError(
      error instanceof Error
        ? error.message
        : '알 수 없는 네트워크 오류'
    );
  } finally {
    clearTimeout(timeout);
  }
}
