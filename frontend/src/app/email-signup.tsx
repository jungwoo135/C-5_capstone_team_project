import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../constants/theme';
import { useSignupDraft } from '../components/signup-draft';
import { isSignupEmail } from '../services/auth-service';

const agreements = [
  { key: 'terms', label: '[필수] 이용약관 동의' },
  { key: 'privacy', label: '[필수] 개인정보 처리 동의' },
  { key: 'updates', label: '[선택] 소식 및 혜택 알림 받기' },
] as const;

const domainOptions = [
  { id: 'gmail.com', title: 'gmail.com' },
  { id: 'naver.com', title: 'naver.com' },
  { id: 'daum.net', title: 'daum.net' },
  { id: 'custom', title: '기타(직접 입력)' },
];
const domainMenuHeight = domainOptions.length * 40 + 2;

function goBackToSignup() {
  if (router.canGoBack()) router.back();
  else router.replace('/signup');
}

export default function EmailSignupScreen() {
  const { credentials, setCredentials } = useSignupDraft();
  const [savedName = '', savedDomain = ''] = credentials?.email.split('@') ?? [];
  const [emailName, setEmailName] = useState(savedName);
  const [domainChoice, setDomainChoice] = useState(
    savedDomain && !domainOptions.some(({ id }) => id === savedDomain) ? 'custom' : savedDomain
  );
  const [customDomain, setCustomDomain] = useState(savedDomain);
  const [domainMenuTop, setDomainMenuTop] = useState<number | null>(null);
  const screen = useRef<ComponentRef<typeof View>>(null);
  const emailRow = useRef<ComponentRef<typeof View>>(null);
  const [password, setPassword] = useState(credentials?.password ?? '');
  const [confirmation, setConfirmation] = useState(credentials?.password ?? '');
  const [consents, setConsents] = useState({ terms: !!credentials, privacy: !!credentials, updates: false });
  const isCustom = domainChoice === 'custom';
  const domain = isCustom ? customDomain : domainChoice;
  const email = `${emailName}@${domain}`;
  const passwordLength = [...password].length;
  const canContinue = isSignupEmail(email) && passwordLength >= 8 && passwordLength <= 72 && password === confirmation &&
    consents.terms && consents.privacy;
  const validationMessage =
    emailName && domain && !isSignupEmail(email) ? '이메일 형식을 확인해 주세요.' :
    password && (passwordLength < 8 || passwordLength > 72) ? '비밀번호는 8~72자로 입력해 주세요.' :
    confirmation && password !== confirmation ? '비밀번호가 일치하지 않아요.' : '';
  const domainMenuOpen = domainMenuTop !== null;

  useEffect(() => {
    if (!domainMenuOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setDomainMenuTop(null);
      return true;
    });
    return () => subscription.remove();
  }, [domainMenuOpen]);

  const openDomainMenu = () => {
    screen.current?.measureInWindow((_screenX, screenY, _width, screenHeight) => {
      emailRow.current?.measureInWindow((_rowX, rowY, _rowWidth, rowHeight) => {
        const rowTop = rowY - screenY;
        const below = rowTop + rowHeight + 4;
        const above = rowTop - domainMenuHeight - 4;
        const preferredTop = below + domainMenuHeight <= screenHeight || above < 0 ? below : above;
        setDomainMenuTop(Math.max(0, Math.min(preferredTop, screenHeight - domainMenuHeight)));
      });
    });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View ref={screen} collapsable={false} style={styles.body} onLayout={() => setDomainMenuTop(null)}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
            onPress={goBackToSignup}>
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.heading}>이메일 회원가입</Text>
        </View>

        <KeyboardAwareScrollView contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled" bottomOffset={16}>
          <Text accessibilityRole="header" style={styles.title}>우리 동네의 새 이웃이 되어주세요</Text>
          <View style={styles.fields}>
            <View style={styles.field}>
              <Text style={styles.label}>이메일</Text>
              <View ref={emailRow} collapsable={false} style={[styles.frame, styles.emailRow]}>
                <TextInput accessibilityLabel="이메일 아이디" autoCapitalize="none" autoComplete="off"
                  autoCorrect={false} inputMode="email" value={emailName}
                  onChangeText={(value) => setEmailName(value.replace(/[\s@]/g, ''))}
                  style={[styles.emailPart, styles.emailName]} />
                <Text style={styles.emailAt}>@</Text>
                {isCustom ? (
                  <TextInput accessibilityLabel="이메일 도메인" autoCapitalize="none" autoComplete="off"
                    autoCorrect={false} inputMode="url" value={customDomain}
                    onChangeText={(value) => setCustomDomain(value.replace(/[\s@]/g, ''))}
                    style={styles.emailPart} />
                ) : (
                  <Text numberOfLines={1} style={styles.emailPart}>{domain}</Text>
                )}
                <Pressable style={styles.domainTrigger} accessibilityRole="button"
                  accessibilityLabel="이메일 도메인 선택" accessibilityState={{ expanded: domainMenuOpen }}
                  onPress={openDomainMenu}>
                  <Ionicons name={domainMenuOpen ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.primary} />
                </Pressable>
              </View>
            </View>
            <PasswordField label="비밀번호" placeholder="비밀번호를 입력해 주세요"
              value={password} onChangeText={setPassword} />
            <PasswordField label="비밀번호 확인" placeholder="비밀번호를 한 번 더 입력해 주세요"
              value={confirmation} onChangeText={setConfirmation} />
          {validationMessage ? <Text style={styles.validation}>{validationMessage}</Text> : null}
          </View>

          <View style={styles.agreements}>
            {agreements.map(({ key, label }) => (
              <Pressable key={key} accessibilityRole="checkbox" accessibilityState={{ checked: consents[key] }}
                style={styles.agreement}
                onPress={() => setConsents((current) => ({ ...current, [key]: !current[key] }))}>
                <View style={[styles.checkbox, consents[key] && styles.checked]}>
                  {consents[key] && <Ionicons name="checkmark" size={14} color={COLORS.primary} />}
                </View>
                <Text style={styles.agreementLabel}>{label}</Text>
                <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
              </Pressable>
            ))}
          </View>

          <View style={styles.footer}>
            <Pressable accessibilityRole="button" disabled={!canContinue}
              onPress={() => {
                setCredentials({ email, password });
                router.dismissTo('/signup');
              }}
              style={[styles.button, canContinue ? styles.active : styles.disabled]}>
              <Text style={[styles.buttonLabel, canContinue ? styles.activeLabel : styles.disabledLabel]}>
                가입 계속
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={goBackToSignup}
              style={[styles.button, styles.secondary]}>
              <Text style={[styles.buttonLabel, styles.secondaryLabel]}>회원가입으로 돌아가기</Text>
            </Pressable>
          </View>
        </KeyboardAwareScrollView>
        {domainMenuTop !== null && (
          <View style={styles.domainOverlay} accessibilityViewIsModal>
            <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
              accessibilityLabel="도메인 목록 닫기" onPress={() => setDomainMenuTop(null)} />
            <View style={[styles.domainOptions, { top: domainMenuTop }]}>
              {domainOptions.map(({ id, title }) => (
                <Pressable key={id} accessibilityRole="button"
                  accessibilityState={{ selected: domainChoice === id }}
                  style={[styles.domainOption, domainChoice === id && styles.selectedDomain]}
                  onPress={() => {
                    setDomainChoice(id);
                    setDomainMenuTop(null);
                  }}>
                  <Text style={styles.emailAt}>{title}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

function PasswordField({ label, placeholder, value, onChangeText }: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.frame, styles.passwordFrame]}>
        <TextInput accessibilityLabel={label} autoCapitalize="none" autoComplete="new-password"
          autoCorrect={false} secureTextEntry={!visible} value={value} onChangeText={onChangeText}
          placeholder={placeholder} placeholderTextColor={COLORS.muted} style={styles.passwordInput} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${visible ? '숨기기' : '보기'}`}
          onPress={() => setVisible((current) => !current)} style={styles.eye}>
          <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={21} color={COLORS.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  body: { flex: 1 },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 26 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  fields: { marginTop: 22, gap: 14 },
  field: { gap: 7 },
  label: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  validation: { color: COLORS.primary, fontSize: 12 },
  frame: {
    minHeight: 52, borderWidth: 1, borderColor: '#E6DFD8', borderRadius: 10, backgroundColor: COLORS.white,
  },
  emailRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, gap: 6 },
  emailPart: { flex: 1, minWidth: 0, paddingHorizontal: 0, color: COLORS.text, fontSize: 14 },
  emailName: { flex: 1.4 },
  emailAt: { color: COLORS.text, fontSize: 14 },
  domainTrigger: { width: 44, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  domainOverlay: { ...StyleSheet.absoluteFill, zIndex: 1 },
  domainOptions: {
    position: 'absolute', right: 24, width: 156, borderRadius: 10, overflow: 'hidden',
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: '#E6DFD8', elevation: 6,
  },
  domainOption: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12 },
  selectedDomain: { backgroundColor: COLORS.primaryLight },
  passwordFrame: { flexDirection: 'row', alignItems: 'stretch' },
  passwordInput: { flex: 1, minWidth: 0, paddingLeft: 13, color: COLORS.text, fontSize: 14 },
  eye: { width: 46, alignItems: 'center', justifyContent: 'center' },
  agreements: { marginTop: 18 },
  agreement: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 18, height: 18, borderWidth: 1, borderColor: COLORS.muted, borderRadius: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  checked: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  agreementLabel: { color: COLORS.text, fontSize: 12, flex: 1 },
  footer: { marginTop: 'auto', paddingTop: 24, gap: 18 },
  button: { minHeight: 42, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { fontSize: 15, fontWeight: '800' },
  active: { backgroundColor: '#71445F' },
  activeLabel: { color: COLORS.white },
  disabled: { backgroundColor: '#E5E1DC' },
  disabledLabel: { color: '#969393' },
  secondary: { backgroundColor: '#F0EAE1' },
  secondaryLabel: { color: COLORS.primary },
});
