import type { PostgrestError } from "@supabase/supabase-js";
import type { z } from "zod";

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** echo of submitted values so forms keep input after a failed submit */
  values?: Record<string, string>;
  ts?: number;
};

export const initialState: ActionState = { ok: false };

export function formValues(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !(k in out)) out[k] = v;
  return out;
}

export function zodFail(error: z.ZodError, fd: FormData): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, message: "Vui lòng kiểm tra lại các trường được đánh dấu.", fieldErrors, values: formValues(fd), ts: Date.now() };
}

/** Translate database errors into messages a business owner can act on. */
export function dbMessage(error: PostgrestError | { message: string; code?: string } | null): string {
  if (!error) return "Đã xảy ra lỗi không xác định.";
  const code = "code" in error ? error.code : undefined;
  if (code === "P0001" || code === "P0002") return error.message; // our own Vietnamese messages
  if (code === "42501") {
    return /[ạ-ỹ]/i.test(error.message) ? error.message : "Bạn không có quyền thực hiện thao tác này.";
  }
  if (code === "23503") {
    return "Không thể xóa vì bản ghi này đang được liên kết với dữ liệu khác (bằng chứng, phát hiện, quyết định…). Hãy lưu trữ thay vì xóa.";
  }
  if (code === "23505") return "Đã tồn tại bản ghi với giá trị này (trùng tên hoặc trùng mã).";
  if (code === "23514") return "Dữ liệu không hợp lệ theo quy tắc của hệ thống.";
  if (code === "22P02") return "Giá trị không đúng định dạng.";
  return "Không thể lưu dữ liệu. Vui lòng thử lại.";
}

export function fail(message: string, fd?: FormData): ActionState {
  return { ok: false, message, values: fd ? formValues(fd) : undefined, ts: Date.now() };
}
export function success(message: string): ActionState {
  return { ok: true, message, ts: Date.now() };
}
