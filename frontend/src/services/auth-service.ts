import { ApiError, apiRequest, requireSecureApi } from './api';

export interface Credentials {
  email: string;
  password: string;
}

export interface SignupRegion {
  regionCode: string;
  regionName: string;
}

interface SignupRequest extends Credentials, SignupRegion {
  nickname: string;
}

type LoginRequest = Credentials | { nickname: string; password: string };

export interface AuthUser {
  userId: number;
  email: string;
  nickname: string;
  trustScore?: number;
  regionCode?: string;
  regionName?: string;
}

interface AuthResponse {
  user: AuthUser;
}

export function isSignupEmail(email: string) {
  return email.length <= 255 && /^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(email);
}

export function isLegalDongCode(code: string) {
  return /^[0-9]{10}$/.test(code);
}

function postAuth(endpoint: 'signup' | 'login', data: LoginRequest | SignupRequest) {
  requireSecureApi();
  return apiRequest<AuthResponse>(`/api/auth/${endpoint}`, {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify(data),
  });
}

export function signupWithEmail(data: SignupRequest) {
  if (!isLegalDongCode(data.regionCode) || !data.regionName.trim()) {
    throw new ApiError('동네 이름과 10자리 법정동코드를 확인해 주세요.');
  }
  return postAuth('signup', data);
}

export function loginWithIdentifier(identifier: string, password: string) {
  const name = identifier.trim();
  const data = isSignupEmail(name) ? { email: name, password } : { nickname: name, password };
  return postAuth('login', data);
}

export function getCurrentUser() {
  requireSecureApi();
  return apiRequest<AuthResponse>('/api/auth/me', { credentials: 'include' });
}

export function logout() {
  requireSecureApi();
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    skipBody: true,
  });
}

export function authErrorMessage(error: unknown) {
  if (error instanceof ApiError) return error.detail ?? error.message;
  return '요청을 완료하지 못했어요. 다시 시도해 주세요.';
}
