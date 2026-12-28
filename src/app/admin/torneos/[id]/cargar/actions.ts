"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { calcularPuntosTemporada } from "@/lib/scoring";
import { MINIMO_CLASIFICADOS_PARA_LLAVE } from "@/lib/bracket";
import type { TipoTorneo } from "@/types/enums";

// Orden de desempate cuando dos arqueros igualan en puntajeTotal: primero
// por cantidad de 11's, después por cantidad de 10's.
const ORDEN_CON_DESEMPATE = [
  { puntajeTotal: "desc" as const },
  { cantidad11s: "desc" as const },
  { cantidad10s: "desc" as const },
];

// Guarda el puntaje de UN arquero apenas se completa, sin depender de que
// el resto de la categoría esté cargada ni de que ya se sepa la posición
// final. Reordena automáticamente por puntaje (y desempate por 11's/10's) a
// todos los que ya tienen resultado en la categoría, así la posición se
// ajusta sola a medida que van entrando más puntajes. Si la categoría ya
// tiene una llave generada, no toca las posiciones (ya las define el
// bracket) — solo guarda el puntaje.
export async function guardarPuntajeParcial(
  torneoId: number,
  categoriaId: number,
  arqueroId: number,
  puntajeRonda1: number,
  puntajeRonda2: number | null,
  cantidad11s: number | null = null,
  cantidad10s: number | null = null,
): Promise<{ error?: string }> {
  if (puntajeRonda1 < 0) return { error: "Puntaje inválido." };

  const torneo = await prisma.torneo.findUnique({
    where: { id: torneoId },
    select: { tipo: true, tieneEliminatorias: true },
  });
  if (!torneo) return { error: "Torneo no encontrado." };
  const tipoTorneo = torneo.tipo as TipoTorneo;

  const puntajeTotal = puntajeRonda1 + (puntajeRonda2 ?? 0);

  const tieneLlave = await prisma.eliminatoria.findUnique({
    where: { torneoId_categoriaId: { torneoId, categoriaId } },
    select: { id: true },
  });

  await prisma.$transaction(async (tx) => {
    const existente = await tx.resultado.findUnique({
      where: { arqueroId_torneoId: { arqueroId, torneoId } },
    });

    if (existente) {
      await tx.resultado.update({
        where: { id: existente.id },
        data: { categoriaId, puntajeRonda1, puntajeRonda2, puntajeTotal, cantidad11s, cantidad10s },
      });
    } else {
      await tx.resultado.create({
        data: {
          arqueroId, torneoId, categoriaId,
          puntajeRonda1, puntajeRonda2, puntajeTotal, cantidad11s, cantidad10s,
          // Posición provisoria al fondo de la tabla: se recalcula abajo por
          // puntaje. Si la categoría ya tiene llave, el recálculo se salta y
          // esto queda así hasta que se ordene a mano — por eso no usamos 1,
          // para no mostrar a alguien nuevo como si fuera el 1° puesto.
          posicion: 9999, puntosTemporada: 0, esMedallista: false,
        },
      });
    }

    // Si ya hay bracket para esta categoría, las posiciones 1-4 las define
    // la llave (ver /llaves) — no las pisamos acá, solo se guardó el puntaje.
    if (tieneLlave) return;

    const todos = await tx.resultado.findMany({
      where: { torneoId, categoriaId },
      orderBy: ORDEN_CON_DESEMPATE,
    });

    // Si el torneo tiene eliminatorias y hay suficientes clasificados para
    // armar una llave, el podio (y los puntos de temporada) quedan en espera
    // hasta que se complete la llave o se cierre la categoría sin ella — ver
    // /llaves. La posición de clasificación sigue actualizándose igual,
    // porque de ella se toma el seeding de la llave.
    const esperaEliminatorias =
      torneo.tieneEliminatorias && todos.length >= MINIMO_CLASIFICADOS_PARA_LLAVE;

    for (let i = 0; i < todos.length; i++) {
      const posicion = i + 1;
      const puntosTemporada = esperaEliminatorias ? 0 : calcularPuntosTemporada(posicion, tipoTorneo);
      const esMedallista = esperaEliminatorias ? false : posicion <= 4;
      if (
        todos[i].posicion !== posicion ||
        todos[i].puntosTemporada !== puntosTemporada ||
        todos[i].esMedallista !== esMedallista
      ) {
        await tx.resultado.update({
          where: { id: todos[i].id },
          data: { posicion, esMedallista, puntosTemporada },
        });
      }
    }
  });

  revalidatePath(`/admin/torneos/${torneoId}`);
  revalidatePath(`/admin/torneos/${torneoId}/cargar`);
  return {};
}

