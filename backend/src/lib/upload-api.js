/** 사진 업로드와 AI 카테고리 추천을 호출하는 화면용 함수 모음. */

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

/**
 * 사진 올리기. file은 React Native에서 { uri, name, type } 객체, 웹에서는 File 객체.
 * 성공: { fileName, url, size, mimeType }
 *  - url("/api/files/...")은 물품 등록의 itemImage에 그대로 넣으면 됩니다. (화면 표시용)
 *  - fileName은 AI 분류·인증 호출에 씁니다.
 * jpg/png/webp, 5MB 이하만 받습니다.
 */
export async function uploadImage(file) {
  const form = new FormData();
  form.append("image", file);
  // 주의: Content-Type 헤더를 직접 적지 마세요. FormData가 알아서 채웁니다.
  return callApi("/api/uploads", { method: "POST", body: form });
}

/**
 * AI 카테고리 추천. 업로드 응답의 fileName을 넘깁니다.
 * 성공: { recommended: {categoryId, categoryName, confidence}, candidates: [...] }
 * 결과는 "추천"입니다 — 등록 화면의 카테고리 선택을 recommended로 미리 채우고,
 * 사용자가 바꿀 수 있게 해 주세요.
 * 실패(502/503)해도 등록을 막지 말고, 추천 없이 직접 고르게 하면 됩니다.
 */
export async function classifyImage(fileName) {
  return callApi("/api/items/classify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName }),
  });
}

/**
 * 사진으로 같은 종류의 물품 찾기 (구매자용).
 * file은 uploadImage와 같은 형식(React Native: { uri, name, type }, 웹: File).
 * 업로드를 따로 할 필요 없이 이 함수 하나로 끝납니다. 사진은 서버에 저장되지 않습니다.
 * 성공: { recommended: {categoryId, categoryName, confidence},
 *         candidates: [{categoryId, categoryName, confidence}, ...],
 *         items: [...물품 목록(GET /api/items 와 같은 모양)] }
 *  - items는 recommended 카테고리의 판매 중 물품입니다.
 *  - 화면에는 "'{recommended.categoryName}' 결과 N개" 와 함께 candidates를 칩으로 보여주고,
 *    칩을 누르면 GET /api/items?categoryId=... 로 다시 조회하면 됩니다.
 * 실패(502/503)하면 "AI 분류를 사용할 수 없어요. 카테고리를 직접 골라 주세요"로 안내하세요.
 */
export async function searchItemsByPhoto(file, limit = 50) {
  const form = new FormData();
  form.append("image", file);
  return callApi(`/api/items/search-by-photo?limit=${limit}`, { method: "POST", body: form });
}
