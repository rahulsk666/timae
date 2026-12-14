import { z } from "zod";

export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Give the event a title")
      .max(200, "Keep the title under 200 characters"),
    description: z.string().trim().max(4000).nullable().optional(),
    location: z.string().trim().max(300).nullable().optional(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    allDay: z.boolean().optional(),
    timezone: z.string().trim().max(100).optional(),
    status: z
      .enum(["confirmed", "tentative", "cancelled"])
      .optional(),
    reminderMinutes: z.number().int().min(0).max(10080).nullable().optional(),
  })
  .refine((value) => new Date(value.endsAt) >= new Date(value.startsAt), {
    message: "The event must end after it starts",
    path: ["endsAt"],
  });

export const updateEventSchema = createEventSchema;

export type CreateEventValues = z.infer<typeof createEventSchema>;