export type FilaManual = {
  arqueroId: number;
  posicion: number;
  puntajeRonda1: number;
  puntajeRonda2: number | null;
  cantidad11s: number | null;
  cantidad10s: number | null;
};

export type GuardarResult = {
  creados: number;
  actualizados: number;
  errores: string[];
};

export async function guardarResultadosManual(
  filas: FilaManual[],
  torneoId: number,
  categoriaId: number,
): Promise<GuardarResult> {
  const torneo = await prisma.torneo.findUnique({
    where: { id: torneoId },
    select: { tipo: true, tieneEliminatorias: true },
  });
  if (!torneo) return { creados: 0, actualizados: 0, errores: ["Torneo no encontrado"] };

  const tieneLlave = await prisma.eliminatoria.findUnique({
    where: { torneoId_categoriaId: { torneoId, categoriaId } },
    select: { id: true },
  });

  const tipoTorneo = torneo.tipo as TipoTorneo;
  // Mismo criterio que guardarPuntajeParcial: si el torneo tiene eliminatorias
  // y hay clasificados suficientes para armar una llave, los puntos de
  // temporada quedan en espera hasta que se complete la llave o se cierre
  // la categoría sin ella — salvo que ya exista una llave, en cuyo caso el
  // podio lo define ella (ver /llaves) y acá no se toca.
  const esperaEliminatorias =
    !tieneLlave && torneo.tieneEliminatorias && filas.length >= MINIMO_CLASIFICADOS_PARA_LLAVE;
  let creados = 0;
  let actualizados = 0;
  const errores: string[] = [];

  for (const fila of filas) {
    if (fila.posicion < 1 || fila.puntajeRonda1 < 0) {
      errores.push(`Fila inválida: arquero ${fila.arqueroId}`);
      continue;
    }

    const puntajeTotal    = fila.puntajeRonda1 + (fila.puntajeRonda2 ?? 0);
    const puntosTemporada = esperaEliminatorias ? 0 : calcularPuntosTemporada(fila.posicion, tipoTorneo);
    const esMedallista    = esperaEliminatorias ? false : fila.posicion <= 4;

    try {
      const existe = await prisma.resultado.findUnique({
        where: { arqueroId_torneoId: { arqueroId: fila.arqueroId, torneoId } },
      });

      if (existe) {
        await prisma.resultado.update({
          where: { id: existe.id },
          data: {
            categoriaId,
            puntajeRonda1: fila.puntajeRonda1,
            puntajeRonda2: fila.puntajeRonda2,
            puntajeTotal,
            cantidad11s: fila.cantidad11s,
            cantidad10s: fila.cantidad10s,
            posicion: fila.posicion,
            esMedallista,
            puntosTemporada,
          },
        });
        actualizados++;
      } else {
        await prisma.resultado.create({
          data: {
            arqueroId: fila.arqueroId,
            torneoId,
            categoriaId,
            puntajeRonda1: fila.puntajeRonda1,
            puntajeRonda2: fila.puntajeRonda2,
            puntajeTotal,
            cantidad11s: fila.cantidad11s,
            cantidad10s: fila.cantidad10s,
            posicion: fila.posicion,
            esMedallista,
            puntosTemporada,
          },
        });
        creados++;
      }
    } catch {
      errores.push(`Error al guardar arquero ID ${fila.arqueroId}`);
    }
  }

  revalidatePath(`/admin/torneos/${torneoId}`);
  revalidatePath(`/resultados/${torneoId}`);
  return { creados, actualizados, errores };
}
