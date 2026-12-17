"use client";

import { useRef } from "react";
import { Pencil, X } from "lucide-react";
import ActionForm from "./ActionForm";
import type { FormState } from "@/app/actions/auth";

/** Tombol "ubah" yang membuka form edit (lembar dari bawah di HP, dialog di tengah di desktop). */
export default function EditSheet({ title, action, children }: {
  title: string;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex h-8 items-center gap-1 rounded-full border border-brand/30 px-2.5 text-xs font-medium text-brand dark:text-[#6aa8ff]"
      >
        <Pencil className="size-3" /> ubah
      </button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="edit-sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-0 text-slate-900 backdrop:bg-black/50 md:m-auto md:max-w-lg md:rounded-3xl dark:bg-navy-900 dark:text-slate-100"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-inherit px-4 py-3 dark:border-white/5">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" aria-label="Tutup" onClick={() => ref.current?.close()} className="rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-white/5">
            <X className="size-5" />
          </button>
        </div>
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ActionForm action={action} submitLabel="Simpan perubahan" onSuccess={() => setTimeout(() => ref.current?.close(), 600)}>
            {children}
          </ActionForm>
        </div>
      </dialog>
    </>
  );
}
