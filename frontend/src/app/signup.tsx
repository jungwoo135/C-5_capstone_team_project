import { useEffect, useState } from 'react';
import { Alert, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../constants/theme';
import { useSignupDraft } from '../components/signup-draft';
import {
  authErrorMessage,
  getCurrentUser,
  isLegalDongCode,
  signupWithEmail,
} from '../services/auth-service';

export default function SignupScreen() {
  const [nickname, setNickname] = useState('');
  const [requiredAccepted, setRequiredAccepted] = useState(false);
  const [updatesAccepted, setUpdatesAccepted] = useState(false);
  const { credentials, setCredentials, neighborhood, setNeighborhood } = useSignupDraft();
  const [submitting, setSubmitting] = useState(false);
  const nicknameLength = [...nickname].length;
  const validNickname = nicknameLength >= 2 && nicknameLength <= 20 && !/\s/.test(nickname);
  const validNeighborhood = !!neighborhood && isLegalDongCode(neighborhood.regionCode);
  const canStart = !!credentials && validNickname && validNeighborhood &&
    requiredAccepted && !submitting;

  useEffect(() => () => {
    setCredentials(null);
    setNeighborhood(null);
  }, [setCredentials, setNeighborhood]);

  const submit = async () => {
    if (!credentials || !neighborhood || !canStart) return;
    Keyboard.dismiss();
    setSubmitting(true);
    try {
      await signupWithEmail({ ...credentials, nickname, ...neighborhood });
    } catch (error) {
      Alert.alert('회원가입', authErrorMessage(error));
      setSubmitting(false);
      return;
    }
    setCredentials(null);
    try {
      await getCurrentUser();
      router.dismissAll();
      router.replace('/home');
    } catch {
      Alert.alert('회원가입 완료', '로그인 상태를 확인하지 못했어요. 이메일로 로그인해 주세요.');
      router.replace('/email-login');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>회원가입</Text>
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled" bottomOffset={16}>
        <Text accessibilityRole="header" style={styles.title}>우리 동네의 새 이웃이 되어주세요</Text>
        <View style={styles.subtitleSpace} />
        <View style={styles.providers}>
          <Pressable disabled accessibilityRole="button" style={[styles.provider, styles.apple]}>
            <Ionicons name="logo-apple" size={26} color={COLORS.white} />
            <Text style={[styles.providerLabel, styles.appleLabel]}>Apple</Text>
          </Pressable>
          <Pressable disabled accessibilityRole="button" style={[styles.provider, styles.google]}>
            <Image source={require('../../assets/login-google.png')} style={styles.googleIcon} />
            <Text style={styles.providerLabel}>Google</Text>
          </Pressable>
          <Pressable disabled accessibilityRole="button" style={[styles.provider, styles.naver]}>
            <Text style={styles.naverIcon}>N</Text>
            <Text style={styles.providerLabel}>네이버</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={[styles.provider, styles.email]}
            disabled={submitting}
            onPress={() => router.push('/email-signup')}>
            <Ionicons name="mail-outline" size={24} color={COLORS.primary} />
            <Text style={[styles.providerLabel, styles.emailLabel]}>이메일</Text>
          </Pressable>
        </View>
        {credentials && <Text style={styles.emailAddress}>{credentials.email}</Text>}

        <View style={styles.field}>
          <Text style={styles.label}>닉네임</Text>
          <TextInput value={nickname} onChangeText={setNickname} accessibilityLabel="닉네임"
            editable={!submitting}
            style={[styles.fieldFrame, styles.nickname]} />
          {nickname && !validNickname
            ? <Text style={styles.emailAddress}>닉네임은 공백 없이 2~20자로 입력해 주세요.</Text>
            : <View style={styles.hintSpace} />}
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>내 동네</Text>
          <View style={[styles.fieldFrame, styles.neighborhood]}>
            <Text style={[styles.neighborhoodValue, styles.selectedNeighborhood]}
              accessibilityLabel={`내 동네 ${neighborhood?.regionName || '미선택'}`}>
              {neighborhood?.regionName}
            </Text>
            <Pressable accessibilityRole="button" style={styles.chooseNeighborhood} disabled={submitting}
              onPress={() => {
                Keyboard.dismiss();
                router.push('/neighborhood-select');
              }}>
              <Text style={styles.neighborhoodValue}>동네 선택</Text>
              <Ionicons name="chevron-forward" size={12} color={COLORS.text} />
            </Pressable>
          </View>
          {neighborhood && !validNeighborhood
            ? <Text style={styles.emailAddress}>동네의 10자리 법정동코드를 확인해 주세요.</Text>
            : <View style={styles.hintSpace} />}
        </View>

        <View style={styles.consents}>
          <Consent checked={requiredAccepted} onPress={() => setRequiredAccepted((value) => !value)}>
            [필수] 이용약관 · 개인정보 처리 동의
          </Consent>
          <Consent checked={updatesAccepted} onPress={() => setUpdatesAccepted((value) => !value)}>
            [선택] 소식 및 혜택 알림 받기
          </Consent>
          <View style={styles.hintSpace} />
        </View>

        <View style={styles.footer}>
          <Pressable disabled={!canStart} accessibilityRole="button"
            onPress={submit}
            style={[styles.submit, !canStart && styles.submitDisabled]}>
            <Text style={[styles.submitLabel, !canStart && styles.submitLabelDisabled]}>
              {submitting ? '가입 중…' : '동의하고 시작하기'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function Consent({ checked, onPress, children }: { checked: boolean; onPress: () => void; children: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked }} style={styles.consent}>
      <View style={[styles.checkbox, checked && styles.checked]}>
        {checked && <Ionicons name="checkmark" size={12} color={COLORS.primary} />}
      </View>
      <Text style={styles.consentLabel}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 26 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  subtitleSpace: { height: 16, marginTop: 8 },
  providers: { flexDirection: 'row', gap: 8, marginTop: 12 },
  provider: { flex: 1, minHeight: 66, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 4 },
  providerLabel: { color: COLORS.text, fontSize: 12, fontWeight: '800' },
  apple: { backgroundColor: '#000' },
  appleLabel: { color: COLORS.white },
  google: { backgroundColor: COLORS.white },
  googleIcon: { width: 24, height: 24 },
  naver: { backgroundColor: '#03C75A' },
  naverIcon: { color: COLORS.white, fontSize: 29, lineHeight: 29, fontWeight: '900' },
  email: { backgroundColor: '#F0EAE1' },
  emailLabel: { color: COLORS.primary },
  emailAddress: { color: COLORS.primary, fontSize: 12, marginTop: 6 },
  field: { marginTop: 13, gap: 6 },
  label: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  fieldFrame: {
    minHeight: 44, borderWidth: 1, borderColor: '#E6DFD8', borderRadius: 10,
    backgroundColor: COLORS.white, paddingHorizontal: 12,
  },
  nickname: { color: COLORS.text, fontSize: 14 },
  neighborhood: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  neighborhoodValue: { color: COLORS.text, fontSize: 14, minWidth: 0 },
  selectedNeighborhood: { flex: 1, paddingVertical: 7 },
  chooseNeighborhood: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 'auto' },
  hintSpace: { height: 14 },
  consents: { marginTop: 12, gap: 4 },
  consent: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 16, height: 16, borderWidth: 1, borderColor: COLORS.muted, borderRadius: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  checked: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  consentLabel: { color: COLORS.text, fontSize: 12, flex: 1 },
  footer: { marginTop: 'auto', paddingTop: 24 },
  submit: {
    minHeight: 42, borderRadius: 22, backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  submitDisabled: { backgroundColor: '#E5E1DC' },
  submitLabel: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  submitLabelDisabled: { color: '#969393' },
});
