import { File as LocalFile } from 'expo-file-system';
import { ApiError } from './api';

const imageTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export interface ImageFormSource {
  uri: string;
  file?: Blob;
  fileName?: string | null;
  mimeType?: string | null;
}

export function createImageFormData(photo: ImageFormSource): FormData {
  const file = photo.file ?? new LocalFile(photo.uri);
  if (file.size === 0) {
    throw new ApiError('선택한 사진을 읽을 수 없어요. 사진을 다시 선택해 주세요.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new ApiError('5MB 이하의 사진을 선택해 주세요.');
  }
  const extension = (photo.fileName ?? photo.uri).split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  const mimeType = (photo.file?.type || photo.mimeType || imageTypes[extension] || file.type || 'image/jpeg').toLowerCase();
  if (mimeType !== 'application/octet-stream' && !Object.values(imageTypes).includes(mimeType)) {
    throw new ApiError('JPG, PNG 또는 WebP 사진을 선택해 주세요.');
  }
  const form = new FormData();
  form.append('image', file);
  return form;
}
