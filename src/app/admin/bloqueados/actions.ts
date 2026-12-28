"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function agregarBloqueado(formData: FormData): Promise<{ error?: string }> {
  const dni    = (formData.get("dni") as string | null)?.trim() || null;
  const email  = (formData.get("email") as string | null)?.trim().toLowerCase() || null;
  const motivo = (formData.get("motivo") as string | null)?.trim() || null;

  if (!dni && !email) {
    return { error: "Ingresá al menos un DNI o un email." };
  }

  await prisma.arqueroBloqueado.create({ data: { dni, email, motivo } });

  revalidatePath("/admin/bloqueados");
  return {};
}

export async function eliminarBloqueado(id: number): Promise<void> {
  await prisma.arqueroBloqueado.delete({ where: { id } });
  revalidatePath("/admin/bloqueados");
}
