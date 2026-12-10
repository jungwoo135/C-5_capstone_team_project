import { requireAuth } from "./auth-service.js";
import { classifyImage, searchItemsByPhoto } from "./classify-service.js";
import { errorResponse, handleError, readJson } from "./http.js";
import { isValidFileName } from "./upload-service.js";

/**
 * POST /api/items/classify : 사진의 카테고리 추천 (로그인 필요, 판매자용)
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

/**
 * POST /api/items/search-by-photo : 사진으로 같은 종류 물품 찾기 (로그인 필요, 구매자용)
 * 보내는 법: multipart/form-data, 항목 이름 image (jpg/png/webp, 5MB 이하)
 *            주소 뒤에 ?limit=20 처럼 개수 제한 가능 (1~100, 기본 50)
 * 성공: 200 { recommended, candidates, items: [...GET /api/items 와 같은 모양] }
 * 사진은 저장되지 않습니다. /api/uploads 를 먼저 부를 필요 없이 이 주소 하나면 됩니다.
 * AI 서버 미설정이면 503, AI 응답 이상이면 502 — 그때는 카테고리 목록에서 직접 고르게 안내하면 됩니다.
 */
export async function searchByPhotoHandler(request) {
  try {
    const user = requireAuth(request);

    const params = new URL(request.url).searchParams;
    let limit = 50;
    if (params.get("limit") !== null) {
      limit = Number(params.get("limit"));
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        return errorResponse(400, "limit는 1~100 사이의 정수여야 합니다.");
      }
    }

    let form;
    try {
      form = await request.formData();
    } catch {
      return errorResponse(400, "multipart/form-data 형식으로 보내 주세요.");
    }
    return Response.json(
      await searchItemsByPhoto({ file: form.get("image"), viewerId: user.userId, limit }),
    );
  } catch (error) {
    return handleError(error, "사진 검색 실패");
  }
}
