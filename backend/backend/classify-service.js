import { callAi, isConfidence } from "./ai-service.js";
import { query } from "./db.js";
import { ApiError } from "./http.js";
import { readUploadedImage } from "./upload-service.js";

/*
 * 사진 → 카테고리 자동 분류 (추천 방식)
 *
 * 흐름: 앱이 사진을 /api/uploads 로 올림 → 받은 fileName으로 이 기능을 호출
 *      → 백엔드가 디스크에서 사진을 읽어 AI 서버 /classify 에 전달
 *      → AI가 고른 카테고리를 DB의 카테고리와 맞춰 ID까지 붙여 돌려줌
 * 결과는 "추천"일 뿐이고, 최종 선택은 물품 등록 화면에서 사용자가 합니다.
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

/** 업로드된 사진의 카테고리를 AI에게 물어봅니다. */
export async function classifyImage({ fileName }) {
  const { buffer, mimeType } = await readUploadedImage(fileName);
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
    fileName,
    recommended: { ...best, confidence: result.confidence },
    candidates,
  };
}
