import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { TextField, type TextFieldRef } from "@/components/text-field";
import { appCopy } from "@/lib/appcopy";
import { useSignIn, useSignUp } from "@/modules/auth/hooks/auth.hook";
import { signInSchema, signUpSchema } from "@/modules/auth/schema/auth.schema";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { colors, radius, spacing, typography } from "@/theme";

type AuthMode = "login" | "register";

type FieldErrors = Partial<
  Record<"email" | "password" | "confirmPassword", string>
>;

const MODES: { value: AuthMode; label: string }[] = [
  { value: "login", label: appCopy.auth.loginTab },
  { value: "register", label: appCopy.auth.registerTab },
];

function issuesToFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): FieldErrors {
  const errors: FieldErrors = {};

  for (const issue of issues) {
    const field = issue.path[0];

    if (
      field === "email" ||
      field === "password" ||
      field === "confirmPassword"
    ) {
      errors[field] ??= issue.message;
    }
  }

  return errors;
}

export default function EmailSignInScreen() {
  const router = useRouter();
  const enteredApp = useAuthStore((state) => state.enteredApp);
  // Same rule as the welcome screen: remember whether the app was already
  // open (re-authentication from Settings) or this was a cold launch.
  const enteredBefore = useRef(enteredApp);

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [awaitingEnter, setAwaitingEnter] = useState(false);

  const passwordRef = useRef<TextFieldRef>(null);
  const confirmPasswordRef = useRef<TextFieldRef>(null);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const {
    signIn,
    isPending: isSigningIn,
    error: signInError,
    clearError: clearSignInError,
  } = useSignIn();
  const {
    signUp,
    isPending: isSigningUp,
    error: signUpError,
    clearError: clearSignUpError,
  } = useSignUp();

  const isPending = mode === "login" ? isSigningIn : isSigningUp;
  const bannerError = mode === "login" ? signInError : signUpError;

  // The store marks `enteredApp` once auth succeeds; navigating in an
  // effect keeps the guard and the router in step.
  useEffect(() => {
    if (!awaitingEnter || !enteredApp) {
      return;
    }

    if (enteredBefore.current) {
      // Came from Settings while already inside the app: pop every auth
      // screen and return to the tabs.
      router.dismissAll();
      return;
    }

    router.replace("/");
  }, [awaitingEnter, enteredApp, router]);

  // Keep the lower fields (password / confirm / submit) visible above
  // the keyboard, especially on Android where the ScrollView does not
  // auto-scroll to the focused input.
  const scrollToFormEnd = () => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/sign-in");
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode || isPending) {
      return;
    }

    setMode(nextMode);
    // Keep the email the user already typed; drop secrets and errors.
    setPassword("");
    setConfirmPassword("");
    setFieldErrors({});
    setNotice(null);
    clearSignInError();
    clearSignUpError();
  };

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
    setNotice(null);
  };

  const handleLogin = async () => {
    if (isSigningIn) return;

    const parsed = signInSchema.safeParse({ email, password });

    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    setNotice(null);

    try {
      await signIn(parsed.data);
      setAwaitingEnter(true);
    } catch {
      // Error message is surfaced via the hook's error state.
    }
  };

  const handleRegister = async () => {
    if (isSigningUp) return;

    const parsed = signUpSchema.safeParse({
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    setNotice(null);

    try {
      const data = await signUp(parsed.data);

      if (data.session) {
        setAwaitingEnter(true);
      } else {
        // Email confirmation is on for this project: no session yet,
        // so send the user to login and let them know to check email.
        setNotice(appCopy.auth.checkEmailNotice);
        setMode("login");
        setPassword("");
        setConfirmPassword("");
      }
    } catch {
      // Error message is surfaced via the hook's error state.
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        // iOS: pad by the keyboard height. Android (edge-to-edge):
        // shrink by the keyboard height — `undefined` leaves the
        // keyboard covering the form.
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoiding}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.content}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={appCopy.auth.back}
              disabled={isPending}
              hitSlop={spacing[3]}
              onPress={goBack}
              style={styles.backButton}
            >
              <Ionicons
                name="arrow-back"
                size={20}
                color={colors.textSecondary}
              />
            </Pressable>
            <Text style={styles.headerTitle}>{appCopy.auth.emailTitle}</Text>
            <Text style={styles.headerSubtitle}>
              {appCopy.auth.emailSubtitle}
            </Text>
          </View>

          <View style={styles.segmentedControl}>
            {MODES.map((option) => {
              const selected = option.value === mode;

              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected, disabled: isPending }}
                  disabled={isPending}
                  onPress={() => switchMode(option.value)}
                  style={[styles.segment, selected && styles.segmentSelected]}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      selected && styles.segmentLabelSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.formHeader}>
            <Text style={styles.formTitle}>
              {mode === "login"
                ? appCopy.auth.welcomeBackTitle
                : appCopy.auth.createAccountTitle}
            </Text>
            <Text style={styles.formSubtitle}>
              {mode === "login"
                ? appCopy.auth.loginSubtitle
                : appCopy.auth.registerSubtitle}
            </Text>
          </View>

          {bannerError ? (
            <View style={[styles.banner, styles.bannerError]}>
              <Text style={styles.bannerErrorText}>{bannerError}</Text>
            </View>
          ) : null}

          {notice ? (
            <View style={[styles.banner, styles.bannerNotice]}>
              <Text style={styles.bannerNoticeText}>{notice}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <TextField
              label={appCopy.auth.emailLabel}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                clearFieldError("email");
              }}
              error={fieldErrors.email}
              placeholder={appCopy.auth.emailPlaceholder}
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              returnKeyType="next"
              textContentType="emailAddress"
              editable={!isPending}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <TextField
              ref={passwordRef}
              label={appCopy.auth.passwordLabel}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                clearFieldError("password");
              }}
              error={fieldErrors.password}
              placeholder={appCopy.auth.passwordPlaceholder}
              isPassword
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              returnKeyType={mode === "register" ? "next" : "done"}
              textContentType={mode === "login" ? "password" : "newPassword"}
              editable={!isPending}
              onFocus={scrollToFormEnd}
              onSubmitEditing={() => {
                if (mode === "register") {
                  confirmPasswordRef.current?.focus();
                } else {
                  handleLogin();
                }
              }}
            />

            {mode === "register" ? (
              <TextField
                ref={confirmPasswordRef}
                label={appCopy.auth.confirmPasswordLabel}
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  clearFieldError("confirmPassword");
                }}
                error={fieldErrors.confirmPassword}
                placeholder={appCopy.auth.confirmPasswordPlaceholder}
                isPassword
                showPasswordToggle={false}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                returnKeyType="done"
                textContentType="newPassword"
                editable={!isPending}
                onFocus={scrollToFormEnd}
                onSubmitEditing={handleRegister}
              />
            ) : null}

            <Button
              title={
                mode === "login"
                  ? appCopy.auth.loginSubmit
                  : appCopy.auth.registerSubmit
              }
              onPress={mode === "login" ? handleLogin : handleRegister}
              loading={isPending}
              disabled={isPending}
              style={styles.submitButton}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              {mode === "login"
                ? appCopy.auth.newToTimaePrompt
                : appCopy.auth.alreadyHaveAccountPrompt}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={isPending}
              hitSlop={spacing[2]}
              onPress={() =>
                switchMode(mode === "login" ? "register" : "login")
              }
            >
              <Text style={styles.footerLink}>
                {mode === "login"
                  ? appCopy.auth.createAccountLink
                  : appCopy.auth.loginLink}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[8],
    gap: spacing[6],
  },
  header: {
    gap: spacing[1],
  },
  backButton: {
    alignSelf: "flex-start",
    width: 40,
    height: 40,
    marginLeft: -spacing[2],
    marginBottom: spacing[2],
    alignItems: "flex-start",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.full,
    padding: spacing[1],
    gap: spacing[1],
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing[3],
    borderRadius: radius.full,
  },
  segmentSelected: {
    backgroundColor: colors.surface,
  },
  segmentLabel: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
  },
  segmentLabelSelected: {
    color: colors.textPrimary,
  },
  formHeader: {
    gap: spacing[1],
  },
  formTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  formSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  banner: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  bannerError: {
    backgroundColor: colors.dangerSoft,
  },
  bannerErrorText: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
  bannerNotice: {
    backgroundColor: colors.successSoft,
  },
  bannerNoticeText: {
    ...typography.bodySmallMedium,
    color: colors.success,
  },
  form: {
    gap: spacing[5],
  },
  submitButton: {
    marginTop: spacing[1],
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  footerLink: {
    ...typography.bodyMedium,
    color: colors.primary,
  },
});
