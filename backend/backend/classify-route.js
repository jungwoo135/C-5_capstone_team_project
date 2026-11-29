import { requireAuth } from "./auth-service.js";
import { classifyImage } from "./classify-service.js";
import { errorResponse, handleError, readJson } from "./http.js";
import { isValidFileName } from "./upload-service.js";

/**
 * POST /api/items/classify : 사진의 카테고리 추천 (로그인 필요)
 * 본문 { fileName } — /api/uploads 응답의 fileName
 * 성공: 200 { fileName, recommended: {categoryId, categoryName, confidence}, candidates: [...] }
 * AI 서버 미설정이면 503, AI 응답 이상이면 502 — 그때는 사용자가 직접 고르면 됩니다.
 */
export async function classifyHandler(request) {
  try {
    requireAuth(request);
    const body = await readJson(request);
    if (!body) return errorResponse(400, "요청 내용을 읽을 수 없습니다.");
    if (!isValidFileName(body.fileName)) {
      return errorResponse(400, "fileName은 /api/uploads 응답의 값이어야 합니다.");
    }
    return Response.json(await classifyImage({ fileName: body.fileName }));
  } catch (error) {
    return handleError(error, "카테고리 분류 실패");
  }
}
