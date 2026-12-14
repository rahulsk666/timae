import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState } from "@/components/empty-state";
import { ScreenHeader } from "@/components/screen-header";
import { appCopy } from "@/lib/appcopy";
import {
  formatDateLabel,
  formatLongDate,
  todayKey,
} from "@/lib/date";
import {
  useCreateTodo,
  useDeleteTodo,
  useTodayTodos,
  useToggleTodo,
} from "@/modules/todos/hooks/todo.hooks";
import { createTodoSchema } from "@/modules/todos/schema/todo.schema";
import { colors, radius, spacing, typography } from "@/theme";

export default function TodayScreen() {
  const day = todayKey();
  const [title, setTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const todosQuery = useTodayTodos();
  const createTodo = useCreateTodo();
  const toggleTodo = useToggleTodo();
  const deleteTodo = useDeleteTodo();

  const handleAdd = () => {
    const parsed = createTodoSchema.safeParse({ title, dueDate: day });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? appCopy.today.addError);
      return;
    }

    setFormError(null);
    createTodo.mutate(parsed.data, {
      onSuccess: () => setTitle(""),
    });
  };

  const actionError = toggleTodo.isError
    ? appCopy.today.toggleError
    : deleteTodo.isError
      ? appCopy.today.deleteError
      : null;

  const todos = todosQuery.data ?? [];

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          eyebrow={formatLongDate()}
          title={appCopy.today.title}
          subtitle={appCopy.today.subtitle}
        />

        <View style={styles.composer}>
          <TextInput
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (formError) {
                setFormError(null);
              }
            }}
            onSubmitEditing={handleAdd}
            placeholder={appCopy.today.addPlaceholder}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.primary}
            returnKeyType="done"
            maxLength={200}
            style={styles.composerInput}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={appCopy.today.addAction}
            disabled={!title.trim() || createTodo.isPending}
            onPress={handleAdd}
            style={({ pressed }) => [
              styles.addButton,
              (!title.trim() || createTodo.isPending) && styles.addButtonDisabled,
              pressed && styles.addButtonPressed,
            ]}
          >
            {createTodo.isPending ? (
              <ActivityIndicator color={colors.textInverse} size="small" />
            ) : (
              <Text style={styles.addButtonLabel}>
                {appCopy.today.addAction}
              </Text>
            )}
          </Pressable>
        </View>

        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        {createTodo.isError ? (
          <Text style={styles.error}>{appCopy.today.addError}</Text>
        ) : null}
        {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

        {todosQuery.isPending ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingLabel}>{appCopy.today.loading}</Text>
          </View>
        ) : todos.length === 0 ? (
          <EmptyState
            title={appCopy.today.emptyTitle}
            hint={appCopy.today.emptyHint}
          />
        ) : (
          <View style={styles.list}>
            {todos.map((todo) => {
              const overdue = todo.dueDate < day;

              return (
                <View key={todo.id} style={styles.todoRow}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: false }}
                    accessibilityLabel={
                      appCopy.today.completeAccessibilityLabel
                    }
                    hitSlop={spacing[2]}
                    onPress={() =>
                      toggleTodo.mutate({ id: todo.id, completed: true })
                    }
                    style={({ pressed }) => [
                      styles.checkbox,
                      pressed && styles.checkboxPressed,
                    ]}
                  />

                  <View style={styles.todoBody}>
                    <Text style={styles.todoTitle}>{todo.title}</Text>
                    {todo.notes ? (
                      <Text style={styles.todoNotes}>{todo.notes}</Text>
                    ) : null}
                    {overdue ? (
                      <Text style={styles.overdue}>
                        {appCopy.today.overdueLabel} ·{" "}
                        {formatDateLabel(todo.dueDate)}
                      </Text>
                    ) : null}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={appCopy.today.deleteAccessibilityLabel}
                    hitSlop={spacing[2]}
                    onPress={() => deleteTodo.mutate(todo.id)}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      pressed && styles.deleteButtonPressed,
                    ]}
                  >
                    <Text style={styles.deleteGlyph}>×</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[10],
    gap: spacing[5],
  },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  composerInput: {
    flex: 1,
    minHeight: 52,
    ...typography.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  addButton: {
    height: 52,
    minWidth: 72,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[4],
  },
  addButtonDisabled: {
    opacity: 0.45,
  },
  addButtonPressed: {
    opacity: 0.8,
  },
  addButtonLabel: {
    ...typography.bodyMedium,
    color: colors.textInverse,
  },
  list: {
    gap: spacing[2],
  },
  todoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[4],
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: colors.borderStrong,
    marginTop: 1,
  },
  checkboxPressed: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  todoBody: {
    flex: 1,
    gap: spacing[1],
  },
  todoTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  todoNotes: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  overdue: {
    ...typography.captionMedium,
    color: colors.warning,
  },
  deleteButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  deleteButtonPressed: {
    backgroundColor: colors.dangerSoft,
  },
  deleteGlyph: {
    ...typography.h3,
    color: colors.textTertiary,
    lineHeight: 24,
  },
  loading: {
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[8],
  },
  loadingLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
});
