"use server";

import {
  existeCuentaActiva,
  generarLinkInvitacion,
} from "@/lib/supabase/admin-api";
import { enviarEmail } from "@/lib/resend";
import { recuperarContrasenaSchema } from "@/lib/validations/auth";

export type EstadoRecuperarContrasena = { error: string } | { enviado: true };

const RESPUESTA_GENERICA: EstadoRecuperarContrasena = { enviado: true };

/**
 * Siempre devuelve la misma respuesta exista o no la cuenta — si dijéramos
 * "ese email no está registrado" cualquiera podría usar este formulario
 * para averiguar qué emails son admins/supervisores de PersonalCheck.
 */
export async function recuperarContrasena(
  _estadoPrevio: EstadoRecuperarContrasena | null,
  formData: FormData,
): Promise<EstadoRecuperarContrasena> {
  const parsed = recuperarContrasenaSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { error: "Ingresá un email válido." };
  }
  const { email } = parsed.data;

  const activa = await existeCuentaActiva(email);
  if (!activa) return RESPUESTA_GENERICA;

  const resultado = await generarLinkInvitacion(email);
  if ("error" in resultado) {
    console.error("No se pudo generar link de recuperación:", resultado.error);
    return RESPUESTA_GENERICA;
  }

  await enviarEmail({
    to: [email],
    subject: "Restablecer tu contraseña de PersonalCheck",
    text:
      `Pediste restablecer tu contraseña de PersonalCheck.\n\n` +
      `Entrá a este link para elegir una nueva:\n${resultado.link}\n\n` +
      `Si no fuiste vos, ignorá este mensaje.`,
  });

  return RESPUESTA_GENERICA;
}
