"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type TorneoFormState = { error?: string };

export async function crearTorneo(
  temporadaId: number,
  _prev: TorneoFormState,
  formData: FormData
): Promise<TorneoFormState> {
  const nombre = (formData.get("nombre") as string).trim();
  const lugar  = (formData.get("lugar") as string).trim();
  const fecha  = formData.get("fecha") as string;
  const tipo   = formData.get("tipo") as string;
  const tieneEliminatorias = formData.get("tieneEliminatorias") === "on";

  if (!nombre) return { error: "El nombre es obligatorio." };
  if (!lugar)  return { error: "El lugar es obligatorio." };
  if (!fecha)  return { error: "La fecha es obligatoria." };
  if (tipo !== "REGULAR" && tipo !== "FINAL") return { error: "Tipo inválido." };

  if (tipo === "FINAL") {
    const finalExiste = await prisma.torneo.findFirst({
      where: { temporadaId, tipo: "FINAL" },
    });
    if (finalExiste) return { error: "Esta temporada ya tiene un torneo FINAL." };
  }

  const horario     = (formData.get("horario") as string | null)?.trim() || null;
  const direccion   = (formData.get("direccion") as string | null)?.trim() || null;
  const maxStr      = formData.get("maxInscriptos") as string | null;
  const maxInscriptos = maxStr ? parseInt(maxStr, 10) : 130;
  const valorStr    = formData.get("valor") as string | null;
  const valor       = valorStr && valorStr.trim() !== "" ? parseInt(valorStr, 10) : null;
  const notas       = (formData.get("notas") as string | null)?.trim() || null;

  await prisma.torneo.create({
    data: { nombre, lugar, fecha: new Date(fecha), tipo, temporadaId, horario, direccion, maxInscriptos, valor, notas, tieneEliminatorias },
  });

  revalidatePath(`/admin/temporadas/${temporadaId}`);
  redirect(`/admin/temporadas/${temporadaId}`);
}
