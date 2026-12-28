"use server";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

export async function agregarInscripcion(
  torneoId: number,
  formData: FormData
): Promise<{ error?: string }> {
  const nombre          = (formData.get("nombre") as string).trim();
  const apellido        = (formData.get("apellido") as string).trim();
  const email           = (formData.get("email") as string).trim().toLowerCase();
  const categoria       = (formData.get("categoria") as string).trim();
  const dni             = (formData.get("dni") as string | null)?.trim() || null;
  const sexo            = (formData.get("sexo") as string | null)?.trim() || null;
  const club            = (formData.get("club") as string | null)?.trim() || null;
  const telefono        = (formData.get("telefono") as string | null)?.trim() || null;
  const fechaNacStr     = (formData.get("fechaNacimiento") as string | null)?.trim() || null;

  if (!nombre || !apellido || !email || !categoria) {
    return { error: "Nombre, apellido, email y categoría son obligatorios." };
  }
  if (!dni) {
    return { error: "El DNI es obligatorio: todo inscripto tiene que estar cargado como arquero." };
  }
  if (!fechaNacStr) {
    return { error: "La fecha de nacimiento es obligatoria." };
  }

  const fechaNacimiento = new Date(fechaNacStr);
  if (isNaN(fechaNacimiento.getTime())) {
    return { error: "Fecha de nacimiento inválida." };
  }

  // Igual que la inscripción pública: todo participante tiene que quedar
  // cargado como Arquero. Si el DNI ya existe se reutiliza esa ficha; si no,
  // se crea una nueva (hace falta el sexo para darla de alta).
  const arqueroExistente = await prisma.arquero.findUnique({
    where: { dni },
    select: { id: true },
  });
  if (!arqueroExistente && sexo !== "MASCULINO" && sexo !== "FEMENINO") {
    return { error: "Seleccioná el sexo para dar de alta a este arquero nuevo." };
  }

  try {
    await prisma.inscripcion.create({
      data: { torneoId, nombre, apellido, email, categoria, dni, club, telefono, fechaNacimiento },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "Ya existe una inscripción con ese email para este torneo." };
    }
    throw e;
  }

  if (arqueroExistente) {
    try {
      await prisma.arquero.update({
        where: { id: arqueroExistente.id },
        data: { nombre, apellido, email, telefono, activo: true },
      });
    } catch {
      // No bloquear la inscripción ya creada si falla (ej: email duplicado con otro arquero).
    }
  } else {
    try {
      await prisma.arquero.create({
        data: { nombre, apellido, dni, email, telefono, fechaNacimiento, sexo: sexo! },
      });
    } catch (e) {
      console.error("[agregarInscripcion] Error creando ficha de arquero nuevo:", e);
    }
  }

  revalidatePath(`/admin/torneos/${torneoId}/inscriptos`);
  revalidatePath(`/admin/torneos/${torneoId}/patrullas`);
  revalidatePath("/admin/arqueros");
  return {};
}

export async function eliminarInscripcion(id: number, torneoId: number) {
  // Eliminar el miembro de patrulla asociado primero (si existe)
  await prisma.miembroPatrulla.deleteMany({ where: { inscripcionId: id } });
  await prisma.inscripcion.delete({ where: { id } });
  revalidatePath(`/admin/torneos/${torneoId}/inscriptos`);
  revalidatePath(`/admin/torneos/${torneoId}/patrullas`);
}

// Limpieza rápida al cerrar un torneo: borra de una todos los inscriptos que
// ni se presentaron ni pagaron (la ficha de Arquero no se toca).
export async function eliminarNoPresentesNiPagados(torneoId: number): Promise<{ eliminados: number }> {
  const aEliminar = await prisma.inscripcion.findMany({
    where: { torneoId, presente: false, pagado: false },
    select: { id: true },
  });
  const ids = aEliminar.map((i) => i.id);
  if (ids.length > 0) {
    await prisma.miembroPatrulla.deleteMany({ where: { inscripcionId: { in: ids } } });
    await prisma.inscripcion.deleteMany({ where: { id: { in: ids } } });
  }
  revalidatePath(`/admin/torneos/${torneoId}/inscriptos`);
  revalidatePath(`/admin/torneos/${torneoId}/patrullas`);
  return { eliminados: ids.length };
}

export async function togglePagado(id: number, pagado: boolean, torneoId: number) {
  await prisma.inscripcion.update({ where: { id }, data: { pagado } });
  revalidatePath(`/admin/torneos/${torneoId}/inscriptos`);
}

export async function togglePresente(id: number, presente: boolean, torneoId: number) {
  await prisma.inscripcion.update({ where: { id }, data: { presente } });
  revalidatePath(`/admin/torneos/${torneoId}/inscriptos`);
}
