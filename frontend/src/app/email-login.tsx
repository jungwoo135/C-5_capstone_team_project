import { useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../constants/theme';
import { authErrorMessage, getCurrentUser, loginWithIdentifier } from '../services/auth-service';

const palette = {
  background: '#FAF7F2',
  surface: '#F0EAE1',
  border: '#E6DFD8',
  accent: '#71445F',
  disabled: '#E5E1DC',
  disabledText: '#969393',
};

export default function EmailLoginScreen() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const canLogin = identifier.trim().length > 0 && password.length > 0 && !submitting;

  const login = async () => {
    if (!canLogin) return;
    Keyboard.dismiss();
    setSubmitting(true);
    try {
      await loginWithIdentifier(identifier, password);
      try {
        await getCurrentUser();
      } catch {
        Alert.alert('로그인', '로그인 세션을 확인하지 못했어요. 다시 시도해 주세요.');
        return;
      }
      router.dismissAll();
      router.replace('/home');
    } catch (error) {
      Alert.alert('로그인', authErrorMessage(error));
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
        <Text accessibilityRole="header" style={styles.heading}>이메일 로그인</Text>
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled" bottomOffset={16}>
        <Text accessibilityRole="header" style={styles.title}>다시 만나 반가워요</Text>
        <View style={styles.fields}>
          <View style={styles.field}>
            <Text style={styles.label}>이메일 또는 닉네임</Text>
            <TextInput
              accessibilityLabel="이메일 또는 닉네임"
              autoCapitalize="none"
              autoComplete="username"
              autoCorrect={false}
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="이메일 또는 닉네임을 입력해 주세요"
              placeholderTextColor={COLORS.muted}
              style={[styles.fieldFrame, styles.identifierInput]}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>비밀번호</Text>
            <View style={[styles.fieldFrame, styles.passwordRow]}>
              <TextInput
                accessibilityLabel="비밀번호"
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                secureTextEntry={!passwordVisible}
                value={password}
                onChangeText={setPassword}
                placeholder="비밀번호를 입력해 주세요"
                placeholderTextColor={COLORS.muted}
                style={styles.passwordInput}
              />
              <Pressable accessibilityRole="button"
                accessibilityLabel={passwordVisible ? '비밀번호 숨기기' : '비밀번호 보기'}
                onPress={() => setPasswordVisible((visible) => !visible)} style={styles.eye}>
                <Ionicons name={passwordVisible ? 'eye-outline' : 'eye-off-outline'}
                  size={21} color={palette.accent} />
              </Pressable>
            </View>
          </View>
        </View>
        <Pressable disabled accessibilityRole="button" style={styles.reset}>
          <Text style={styles.resetLabel}>비밀번호 재설정</Text>
        </Pressable>

        <View style={styles.footer}>
          <Pressable accessibilityRole="button" disabled={!canLogin}
            onPress={login} style={[styles.button, canLogin ? styles.login : styles.disabled]}>
            <Text style={[styles.buttonLabel, canLogin ? styles.loginLabel : styles.disabledLabel]}>
              {submitting ? '로그인 중…' : '로그인'}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={[styles.button, styles.signup]}
            onPress={() => router.push('/signup')}>
            <Text style={[styles.buttonLabel, styles.signupLabel]}>회원가입</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 26 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  fields: { marginTop: 22, gap: 16 },
  field: { gap: 7 },
  label: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  fieldFrame: {
    minHeight: 52, borderWidth: 1, borderColor: palette.border, borderRadius: 10, backgroundColor: COLORS.white,
  },
  identifierInput: { paddingHorizontal: 13, color: COLORS.text, fontSize: 14 },
  passwordRow: { flexDirection: 'row', alignItems: 'stretch' },
  passwordInput: { flex: 1, paddingLeft: 13, color: COLORS.text, fontSize: 14 },
  eye: { width: 46, alignItems: 'center', justifyContent: 'center' },
  reset: { alignSelf: 'flex-end', marginTop: 22 },
  resetLabel: { color: palette.accent, fontSize: 13, fontWeight: '700' },
  footer: { marginTop: 'auto', paddingTop: 24, gap: 18 },
  button: { minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  buttonLabel: { fontSize: 15, fontWeight: '800' },
  login: { backgroundColor: palette.accent },
  loginLabel: { color: COLORS.white },
  disabled: { backgroundColor: palette.disabled },
  disabledLabel: { color: palette.disabledText },
  signup: { backgroundColor: palette.surface },
  signupLabel: { color: palette.accent },
});
