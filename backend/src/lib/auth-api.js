/**
 * 회원가입·로그인 API를 호출하는 화면용 함수 모음.
 * 토큰은 HttpOnly 쿠키로 오가므로, 화면 코드가 따로 보관할 것이 없습니다.
 */

async function callApi(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("서버에 연결할 수 없습니다.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.detail ?? `요청에 실패했습니다. (오류 코드 ${response.status})`);
    error.status = response.status;
    throw error;
  }
  return body;
}

const jsonPost = (data) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

/**
 * 회원가입. 성공하면 바로 로그인 상태가 됩니다.
 * email(로그인 ID), nickname(다른 사람에게 보이는 이름), password(8~72자),
 * regionCode(법정동코드 10자리 숫자, 예 "1168010100"), regionName(지역 이름, 예 "서울특별시 강남구 역삼동") 모두 필수.
 * 응답 { user: { userId, email, nickname, regionCode, regionName, trustScore } }
 * 409 = 이미 가입된 이메일 또는 이미 쓰는 닉네임 (detail 문구로 구분)
 */
export async function signup({ email, nickname, password, regionCode, regionName }) {
  return callApi("/api/auth/signup", jsonPost({ email, nickname, password, regionCode, regionName }));
}

/** 로그인 (이메일 + 비밀번호). 응답 { user: { userId, email, nickname, regionCode, regionName, trustScore } }, 401 = 불일치 */
export async function login({ email, password }) {
  return callApi("/api/auth/login", jsonPost({ email, password }));
}

/** 로그아웃 */
export async function logout() {
  return callApi("/api/auth/logout", { method: "POST" });
}

/** 지금 로그인한 사용자. 로그인하지 않았으면 null을 돌려줍니다. */
export async function getMe() {
  try {
    const body = await callApi("/api/auth/me");
    return body.user;
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}
