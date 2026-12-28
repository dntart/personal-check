"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { marcarNovedadNotificada } from "@/app/(app)/personal/[id]/novedad/actions";
import { construirLinkWhatsapp } from "@/lib/personal/whatsapp";

/**
 * Botón "Compartir" en cada novedad (a pedido de Dante, 2026-12-28; con
 * previsualización agregada el mismo día porque "no puedo ver como se envia
 * el mensaje"). Antes de abrir WhatsApp muestra el texto exacto que se va a
 * mandar; al confirmar, abre WhatsApp y marca la novedad como notificada,
 * con una confirmación visible ("✓ Compartido...") para que quede claro que
 * se hizo. El link se abre ANTES del fetch del server action (no después de
 * un await) para que el navegador no lo bloquee como pop-up.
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
  const [previsualizando, setPrevisualizando] = useState(false);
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

  function abrirWhatsapp() {
    window.open(
      construirLinkWhatsapp(telefono!, mensaje),
      "_blank",
      "noopener,noreferrer",
    );
    setPrevisualizando(false);
    startTransition(async () => {
      const resultado = await marcarNovedadNotificada(movimientoId);
      if ("notificadaEn" in resultado) setNotificadaEn(resultado.notificadaEn);
    });
  }

  return (
    <div className="mt-1 mr-3 inline-block align-top">
      <button
        type="button"
        onClick={() => setPrevisualizando((v) => !v)}
        className="text-xs text-acento underline transition-opacity hover:opacity-70"
      >
        {notificadaEn ? "Volver a compartir" : "Compartir por WhatsApp"}
      </button>

      {notificadaEn && (
        <p className="mt-1 text-xs font-medium text-positivo">
          ✓ Compartido por WhatsApp el{" "}
          {new Date(notificadaEn).toLocaleString("es-AR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      )}

      {previsualizando && (
        <div className="mt-2 w-72 max-w-full rounded-sm border border-borde bg-papel p-3">
          <p className="mb-1.5 text-xs font-medium opacity-70">
            Así se va a enviar:
          </p>
          <p className="rounded-sm bg-superficie p-2 text-xs whitespace-pre-wrap">
            {mensaje}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={abrirWhatsapp}
              className="rounded-sm bg-acento px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Abrir WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setPrevisualizando(false)}
              className="rounded-sm border border-borde px-3 py-1.5 text-xs hover:bg-superficie"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
