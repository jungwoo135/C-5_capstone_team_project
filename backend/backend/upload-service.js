import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "./http.js";

/*
 * 사진 업로드 (EC2 디스크 저장)
 *
 * - 저장 위치: 환경변수 UPLOAD_DIR, 없으면 프로젝트 폴더의 uploads/ (git에는 올라가지 않음)
 * - 파일 이름: 서버가 무작위로 새로 짓습니다(randomUUID). 사용자가 보낸 이름은 쓰지 않으므로
 *   "../../etc/passwd" 같은 경로 장난이 통하지 않습니다.
 * - 종류 검사: 확장자가 아니라 파일 내용의 첫 바이트(매직 바이트)로 확인합니다.
 *   확장자만 바꾼 가짜 이미지 파일을 걸러냅니다.
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

function uploadDir() {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
}

/** 파일 내용 첫 부분을 보고 실제 이미지 종류를 알아냅니다. 모르는 종류면 null. */
export function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { ext: "png", mimeType: "image/png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.slice(0, 4).toString("ascii") === "RIFF" &&
    buffer.slice(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mimeType: "image/webp" };
  }
  return null;
}

/** 저장된 파일 이름이 우리가 지은 형식(uuid.확장자)인지 검사합니다. */
export function isValidFileName(name) {
  return typeof name === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(name);
}

const MIME_BY_EXT = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/**
 * multipart 요청의 이미지 파일을 검사해서 메모리로 읽습니다. (디스크에는 저장하지 않음)
 * 크기 제한과 매직 바이트 검사를 여기서 한 번에 하므로,
 * 저장하는 업로드와 저장하지 않는 사진 검색이 같은 기준으로 걸러집니다.
 */
export async function readImageFile(file) {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new ApiError(400, "image 항목에 파일을 첨부해 주세요.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(400, `사진은 ${MAX_UPLOAD_BYTES / 1024 / 1024}MB 이하여야 합니다.`);
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length === 0) throw new ApiError(400, "빈 파일입니다.");
  if (buffer.length > MAX_UPLOAD_BYTES) {
    // file.size는 보낸 쪽이 적은 값이라 믿지 않고, 실제 읽은 길이로 한 번 더 확인합니다.
    throw new ApiError(400, `사진은 ${MAX_UPLOAD_BYTES / 1024 / 1024}MB 이하여야 합니다.`);
  }

  const type = detectImageType(buffer);
  if (!type) throw new ApiError(400, "jpg, png, webp 사진만 올릴 수 있습니다.");
  return { buffer, ext: type.ext, mimeType: type.mimeType };
}

/** multipart 요청의 이미지 파일을 검사하고 디스크에 저장합니다. */
export async function saveUploadedImage(file) {
  const { buffer, ext, mimeType } = await readImageFile(file);
  const type = { ext, mimeType };

  const fileName = `${randomUUID()}.${type.ext}`;
  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, fileName), buffer);

  return {
    fileName,
    url: `/api/files/${fileName}`, // 앱에서는 서버 주소를 앞에 붙여 사용합니다
    size: buffer.length,
    mimeType: type.mimeType,
  };
}

/** 저장된 사진을 읽습니다. (파일 서빙과 AI 분석이 함께 사용) */
export async function readUploadedImage(fileName) {
  if (!isValidFileName(fileName)) throw new ApiError(400, "파일 이름이 올바르지 않습니다.");
  const filePath = path.join(uploadDir(), fileName);
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("not a file");
    const buffer = await readFile(filePath);
    const ext = fileName.split(".").pop();
    return { buffer, mimeType: MIME_BY_EXT[ext] };
  } catch {
    throw new ApiError(404, "사진을 찾을 수 없습니다.");
  }
}
