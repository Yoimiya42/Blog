import { TaskItem, TaskList } from "@tiptap/extension-list";

/**
 * Schema v2 task lists (FR-ADMIN-25). `nested: false` keeps the item content
 * to paragraphs, matching the shared schema. The bundled input rule turns
 * `[ ] ` and `[x] ` into an item. The editor's own item element carries no
 * `data-type`, which the shared prose styles select, so it is set here.
 */
export const ArticleTaskList = TaskList;

export const ArticleTaskItem = TaskItem.configure({
  nested: false,
  HTMLAttributes: { "data-type": "taskItem" },
});
