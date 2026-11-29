import { callAi } from "./ai-service.js";
import { query, withTransaction } from "./db.js";
import { ApiError } from "./http.js";
import { isValidFileName, readUploadedImage } from "./upload-service.js";

/*
 * 물품 인증 (AI 검사) v2
 *
 * 사진을 AI 서버 /verify 로 보내 검사를 받습니다. 검사 종류는 AI 서버가 할 수 있는 것만
 * checks 로 돌려주면 되고(일부만 와도 됨), 백엔드는 요약(photoVerified, reliabilityScore)을
 * 기존 컬럼에, 검사별 상세를 detail_json 에 저장합니다. 형식: docs/AI_SERVER_SPEC.md
 */

/** AI에 넘길 사진 준비: 업로드 파일(fileName)이면 내용을 읽어 base64로, 아니면 URL 문자열 그대로 */
async function buildImagePayload({ fileName, authImage }) {
  if (fileName) {
    const { buffer, mimeType } = await readUploadedImage(fileName);
    return { imageBase64: buffer.toString("base64"), mimeType, imageRef: fileName };
  }
  return { imageUrl: authImage ?? null, imageRef: authImage ?? null };
}

/** AI 응답의 checks를 저장 가능한 형태로 다듬습니다. 없으면 null. */
function normalizeChecks(checks) {
  if (checks === undefined || checks === null) return null;
  if (typeof checks !== "object" || Array.isArray(checks)) {
    throw new ApiError(502, "AI 서버 응답 형식이 올바르지 않습니다. (checks는 객체)");
  }
  const text = JSON.stringify(checks);
  if (text.length > 4000) {
    throw new ApiError(502, "AI 서버의 checks 응답이 너무 깁니다. (4000자 이하)");
  }
  return text;
}

/**
 * 물품 인증 처리.
 * 순서가 중요합니다: AI 호출은 오래 걸릴 수 있으므로 DB 트랜잭션(잠금) "밖"에서 먼저 하고,
 * 결과 저장만 트랜잭션으로 묶습니다. 저장은 전부 성공하거나 전부 취소됩니다.
 */
export async function authenticateItem({ userId, itemId, authType, serialNumber, authImage, fileName }) {
  if (fileName !== undefined && fileName !== null && !isValidFileName(fileName)) {
    throw new ApiError(400, "fileName은 /api/uploads 응답의 값이어야 합니다.");
  }

  // 1. AI를 부르기 전에 물품과 권한부터 확인합니다. (헛걸음 방지)
  const items = await query(
    `SELECT i.seller_id, c.category_name FROM item i JOIN category c ON c.category_id = i.category_id
      WHERE i.item_id = ?`,
    [itemId],
  );
  if (items.length === 0) throw new ApiError(404, "물품을 찾을 수 없습니다.");
  if (Number(items[0].seller_id) !== userId) {
    throw new ApiError(403, "물품을 등록한 판매자만 인증을 요청할 수 있습니다.");
  }

  // 2. AI 서버 호출 (실패하면 여기서 끝나고, DB에는 아무것도 저장되지 않습니다)
  const image = await buildImagePayload({ fileName, authImage });
  const result = await callAi("/verify", {
    itemId,
    authType,
    serialNumber: serialNumber ?? null,
    categoryName: items[0].category_name, // 사진-카테고리 일치 검사용
    ...image,
  });

  const score = Number(result.reliabilityScore);
  if (typeof result.photoVerified !== "boolean" || !Number.isFinite(score) || score < 0 || score > 100) {
    throw new ApiError(502, "AI 서버 응답 형식이 올바르지 않습니다. (docs/AI_SERVER_SPEC.md 참고)");
  }
  const detailJson = normalizeChecks(result.checks);

  // 3. 결과 저장: 인증 기록 추가 + 물품의 AI 검토 여부 갱신
  return withTransaction(async (connection) => {
    const [locked] = await connection.execute(
      "SELECT seller_id FROM item WHERE item_id = ? FOR UPDATE",
      [itemId],
    );
    if (locked.length === 0 || Number(locked[0].seller_id) !== userId) {
      throw new ApiError(409, "물품 정보가 바뀌어 인증 결과를 저장하지 못했습니다.");
    }
    const [insertResult] = await connection.execute(
      `INSERT INTO item_authentication (item_id, auth_type, serial_number, auth_image, reliability_score, detail_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [itemId, authType, serialNumber, image.imageRef, score, detailJson],
    );
    await connection.execute(
      "UPDATE item SET ai_photo_verified = ? WHERE item_id = ?",
      [result.photoVerified ? 1 : 0, itemId],
    );
    return {
      authId: Number(insertResult.insertId),
      itemId,
      photoVerified: result.photoVerified,
      reliabilityScore: score,
      checks: detailJson ? result.checks : null, // AI가 보낸 검사별 상세 (없으면 null)
      modelVersion: typeof result.modelVersion === "string" ? result.modelVersion : null,
    };
  });
}
