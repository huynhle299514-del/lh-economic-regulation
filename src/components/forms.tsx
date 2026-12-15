"use client";

import * as React from "react";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Search } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { initialState, type ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const FormCtx = React.createContext<ActionState>(initialState);
export const useFormState = () => React.useContext(FormCtx);

/** Form bound to a server action; shows field errors, toasts, calls onSuccess. */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess,
  refresh = true,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  onSuccess?: (s: ActionState) => void;
  resetOnSuccess?: boolean;
  refresh?: boolean;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state.ts) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) ref.current?.reset();
      if (refresh) router.refresh();
      onSuccess?.(state);
    } else if (state.message) {
      toast.error(state.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ts]);
  return (
    <FormCtx.Provider value={state}>
      <form ref={ref} action={formAction} className={cn("grid gap-4", className)} noValidate>
        {!state.ok && state.message && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {state.message}
          </div>
        )}
        {children}
      </form>
    </FormCtx.Provider>
  );
}

export function SubmitButton({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
};

function FieldShell({ name, label, hint, required, className, children }: FieldProps & { children: React.ReactNode }) {
  const state = useFormState();
  const err = state.fieldErrors?.[name];
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={`f-${name}`}>
        {label}
        {required && <span aria-hidden="true" className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {err ? (
        <p id={`f-${name}-err`} className="text-xs text-destructive">
          {err}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function useValue(name: string, fallback?: string | number | null) {
  const state = useFormState();
  return state.values?.[name] ?? (fallback === null || fallback === undefined ? "" : String(fallback));
}

export function TextField({
  defaultValue,
  type = "text",
  placeholder,
  multiline,
  ...f
}: FieldProps & { defaultValue?: string | number | null; type?: string; placeholder?: string; multiline?: boolean }) {
  const state = useFormState();
  const v = useValue(f.name, defaultValue);
  const common = {
    id: `f-${f.name}`,
    name: f.name,
    defaultValue: v,
    placeholder,
    "aria-invalid": !!state.fieldErrors?.[f.name] || undefined,
    "aria-describedby": state.fieldErrors?.[f.name] ? `f-${f.name}-err` : undefined,
  };
  return (
    <FieldShell {...f}>
      {multiline ? <Textarea key={state.ts} {...common} /> : <Input key={state.ts} type={type} {...common} />}
    </FieldShell>
  );
}

export function SelectField({
  options,
  defaultValue,
  emptyLabel,
  ...f
}: FieldProps & {
  options: { value: string; label: string }[];
  defaultValue?: string | number | null;
  emptyLabel?: string;
}) {
  const state = useFormState();
  const v = useValue(f.name, defaultValue);
  return (
    <FieldShell {...f}>
      <Select key={state.ts} id={`f-${f.name}`} name={f.name} defaultValue={v} aria-invalid={!!state.fieldErrors?.[f.name] || undefined}>
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </FieldShell>
  );
}

export type PickOption = { id: string; code?: string | null; label: string; meta?: string; tone?: "warn" | "ok" };

/** Searchable multi-select that submits each choice as a repeated hidden input. */
export function LinkPicker({
  name,
  label,
  options,
  defaultSelected = [],
  hint,
  required,
  emptyText = "Chưa có mục nào để liên kết.",
}: {
  name: string;
  label: string;
  options: PickOption[];
  defaultSelected?: string[];
  hint?: string;
  required?: boolean;
  emptyText?: string;
}) {
  const state = useFormState();
  const [selected, setSelected] = useState<string[]>(defaultSelected);
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter((o) => (o.label + " " + (o.code ?? "")).toLowerCase().includes(s)) : options;
  }, [q, options]);
  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  return (
    <FieldShell name={name} label={`${label} (${selected.length})`} hint={hint} required={required}>
      {selected.map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
      <div
        className={cn("rounded-md border", state.fieldErrors?.[name] && "border-destructive")}
        aria-invalid={!!state.fieldErrors?.[name] || undefined}
      >
        {options.length > 6 && (
          <div className="flex items-center gap-2 border-b px-2">
            <Search className="size-3.5 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm…"
              aria-label={`Tìm ${label}`}
              className="h-8 w-full bg-transparent text-sm outline-none"
            />
          </div>
        )}
        <div className="max-h-48 overflow-y-auto p-1">
          {options.length === 0 && <p className="px-2 py-3 text-xs text-muted-foreground">{emptyText}</p>}
          {shown.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-start gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={selected.includes(o.id)}
                onChange={() => toggle(o.id)}
              />
              <span className="min-w-0 flex-1">
                {o.code && <span className="mr-1.5 font-mono text-xs text-muted-foreground">{o.code}</span>}
                {o.label}
                {o.meta && (
                  <span className={cn("ml-1.5 text-xs", o.tone === "warn" ? "text-amber-700" : o.tone === "ok" ? "text-emerald-700" : "text-muted-foreground")}>
                    {o.meta}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      </div>
    </FieldShell>
  );
}

/** Button opening a dialog that holds a form; closes on success. */
export function FormDialog({
  trigger,
  title,
  description,
  action,
  children,
  submitLabel = "Lưu",
  wide,
}: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  action: Action;
  children: React.ReactNode;
  submitLabel?: string;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={wide ? "max-w-2xl" : undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {open && (
          <ActionForm action={action} onSuccess={() => setOpen(false)}>
            {children}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Hủy
              </Button>
              <SubmitButton>{submitLabel}</SubmitButton>
            </div>
          </ActionForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Confirmation dialog for destructive or significant actions. */
export function ConfirmAction({
  action,
  fields,
  trigger,
  title,
  description,
  confirmLabel = "Xác nhận",
  destructive,
  onDone,
  children,
}: {
  action: Action;
  fields: Record<string, string>;
  trigger: React.ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
  onDone?: () => void;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {open && (
          <ActionForm
            action={action}
            onSuccess={() => {
              setOpen(false);
              onDone?.();
            }}
          >
            {Object.entries(fields).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            {children}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Hủy
              </Button>
              <SubmitButton variant={destructive ? "destructive" : "default"}>{confirmLabel}</SubmitButton>
            </div>
          </ActionForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Small inline form (single button) bound to a server action, e.g. status moves. */
export function InlineAction({
  action,
  fields,
  children,
  variant = "outline",
  size = "sm",
  title,
}: {
  action: Action;
  fields: Record<string, string>;
  children: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  title?: string;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const router = useRouter();
  useEffect(() => {
    if (!state.ts) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      router.refresh();
    } else if (state.message) toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ts]);
  return (
    <form action={formAction} className="inline">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton variant={variant} size={size} title={title}>
        {children}
      </SubmitButton>
    </form>
  );
}
