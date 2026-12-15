import { forwardRef, useState, type ComponentRef } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import { appCopy } from "@/lib/appcopy";
import { colors, layout, radius, spacing, typography } from "@/theme";

type TextFieldProps = Omit<
  TextInputProps,
  "secureTextEntry" | "style"
> & {
  label: string;
  error?: string;
  /** Helper text under the input, hidden while an error is shown. */
  hint?: string;
  isPassword?: boolean;
  /** Set to `false` on password fields to hide the Show/Hide toggle. */
  showPasswordToggle?: boolean;
};

export type TextFieldRef = ComponentRef<typeof TextInput>;

/**
 * Labeled text input with inline error text.
 * When `isPassword` is set, renders a Show/Hide toggle (unless
 * `showPasswordToggle` is `false`) and starts with the value obscured.
 */
export const TextField = forwardRef<TextFieldRef, TextFieldProps>(
  function TextField(
    {
      label,
      error,
      hint,
      isPassword,
      showPasswordToggle = true,
      editable = true,
      ...rest
    },
    ref,
  ) {
    const [passwordVisible, setPasswordVisible] = useState(false);
    const secureTextEntry = isPassword ? !passwordVisible : undefined;

    return (
      <View style={styles.container}>
        <Text style={styles.label}>{label}</Text>
        <View
          style={[
            styles.inputShell,
            error ? styles.inputShellError : null,
            !editable && styles.inputShellDisabled,
          ]}
        >
          <TextInput
            ref={ref}
            editable={editable}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.primary}
            secureTextEntry={secureTextEntry}
            style={styles.input}
            {...rest}
          />
          {isPassword && showPasswordToggle ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                passwordVisible
                  ? appCopy.fields.hidePasswordAccessibilityLabel
                  : appCopy.fields.showPasswordAccessibilityLabel
              }
              hitSlop={spacing[2]}
              onPress={() => setPasswordVisible((visible) => !visible)}
              style={styles.toggle}
            >
              <Text style={styles.toggleLabel}>
                {passwordVisible
                  ? appCopy.fields.hidePassword
                  : appCopy.fields.showPassword}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {error ? (
          <Text style={styles.error}>{error}</Text>
        ) : hint ? (
          <Text style={styles.hint}>{hint}</Text>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    gap: spacing[2],
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
  },
  inputShell: {
    minHeight: layout.inputHeight,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
  },
  inputShellError: {
    borderColor: colors.danger,
  },
  inputShellDisabled: {
    opacity: 0.55,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    paddingVertical: spacing[3],
  },
  toggle: {
    marginLeft: spacing[3],
  },
  toggleLabel: {
    ...typography.label,
    color: colors.primary,
  },
  error: {
    ...typography.caption,
    color: colors.danger,
  },
  hint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
