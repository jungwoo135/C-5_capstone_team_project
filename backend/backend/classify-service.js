import { callAi, isConfidence } from "./ai-service.js";
import { SALES_STATUS } from "./constants.js";
import { query } from "./db.js";
import { ApiError } from "./http.js";
import { listItems } from "./item-service.js";
import { readImageFile, readUploadedImage } from "./upload-service.js";

/*
 * 사진 → 카테고리 자동 분류 (추천 방식)
 *
 * 두 가지 쓰임새가 있습니다.
 *  (1) 판매자용: 물품 등록 때 "이 사진은 어느 카테고리?" → classifyImage({ fileName })
 *      앱이 사진을 /api/uploads 로 먼저 올리고, 받은 fileName으로 호출합니다.
 *  (2) 구매자용: "이 사진이랑 같은 종류의 물건 보여줘" → searchItemsByPhoto({ file })
 *      사진을 디스크에 저장하지 않고 메모리에서 바로 분류한 뒤, 그 카테고리의
 *      판매 중 물품 목록까지 한 번에 돌려줍니다. 검색용 사진은 남길 이유가 없고,
 *      남기면 디스크만 차기 때문입니다.
 *
 * 결과는 "추천"일 뿐이고, 최종 선택은 사용자가 합니다.
 */

/** DB의 카테고리 전체를 [{categoryId, categoryName}] 로 돌려줍니다. */
async function listCategories() {
  const rows = await query("SELECT category_id, category_name FROM category ORDER BY category_id");
  return rows.map((row) => ({ categoryId: Number(row.category_id), categoryName: row.category_name }));
}

/** AI가 돌려준 카테고리 이름을 DB 카테고리와 맞춥니다. 없는 이름이면 null. */
function matchCategory(categories, name) {
  if (typeof name !== "string") return null;
  const found = categories.find((c) => c.categoryName === name.trim());
  return found ?? null;
}

/**
 * 공통부: 사진 바이트를 AI 서버 /classify 에 보내고, 결과를 DB 카테고리 ID와 맞춥니다.
 * 돌려주는 값: { recommended: {categoryId, categoryName, confidence}, candidates: [...최대 3개] }
 */
async function classifyBuffer({ buffer, mimeType }) {
  const categories = await listCategories();
  if (categories.length === 0) {
    throw new ApiError(503, "카테고리 데이터가 없어 분류할 수 없습니다. (seed-categories.sql 적용 필요)");
  }

  // AI 서버에는 "이 목록 중에서 골라라"라고 카테고리 이름들을 함께 보냅니다.
  // 이렇게 하면 AI가 DB에 없는 이름을 지어내도 바로 걸러낼 수 있습니다.
  const result = await callAi("/classify", {
    imageBase64: buffer.toString("base64"),
    mimeType,
    categories: categories.map((c) => c.categoryName),
  });

  // 기대 형식: { category: "의류·패션", confidence: 0.87, candidates?: [{category, confidence}, ...] }
  if (!isConfidence(result.confidence)) {
    throw new ApiError(502, "AI 서버 응답 형식이 올바르지 않습니다. (confidence는 0~1 숫자)");
  }
  const best = matchCategory(categories, result.category);
  if (!best) {
    throw new ApiError(502, "AI 서버가 카테고리 목록에 없는 이름을 돌려주었습니다.");
  }

  // 후보 목록(선택 사항): 형식이 맞는 것만 추려서 확률 높은 순으로
  const candidates = Array.isArray(result.candidates)
    ? result.candidates
        .map((c) => {
          const matched = matchCategory(categories, c?.category);
          return matched && isConfidence(c.confidence)
            ? { ...matched, confidence: c.confidence }
            : null;
        })
        .filter(Boolean)
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 3)
    : [];

  return {
    recommended: { ...best, confidence: result.confidence },
    candidates,
  };
}

/** (판매자용) 이미 업로드된 사진의 카테고리를 AI에게 물어봅니다. */
export async function classifyImage({ fileName }) {
  const { buffer, mimeType } = await readUploadedImage(fileName);
  const classified = await classifyBuffer({ buffer, mimeType });
  return { fileName, ...classified };
}

/**
 * (구매자용) 사진을 찍어 올리면, AI가 고른 카테고리의 판매 중 물품을 보여줍니다.
 *
 * - file: multipart의 image 항목. 검사만 하고 디스크에는 저장하지 않습니다.
 * - viewerId: 로그인한 사용자. 차단한 판매자의 물품은 결과에서 빠집니다.
 * - limit: 물품 개수 (route에서 1~100으로 검사한 값)
 *
 * 돌려주는 값: { recommended, candidates, items }
 *  - items는 recommended 카테고리의 ON_SALE 물품입니다.
 *  - 다른 후보(candidates)의 물품을 보고 싶으면 앱이 GET /api/items?categoryId= 로 조회하면 됩니다.
 */
export async function searchItemsByPhoto({ file, viewerId, limit = 50 }) {
  const { buffer, mimeType } = await readImageFile(file);
  const classified = await classifyBuffer({ buffer, mimeType });
  const items = await listItems({
    categoryId: classified.recommended.categoryId,
    salesStatus: SALES_STATUS.ON_SALE,
    viewerId,
    limit,
  });
  return { ...classified, items };
}
