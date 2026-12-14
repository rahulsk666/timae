import { getDatabase } from "@/db";
import { createId } from "@/lib/id";
import { todayKey } from "@/lib/date";
import { enqueueMutation } from "@/sync";

import type {
  Todo,
  UpdateTodoInput,
} from "../schema/todo.types";
import type { TodoRepository } from "./todo.interface";

type TodoRow = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string;
  completed_at: string | null;
  priority: number;
  position: number;
  cloud_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function mapTodo(row: TodoRow): Todo {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    dueDate: row.due_date,
    completedAt: row.completed_at,
    priority: row.priority,
    position: row.position,
    cloudUserId: row.cloud_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

async function findById(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TodoRow>(
    "SELECT * FROM todos WHERE id = ? AND deleted_at IS NULL",
    id,
  );

  return row ? mapTodo(row) : null;
}

export const todoLocalRepository: TodoRepository = {
  async listToday(cloudUserId, today) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TodoRow>(
      `SELECT * FROM todos
       WHERE deleted_at IS NULL
         AND completed_at IS NULL
         AND due_date <= ?
         AND cloud_user_id IS ?
       ORDER BY due_date ASC, position ASC, created_at ASC`,
      today,
      cloudUserId,
    );

    return rows.map(mapTodo);
  },

  async listForDay(cloudUserId, day) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<TodoRow>(
      `SELECT * FROM todos
       WHERE deleted_at IS NULL
         AND due_date = ?
         AND cloud_user_id IS ?
       ORDER BY position ASC, created_at ASC`,
      day,
      cloudUserId,
    );

    return rows.map(mapTodo);
  },

  async create(cloudUserId, input) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const id = createId();
    const dueDate = input.dueDate ?? todayKey();

    const positionRow = await db.getFirstAsync<{ next: number }>(
      `SELECT COALESCE(MAX(position), -1) + 1 AS next
       FROM todos
       WHERE cloud_user_id IS ?`,
      cloudUserId,
    );

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO todos
           (id, title, notes, due_date, priority, position,
            cloud_user_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        input.title.trim(),
        input.notes?.trim() || null,
        dueDate,
        input.priority ?? 0,
        positionRow?.next ?? 0,
        cloudUserId,
        now,
        now,
      );

      await enqueueMutation(db, {
        entity: "todos",
        entityId: id,
        operation: "upsert",
        cloudUserId,
      });
    });

    const created = await findById(id);

    if (!created) {
      throw new Error("Todo was not saved");
    }

    return created;
  },

  async update(id, input: UpdateTodoInput) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (input.title !== undefined) {
      fields.push("title = ?");
      values.push(input.title.trim());
    }

    if (input.notes !== undefined) {
      fields.push("notes = ?");
      values.push(input.notes?.trim() || null);
    }

    if (input.dueDate !== undefined) {
      fields.push("due_date = ?");
      values.push(input.dueDate);
    }

    if (input.priority !== undefined) {
      fields.push("priority = ?");
      values.push(input.priority);
    }

    if (input.position !== undefined) {
      fields.push("position = ?");
      values.push(input.position);
    }

    if (input.completedAt !== undefined) {
      fields.push("completed_at = ?");
      values.push(input.completedAt);
    }

    if (fields.length === 0) {
      return findById(id);
    }

    const cloudUserRow = await db.getFirstAsync<{
      cloud_user_id: string | null;
    }>("SELECT cloud_user_id FROM todos WHERE id = ? AND deleted_at IS NULL", id);

    if (!cloudUserRow) {
      return null;
    }

    fields.push("updated_at = ?");
    values.push(now);

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE todos SET ${fields.join(", ")} WHERE id = ?`,
        ...values,
        id,
      );

      await enqueueMutation(db, {
        entity: "todos",
        entityId: id,
        operation: "upsert",
        cloudUserId: cloudUserRow.cloud_user_id,
      });
    });

    return findById(id);
  },

  async setCompleted(id, completed) {
    return todoLocalRepository.update(id, {
      completedAt: completed ? new Date().toISOString() : null,
    });
  },

  async remove(id) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const row = await db.getFirstAsync<{
      cloud_user_id: string | null;
    }>("SELECT cloud_user_id FROM todos WHERE id = ? AND deleted_at IS NULL", id);

    if (!row) {
      return;
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        "UPDATE todos SET deleted_at = ?, updated_at = ? WHERE id = ?",
        now,
        now,
        id,
      );

      await enqueueMutation(db, {
        entity: "todos",
        entityId: id,
        operation: "delete",
        cloudUserId: row.cloud_user_id,
      });
    });
  },
};
