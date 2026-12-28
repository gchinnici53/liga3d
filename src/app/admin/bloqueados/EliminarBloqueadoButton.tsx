"use client";

import { useTransition } from "react";
import { eliminarBloqueado } from "./actions";

export default function EliminarBloqueadoButton({ id, etiqueta }: { id: number; etiqueta: string }) {
  const [isPending, start] = useTransition();

  function handleClick() {
    if (!confirm(`¿Quitar a ${etiqueta} de la lista de bloqueados?`)) return;
    start(() => eliminarBloqueado(id));
  }

  return (
    <button
      onClick={handleClick}
      disabled={isPending}
      className="text-red-400 hover:text-red-600 text-xs px-2 py-1 rounded hover:bg-red-50 transition-colors disabled:opacity-40"
      title="Quitar de la lista"
    >
      {isPending ? "…" : "✕"}
    </button>
  );
}
