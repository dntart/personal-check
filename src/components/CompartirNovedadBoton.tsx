"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { marcarNovedadNotificada } from "@/app/(app)/personal/[id]/novedad/actions";
import { construirLinkWhatsapp } from "@/lib/personal/whatsapp";

/**
 * Botón "Compartir" en cada novedad (a pedido de Dante, 2026-12-28): abre
 * WhatsApp con el mensaje ya armado y, al mismo tiempo, marca la novedad
 * como notificada. El link se abre ANTES del fetch del server action (no
 * después de un await) para que el navegador no lo bloquee como pop-up.
 */
export function CompartirNovedadBoton({
  operarioId,
  movimientoId,
  telefono,
  mensaje,
  notificadaEnInicial,
}: {
  operarioId: string;
  movimientoId: string;
  telefono: string | null;
  mensaje: string;
  notificadaEnInicial: string | null;
}) {
  const [notificadaEn, setNotificadaEn] = useState(notificadaEnInicial);
  const [, startTransition] = useTransition();

  if (!telefono) {
    return (
      <Link
        href={`/personal/${operarioId}/editar`}
        className="mt-1 mr-3 inline-block text-xs text-acento underline transition-opacity hover:opacity-70"
      >
        Agregá un teléfono para compartir
      </Link>
    );
  }

  function compartir() {
    window.open(
      construirLinkWhatsapp(telefono!, mensaje),
      "_blank",
      "noopener,noreferrer",
    );
    startTransition(async () => {
      const resultado = await marcarNovedadNotificada(movimientoId);
      if ("notificadaEn" in resultado) setNotificadaEn(resultado.notificadaEn);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={compartir}
        className="mt-1 mr-3 inline-block text-xs text-acento underline transition-opacity hover:opacity-70"
      >
        {notificadaEn ? "Volver a compartir" : "Compartir por WhatsApp"}
      </button>
      {notificadaEn && (
        <p className="mt-1 text-xs opacity-60">
          ✓ Notificada el{" "}
          {new Date(notificadaEn).toLocaleString("es-AR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      )}
    </>
  );
}
