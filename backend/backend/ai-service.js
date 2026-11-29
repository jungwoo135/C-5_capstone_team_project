import { ApiError } from "./http.js";

/*
 * Python AI 서버 호출 공통부 (요청·응답 형식: docs/AI_SERVER_SPEC.md)
 *
 * 환경변수:
 *   AI_SERVER_URL        = AI 서버 기본 주소 (예: http://127.0.0.1:8600)
 *                          예전처럼 .../verify 까지 적어도 알아서 기본 주소로 바꿉니다.
 *   AI_SERVER_TIMEOUT_MS = 응답 대기 한도 (기본 8000 = 8초)
 *
 * AI 서버가 꺼져 있거나 느려도 우리 서버가 같이 멈추지 않도록,
 * 제한 시간이 지나면 요청을 끊고 502로 처리합니다. 주소가 아예 없으면 503.
 */

const DEFAULT_TIMEOUT_MS = 8000;

/** AI 서버 기본 주소. 끝의 / 와 예전 형식의 /verify 꼬리를 정리합니다. */
export function aiBaseUrl() {
  const raw = process.env.AI_SERVER_URL;
  if (!raw) return null;
  return raw.replace(/\/+$/, "").replace(/\/(verify|classify)$/, "");
}

/** AI 서버의 한 기능(path: "/classify" 또는 "/verify")을 호출해 JSON을 돌려받습니다. */
export async function callAi(path, payload) {
  const base = aiBaseUrl();
  if (!base) {
    throw new ApiError(503, "AI 서버 주소(AI_SERVER_URL)가 설정되지 않아 AI 기능을 사용할 수 없습니다.");
  }
  const timeoutMs = Number(process.env.AI_SERVER_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    console.error(`AI 서버 호출 실패 (${path})`, error);
    throw new ApiError(502, "AI 서버가 응답하지 않습니다. 잠시 후 다시 시도해 주세요.");
  }
  if (!response.ok) {
    throw new ApiError(502, `AI 서버가 오류를 돌려주었습니다. (코드 ${response.status})`);
  }
  const result = await response.json().catch(() => null);
  if (result === null || typeof result !== "object") {
    throw new ApiError(502, "AI 서버 응답 형식이 올바르지 않습니다. (docs/AI_SERVER_SPEC.md 참고)");
  }
  return result;
}

/** 0~1 사이 숫자인지 (신뢰도 값 검사) */
export function isConfidence(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}
