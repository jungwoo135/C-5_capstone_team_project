import {
  buildAuthCookie,
  buildLogoutCookie,
  getAuthUser,
  login,
  signToken,
  signup,
} from "./auth-service.js";
import { errorResponse, handleError, readJson } from "./http.js";

/** 닉네임 규칙: 공백 없는 2~20자 */
const NICKNAME_RULE = /^\S{2,20}$/;
/** 지역 코드 규칙: 법정동코드 10자리 숫자 (시도2 + 시군구3 + 읍면동3 + 리2). 예: 1168010100 = 서울 강남구 역삼동 */
const REGION_CODE_RULE = /^\d{10}$/;

/** 이메일 규칙: 공백 없이 "아이디@도메인.확장자" 모양, 255자 이하 (엄격한 검증은 메일 발송 시에만 의미 있음) */
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkPassword(body) {
  const password = typeof body?.password === "string" ? body.password : "";
  if (password.length < 8 || password.length > 72) return { error: "password는 8~72자여야 합니다." };
  return { password };
}

function checkNickname(body) {
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";
  if (!NICKNAME_RULE.test(nickname)) return { error: "nickname은 공백 없는 2~20자여야 합니다." };
  return { nickname };
}

function checkEmail(body) {
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (email.length > 255 || !EMAIL_RULE.test(email)) return { error: "email 형식이 올바르지 않습니다." };
  return { email };
}

/**
 * POST /api/auth/signup : 회원가입 (성공하면 바로 로그인 상태가 됩니다)
 * 본문 { email, nickname, password, regionCode, regionName } — 전부 필수
 *   regionCode: 법정동코드 10자리 숫자 문자열, regionName: 화면에 보일 지역 이름(1~100자)
 */
export async function signupHandler(request) {
  try {
    const body = await readJson(request);
    if (!body) return errorResponse(400, "요청 내용을 읽을 수 없습니다.");
    const email = checkEmail(body);
    if (email.error) return errorResponse(400, email.error);
    const nick = checkNickname(body);
    if (nick.error) return errorResponse(400, nick.error);
    const pw = checkPassword(body);
    if (pw.error) return errorResponse(400, pw.error);
    const regionCode = typeof body.regionCode === "string" ? body.regionCode.trim() : "";
    if (!REGION_CODE_RULE.test(regionCode)) {
      return errorResponse(400, "regionCode는 법정동코드 10자리 숫자여야 합니다. (예: 1168010100)");
    }
    const regionName = typeof body.regionName === "string" ? body.regionName.trim().replace(/\s+/g, " ") : "";
    if (regionName.length < 1 || regionName.length > 100) {
      return errorResponse(400, "regionName은 1~100자여야 합니다. (예: 서울특별시 강남구 역삼동)");
    }

    const user = await signup({ email: email.email, nickname: nick.nickname, password: pw.password, regionCode, regionName });
    const token = signToken({ uid: user.userId, nick: user.nickname, email: user.email });
    return Response.json({ user }, { status: 201, headers: { "Set-Cookie": buildAuthCookie(token) } });
  } catch (error) {
    return handleError(error, "회원가입 실패");
  }
}

/**
 * POST /api/auth/login : 로그인 (토큰을 HttpOnly 쿠키로 심어 줍니다)
 * 본문 { email, password } — 기본 방식
 *      { nickname, password } — 이메일 없이 만든 예전 계정용 (호환)
 */
export async function loginHandler(request) {
  try {
    const body = await readJson(request);
    if (!body) return errorResponse(400, "요청 내용을 읽을 수 없습니다.");
    const pw = checkPassword(body);
    if (pw.error) return errorResponse(400, pw.error);

    let credential;
    if (body.email !== undefined && body.email !== null && body.email !== "") {
      const email = checkEmail(body);
      if (email.error) return errorResponse(400, email.error);
      credential = { email: email.email };
    } else {
      const nick = checkNickname(body);
      if (nick.error) return errorResponse(400, "email 또는 nickname 중 하나를 보내 주세요.");
      credential = { nickname: nick.nickname };
    }

    const { token, user } = await login({ ...credential, password: pw.password });
    return Response.json({ user }, { status: 200, headers: { "Set-Cookie": buildAuthCookie(token) } });
  } catch (error) {
    return handleError(error, "로그인 실패");
  }
}

/** POST /api/auth/logout : 로그아웃 (쿠키를 지웁니다) */
export async function logoutHandler() {
  return Response.json({ ok: true }, { status: 200, headers: { "Set-Cookie": buildLogoutCookie() } });
}

/** GET /api/auth/me : 지금 로그인한 사용자 확인 (화면에서 로그인 상태 표시용) */
export async function meHandler(request) {
  const user = getAuthUser(request);
  if (!user) return errorResponse(401, "로그인이 필요합니다.");
  return Response.json({ user });
}
