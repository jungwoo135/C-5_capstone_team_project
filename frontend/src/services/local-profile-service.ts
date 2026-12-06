import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Platform } from 'react-native';
import { isLegalDongCode, type SignupRegion } from './auth-service';

export const DEFAULT_PROFILE_BIO = '가까운 이웃과, 오래 쓰는 즐거움.';

export interface LocalProfileEdits {
  nickname?: string;
  neighborhood?: SignupRegion;
  bio?: string;
  avatar?: string;
}

export interface ProfilePhoto {
  uri: string;
  file?: File;
}

const storageKey = (userId: number) => `profile-edits-${userId}`;
const avatarPrefix = (userId: number) => `profile-avatar-${userId}-`;

export async function getLocalProfile(userId: number): Promise<LocalProfileEdits> {
  const key = storageKey(userId);
  let value: string | null;
  if (Platform.OS === 'web') {
    value = localStorage.getItem(key);
  } else {
    const file = new File(Paths.document, `${key}.json`);
    value = file.exists ? await file.text() : null;
  }
  if (!value) return {};
  const edits: Partial<LocalProfileEdits> | null = JSON.parse(value);
  const neighborhood = edits?.neighborhood;
  return {
    nickname: typeof edits?.nickname === 'string' ? edits.nickname : undefined,
    bio: typeof edits?.bio === 'string' ? edits.bio : undefined,
    avatar: typeof edits?.avatar === 'string' ? edits.avatar : undefined,
    neighborhood: neighborhood && typeof neighborhood.regionName === 'string' && typeof neighborhood.regionCode === 'string' &&
      isLegalDongCode(neighborhood.regionCode) ? neighborhood : undefined,
  };
}

export function getLocalAvatarUri(userId: number, avatar?: string): string | undefined {
  if (Platform.OS === 'web') return avatar?.startsWith('data:image/') ? avatar : undefined;
  if (avatar?.startsWith(avatarPrefix(userId)) && /^[a-z0-9.-]+$/i.test(avatar)) {
    return new File(Paths.document, avatar).uri;
  }
}

export async function pickProfilePhoto(): Promise<ProfilePhoto | undefined> {
  if (Platform.OS === 'web') {
    const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], base64: true });
    if (picked.canceled) return;
    const image = picked.assets[0];
    if (!image.base64 || !image.mimeType?.startsWith('image/')) throw new Error('Unable to read image');
    return { uri: `data:${image.mimeType};base64,${image.base64}` };
  }

  const picked = await File.pickFileAsync({ mimeTypes: 'image/*' });
  if (!picked.canceled) return { uri: picked.result.uri, file: picked.result };
}

async function removeFile(file?: File) {
  try {
    if (file?.exists) await file.delete();
  } catch {
    // Cleanup failure does not undo a completed save.
  }
}

export async function saveLocalProfile(userId: number, edits: LocalProfileEdits, photo?: ProfilePhoto) {
  const key = storageKey(userId);
  if (Platform.OS === 'web') {
    localStorage.setItem(key, JSON.stringify({ ...edits, avatar: photo?.uri ?? edits.avatar }));
    return;
  }

  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const temp = new File(Paths.document, `${key}-${stamp}.tmp`);
  const target = new File(Paths.document, `${key}.json`);
  const extension = photo?.file?.extension.toLowerCase();
  const avatarName = `${avatarPrefix(userId)}${stamp}${extension && /^\.[a-z0-9]{1,8}$/.test(extension) ? extension : '.img'}`;
  const newAvatar = photo?.file ? new File(Paths.document, avatarName) : undefined;
  try {
    if (photo?.file && newAvatar) await photo.file.copy(newAvatar);
    await temp.create();
    await temp.write(JSON.stringify({ ...edits, avatar: newAvatar ? avatarName : edits.avatar }));
    await temp.move(target, { overwrite: true });
  } catch (error) {
    await Promise.all([removeFile(temp), removeFile(newAvatar)]);
    throw error;
  }

  const previousAvatar = newAvatar ? getLocalAvatarUri(userId, edits.avatar) : undefined;
  if (previousAvatar) await removeFile(new File(previousAvatar));
}
