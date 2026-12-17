"use client";

import { useTransition } from "react";

export default function DeleteButton({ onDelete, what }: { onDelete: () => Promise<void>; what: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-xs text-red-600 underline disabled:opacity-50 dark:text-red-400"
      onClick={() => {
        if (confirm(`Hapus ${what}?`)) start(() => onDelete());
      }}
    >
      {pending ? "..." : "hapus"}
    </button>
  );
}
