"use client";

import { useTransition } from "react";

export default function DeleteButton({ onDelete, what }: { onDelete: () => Promise<void>; what: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="inline-flex h-8 items-center rounded-full border border-red-500/30 px-2.5 text-xs font-medium text-red-600 disabled:opacity-50 dark:text-red-400"
      onClick={() => {
        if (confirm(`Hapus ${what}?`)) start(() => onDelete());
      }}
    >
      {pending ? "..." : "hapus"}
    </button>
  );
}
