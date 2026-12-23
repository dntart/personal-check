"use client";

import { useActionState, useState } from "react";
import {
  actualizarNotaOrganizacion,
  type EstadoNotaOrganizacion,
} from "@/app/(app)/actions";
import { formatearFechaLarga } from "@/lib/personal/reglas";

export function NotaOrganizacion({
  texto,
  actualizadaEn,
  puedeEditar,
}: {
  texto: string | null;
  actualizadaEn: string | null;
  puedeEditar: boolean;
}) {
  // Colapsado por defecto (AGREGADO 2026-12-23, a pedido de Dante: "ocupa
  // mucho espacio") — una franja de color que se toca para abrir/cerrar.
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [estado, formAction, enviando] = useActionState<
    EstadoNotaOrganizacion,
    FormData
  >(actualizarNotaOrganizacion, null);

  // El server action revalida la página al guardar — cuando llegan props
  // nuevas desde el servidor, el guardado funcionó: se cierra la edición.
  // Ajuste de estado durante el render (no en un efecto) siguiendo el
  // patrón recomendado por React para "resetear estado cuando cambia una
  // prop" (evita el cascading render de hacerlo en un useEffect).
  const [ultimaProp, setUltimaProp] = useState({ texto, actualizadaEn });
  if (
    ultimaProp.texto !== texto ||
    ultimaProp.actualizadaEn !== actualizadaEn
  ) {
    setUltimaProp({ texto, actualizadaEn });
    setEditando(false);
  }

  if (!texto && !puedeEditar) return null;

  return (
    <div className="border-b border-borde">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="flex w-full items-center justify-between gap-2 bg-acento px-4 py-2 text-left text-sm font-medium text-white sm:px-6"
      >
        <span>
          📋{" "}
          {texto
            ? "Notas de la organización"
            : "Agregar nota de la organización"}
        </span>
        <span className="shrink-0 text-xs opacity-90">
          {abierto ? "▲ Cerrar" : "▼ Ver"}
        </span>
      </button>

      {abierto &&
        (editando ? (
          <div className="bg-turno-manana/40 px-4 py-3 sm:px-6">
            <form
              action={formAction}
              className="mx-auto flex max-w-5xl flex-col gap-2"
            >
              <textarea
                name="texto"
                rows={3}
                maxLength={500}
                defaultValue={texto ?? ""}
                placeholder='Ej.: "A partir de diciembre, cargar las novedades dentro de las 48hs de ocurridas."'
                className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-acento"
              />
              {estado?.error && (
                <p role="alert" className="text-sm text-negativo">
                  {estado.error}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={enviando}
                  className="rounded-sm bg-acento px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
                >
                  {enviando ? "Guardando…" : "Guardar"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditando(false)}
                  className="rounded-sm border border-borde px-3 py-1.5 text-xs hover:bg-papel"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="bg-turno-manana/40 px-4 py-3 sm:px-6">
            <div className="mx-auto flex max-w-5xl items-start justify-between gap-3">
              <div>
                {texto ? (
                  <>
                    <p className="whitespace-pre-wrap text-sm">{texto}</p>
                    {actualizadaEn && (
                      <p className="mt-1 text-xs opacity-60">
                        Última actualización:{" "}
                        {formatearFechaLarga(actualizadaEn.slice(0, 10))}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm opacity-60">
                    Todavía no hay una nota cargada para esta organización.
                  </p>
                )}
              </div>
              {puedeEditar && (
                <button
                  type="button"
                  onClick={() => setEditando(true)}
                  className="shrink-0 rounded-sm border border-borde px-3 py-1.5 text-xs hover:bg-papel"
                >
                  {texto ? "Editar" : "Agregar nota"}
                </button>
              )}
            </div>
          </div>
        ))}
    </div>
  );
}
