"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormState, useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/types";
import { buttonClass, cx } from "./ui";
import { PlusIcon, XIcon } from "./icons";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "primary",
  size = "md",
  className,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, size, className)}>
      {pending ? pendingText : children}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useFormState(action, {} as ActionState);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && state.message && (
        <p role="status" className="mt-3 text-sm text-emerald-700">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** A button that opens a modal dialog containing a server-action form. */
export function ModalForm({
  label,
  title,
  description,
  action,
  children,
  submitLabel = "Save",
  variant = "primary",
  size = "md",
  icon = true,
  wide = false,
}: {
  label: ReactNode;
  title: string;
  description?: ReactNode;
  action: Action;
  children: ReactNode;
  submitLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "dark";
  size?: "sm" | "md";
  icon?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(0);
  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setKey((k) => k + 1);
          ref.current?.showModal();
        }}
        className={buttonClass(variant, size)}
      >
        {icon && <PlusIcon size={16} />}
        {label}
      </button>
      <dialog
        ref={ref}
        className={cx(
          "m-auto w-[calc(100%-2rem)] rounded-2xl border border-stone-200 bg-white p-0 text-stone-900 shadow-lift backdrop:bg-stone-950/40",
          wide ? "max-w-2xl" : "max-w-lg"
        )}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
      >
        <div className="max-h-[85vh] overflow-y-auto p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">{title}</h2>
              {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
            </div>
            <button type="button" onClick={close} className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Close">
              <XIcon size={18} />
            </button>
          </div>
          <ActionForm key={key} action={action} resetOnSuccess onSuccess={close}>
            <div className="space-y-4">{children}</div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={close} className={buttonClass("secondary")}>
                Cancel
              </button>
              <SubmitButton>{submitLabel}</SubmitButton>
            </div>
          </ActionForm>
        </div>
      </dialog>
    </>
  );
}

/** Submit button that asks for confirmation first (for deletes). */
export function ConfirmSubmit({
  message,
  children,
  className,
}: {
  message: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
