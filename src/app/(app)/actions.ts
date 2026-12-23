"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { obtenerSesion } from "@/lib/supabase/sesion";
import { registrarAuditoria } from "@/lib/personal/auditoria";
import { actualizarNotaOrganizacionSchema } from "@/lib/validations/notas";

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type EstadoNotaOrganizacion = { error: string } | null;

/**
 * Nota/reglamento corto de la organización (AGREGADO 2026-12-23): solo el
 * Admin de organización la edita — RLS ya lo bloquea igual (ver migración
 * 20261223_personalcheck_nota_organizacion.sql), esto es el mensaje claro
 * para quien no tiene permiso.
 */
export async function actualizarNotaOrganizacion(
  _estadoPrevio: EstadoNotaOrganizacion,
  formData: FormData,
): Promise<EstadoNotaOrganizacion> {
  const sesion = await obtenerSesion();
  if (!sesion || sesion.tipo !== "admin" || sesion.rol !== "admin") {
    return { error: "No tenés permiso para hacer esto." };
  }

  const parsed = actualizarNotaOrganizacionSchema.safeParse({
    texto: formData.get("texto"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("notas_organizacion").upsert({
    organizacion_id: sesion.organizacionId,
    texto: parsed.data.texto,
    actualizada_por: sesion.id,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return { error: "No se pudo guardar la nota." };
  }

  await registrarAuditoria(supabase, {
    organizacionId: sesion.organizacionId,
    adminId: sesion.id,
    accion: "editar",
    entidad: "nota_organizacion",
    entidadId: sesion.organizacionId,
    datosNuevos: { texto: parsed.data.texto },
  });

  revalidatePath("/", "layout");
  return null;
}
