import { requireAuth } from "./auth-service.js";
import { errorResponse, handleError } from "./http.js";
import { readUploadedImage, saveUploadedImage } from "./upload-service.js";

/**
 * POST /api/uploads : 사진 올리기 (로그인 필요)
 * 보내는 법: multipart/form-data 형식, 항목 이름은 image
 * 성공: 201 { fileName, url, size, mimeType }
 * 돌려받은 url을 물품 등록(itemImage), 인증(fileName), 분류 추천(fileName)에 사용합니다.
 */
export async function uploadHandler(request) {
  try {
    requireAuth(request);
    let form;
    try {
      form = await request.formData();
    } catch {
      return errorResponse(400, "multipart/form-data 형식으로 보내 주세요.");
    }
    const result = await saveUploadedImage(form.get("image"));
    return Response.json(result, { status: 201 });
  } catch (error) {
    return handleError(error, "사진 업로드 실패");
  }
}

/**
 * GET /api/files/[fileName] : 올린 사진 보기 (누구나)
 * 물품 사진은 목록·상세에서 모두에게 보여야 하므로 로그인 없이 열립니다.
 */
export async function serveFileHandler(request, context) {
  try {
    const { fileName } = await context.params;
    const { buffer, mimeType } = await readUploadedImage(fileName);
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.length),
        // 파일 이름이 무작위라 내용이 바뀔 일이 없으므로 오래 캐시해도 안전합니다
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    return handleError(error, "사진 읽기 실패");
  }
}
