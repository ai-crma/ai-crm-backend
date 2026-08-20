import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export const mongoIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID");

export function parsePagination(query: Record<string, unknown>) {
  const result = paginationSchema.safeParse(query);
  if (!result.success) {
    return { page: 1, limit: 20, sort: undefined, order: "desc" as const };
  }
  return result.data;
}

export function buildSortObject(sort: string | undefined, order: "asc" | "desc"): Record<string, 1 | -1> {
  if (!sort) return { createdAt: -1 };
  return { [sort]: order === "asc" ? 1 : -1 };
}

export function buildPaginationMeta(total: number, page: number, limit: number) {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
