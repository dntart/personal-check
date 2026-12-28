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
 * se hizo.
 *
 * "Abrir WhatsApp" es un <a href> real, NO un window.open() desde JS — en
 * mobile (el caso de uso real de esto) varios navegadores bloquean
 * window.open silenciosamente, mientras que un click directo del usuario
 * sobre un link nunca se bloquea. Bug real reportado por Dante: con
 * window.open, la novedad quedaba marcada como notificada pero WhatsApp
 * nunca se abría.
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

  const linkWhatsapp = construirLinkWhatsapp(telefono, mensaje);

  function marcarComoCompartida() {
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
            <a
              href={linkWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              onClick={marcarComoCompartida}
              className="rounded-sm bg-acento px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Abrir WhatsApp
            </a>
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
