"use client";

import { useTransition } from "react";
import { eliminarNoPresentesNiPagados } from "./actions";

export default function EliminarNoPresentesButton({ torneoId, cantidad }: { torneoId: number; cantidad: number }) {
  const [isPending, start] = useTransition();

  function handleClick() {
    if (!confirm(`¿Eliminar ${cantidad} inscripto(s) que no se presentaron ni pagaron? No se puede deshacer.`)) return;
    start(async () => { await eliminarNoPresentesNiPagados(torneoId); });
  }

  return (
    <button
      onClick={handleClick}
      disabled={isPending}
      className="inline-flex items-center gap-2 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
      title="Elimina de una a todos los que no se presentaron ni pagaron"
    >
      {isPending ? "Eliminando..." : `✕ Borrar ${cantidad} sin presente/pago`}
    </button>
  );
}
