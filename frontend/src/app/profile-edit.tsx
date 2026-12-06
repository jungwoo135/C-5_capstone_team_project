import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProfileAvatar from '../components/profile-avatar';
import { COLORS } from '../constants/theme';
import { ApiError } from '../services/api';
import { getCurrentUser } from '../services/auth-service';
import { findLegalDong } from '../services/legal-dong-search';
import { DEFAULT_PROFILE_BIO, getLocalAvatarUri, getLocalProfile, pickProfilePhoto, saveLocalProfile,
  type LocalProfileEdits, type ProfilePhoto } from '../services/local-profile-service';
import { getMyProfile } from '../services/profile-service';

interface EditProfile {
  userId: number;
  nickname: string;
  regionName?: string | null;
  regionCode?: string;
  edits: LocalProfileEdits;
}

export default function ProfileEditScreen() {
  const [profile, setProfile] = useState<EditProfile | 'guest' | 'error'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { user } = await getCurrentUser();
        const [edits, details] = await Promise.all([
          getLocalProfile(user.userId), getMyProfile().catch(() => null),
        ]);
        if (active) setProfile({
          userId: user.userId, nickname: user.nickname,
          regionName: details?.regionName ?? user.regionName, regionCode: details?.regionCode ?? user.regionCode, edits,
        });
      } catch (error) {
        if (active) setProfile(error instanceof ApiError && error.status === 401 ? 'guest' : 'error');
      }
    })();
    return () => { active = false; };
  }, [attempt]);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/profile');
        }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>프로필 수정</Text>
      </View>

      {profile && typeof profile === 'object' ? <ProfileEditForm key={profile.userId} profile={profile} /> : (
        <View style={styles.feedback}>
          {profile === undefined ? <ActivityIndicator color={COLORS.primary} accessibilityLabel="프로필 불러오는 중" /> : (
            <>
              <Text style={styles.hint}>{profile === 'guest' ? '로그인 후 프로필을 수정할 수 있어요.' : '프로필을 불러오지 못했어요.'}</Text>
              <Pressable accessibilityRole="button" style={styles.photoButton} onPress={() => {
                if (profile === 'guest') router.push('/');
                else {
                  setProfile(undefined);
                  setAttempt((current) => current + 1);
                }
              }}>
                <Text style={styles.actionText}>{profile === 'guest' ? '로그인' : '다시 시도'}</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

function ProfileEditForm({ profile }: { profile: EditProfile }) {
  const { regionCode } = useLocalSearchParams<{ regionCode?: string }>();
  const selected = useMemo(() => findLegalDong(typeof regionCode === 'string' ? regionCode : undefined), [regionCode]);
  const originalNickname = profile.edits.nickname ?? profile.nickname;
  const originalBio = profile.edits.bio ?? DEFAULT_PROFILE_BIO;
  const location = selected ?? profile.edits.neighborhood;
  const regionName = location?.regionName ?? profile.regionName ?? findLegalDong(profile.regionCode)?.regionName;
  const [nickname, setNickname] = useState(originalNickname);
  const [bio, setBio] = useState(originalBio);
  const [photo, setPhoto] = useState<ProfilePhoto>();
  const [busy, setBusy] = useState<'photo' | 'save'>();
  const [error, setError] = useState<string>();
  const pending = useRef(false);
  const focused = useRef(false);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  const name = nickname.trim();
  const intro = bio.trim();
  const nameLength = [...name].length;
  const validName = name === originalNickname || (nameLength >= 2 && nameLength <= 12 && !/\s/.test(name));
  const regionChanged = selected && (selected.regionCode !== (profile.edits.neighborhood?.regionCode ?? profile.regionCode) ||
    selected.regionName !== (profile.edits.neighborhood?.regionName ?? profile.regionName));
  const canSave = validName && !busy && Boolean(photo || regionChanged || name !== originalNickname || intro !== originalBio);

  const choosePhoto = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy('photo');
    setError(undefined);
    try {
      const picked = await pickProfilePhoto();
      if (picked) setPhoto(picked);
    } catch {
      setError('사진 파일을 열지 못했어요. 다른 이미지 파일을 선택해 주세요.');
    } finally {
      pending.current = false;
      setBusy(undefined);
    }
  };

  const save = async () => {
    if (!canSave || pending.current) return;
    pending.current = true;
    setBusy('save');
    setError(undefined);
    Keyboard.dismiss();
    try {
      const edits = { ...profile.edits };
      if (name !== originalNickname) edits.nickname = name;
      if (intro !== originalBio) edits.bio = intro;
      if (regionChanged) edits.neighborhood = selected;
      await saveLocalProfile(profile.userId, edits, photo);
      if (focused.current) router.dismissTo('/profile');
    } catch {
      setError('변경 내용을 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      pending.current = false;
      setBusy(undefined);
    }
  };

  return (
    <KeyboardAwareScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" bottomOffset={16}>
      <View style={styles.photoSection}>
        <ProfileAvatar large uri={photo?.uri ?? getLocalAvatarUri(profile.userId, profile.edits.avatar)} />
        <Pressable accessibilityRole="button" disabled={Boolean(busy)} style={styles.photoButton} onPress={choosePhoto}>
          <Text style={styles.actionText}>{busy === 'photo' ? '사진 여는 중…' : '프로필 사진 변경'}</Text>
        </Pressable>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>닉네임</Text>
        <TextInput style={styles.input} accessibilityLabel="닉네임" value={nickname} onChangeText={setNickname}
          editable={!busy} autoCorrect={false} maxLength={Math.max(24, originalNickname.length)} />
        <Text style={[styles.hint, !validName && styles.error]}>이웃에게 보이는 이름이에요. 공백 없이 2~12자로 입력해 주세요.</Text>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>나의 동네</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`동네 선택, ${regionName ?? '미선택'}`} disabled={Boolean(busy)}
          style={styles.region} onPress={() => {
            Keyboard.dismiss();
            router.push({ pathname: '/neighborhood-select', params: {
              from: 'profile-edit', selectedCode: location?.regionCode ?? profile.regionCode,
            } });
          }}>
          <Ionicons name="location-outline" size={20} color={COLORS.primary} />
          <Text style={styles.regionName}>{regionName ?? '동네를 선택해 주세요'}</Text>
          <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
        </Pressable>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>한 줄 소개</Text>
        <TextInput style={[styles.input, styles.bio]} accessibilityLabel="한 줄 소개" value={bio} onChangeText={setBio}
          editable={!busy} multiline maxLength={60} placeholder="이웃에게 나를 소개해 주세요" placeholderTextColor={COLORS.muted} />
        <Text style={styles.hint}>어떤 이웃인지 짧게 소개해 주세요. (최대 60자)</Text>
      </View>

      <View style={styles.notice}>
        <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} />
        <Text style={[styles.hint, styles.noticeText]}>변경 내용은 이 기기의 내 프로필에 저장돼요.</Text>
      </View>
      {error && <Text accessibilityLiveRegion="polite" style={[styles.hint, styles.error]}>{error}</Text>}

      <View style={styles.footer}>
        <Pressable accessibilityRole="button" disabled={!canSave} accessibilityState={{ busy: busy === 'save' }}
          style={[styles.submit, !canSave && styles.submitDisabled]} onPress={save}>
          <Text style={styles.submitLabel}>{busy === 'save' ? '저장 중…' : '변경 내용 저장'}</Text>
        </Pressable>
      </View>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  feedback: { alignItems: 'center', gap: 10, padding: 24 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 14 },
  photoSection: { alignItems: 'center', gap: 12, marginBottom: 6 },
  photoButton: { minHeight: 38, paddingHorizontal: 22, borderRadius: 19, backgroundColor: COLORS.surface, justifyContent: 'center' },
  actionText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  field: { gap: 7 },
  label: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  input: {
    paddingHorizontal: 12, minHeight: 52, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    backgroundColor: COLORS.white, color: COLORS.text, fontSize: 14,
  },
  bio: { minHeight: 96, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  region: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 13, paddingVertical: 8,
    borderRadius: 12, backgroundColor: COLORS.surface,
  },
  regionName: { flex: 1, color: COLORS.text, fontSize: 14 },
  hint: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  error: { color: COLORS.primary, fontWeight: '700' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 12, backgroundColor: COLORS.surface, padding: 12 },
  noticeText: { flex: 1 },
  footer: { marginTop: 'auto', paddingTop: 16 },
  submit: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 24, backgroundColor: COLORS.primary },
  submitDisabled: { backgroundColor: '#A79AA1' },
  submitLabel: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
});
