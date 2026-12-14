import { z } from "zod";

export const createTodoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the todo a title")
    .max(200, "Keep the title under 200 characters"),
  notes: z
    .string()
    .trim()
    .max(2000, "Keep notes under 2000 characters")
    .optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date")
    .optional(),
  priority: z.number().int().min(0).max(3).optional(),
});

export const updateTodoSchema = createTodoSchema.partial();

export type CreateTodoValues = z.infer<typeof createTodoSchema>;
export type UpdateTodoValues = z.infer<typeof updateTodoSchema>;
