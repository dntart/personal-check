"use client";

import { useActionState, useState } from "react";
import { actualizarSupervisor, type EstadoSupervisor } from "./actions";

export function EditarSupervisor({
  supervisorId,
  nombreActual,
  emailActual,
}: {
  supervisorId: string;
  nombreActual: string;
  emailActual: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const accionConId = actualizarSupervisor.bind(null, supervisorId);
  const [estado, formAction, enviando] = useActionState<
    EstadoSupervisor,
    FormData
  >(accionConId, null);

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="text-xs text-acento underline transition-opacity hover:opacity-70"
      >
        Editar
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex w-full flex-col gap-2 rounded-sm border border-borde p-3"
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium">Nombre</label>
        <input
          name="nombre"
          type="text"
          required
          defaultValue={nombreActual}
          className="rounded-sm border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-acento"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium">Email</label>
        <input
          name="email"
          type="email"
          required
          defaultValue={emailActual}
          className="rounded-sm border border-borde bg-superficie px-2 py-1 text-sm outline-none focus:border-acento"
        />
        <p className="text-xs opacity-60">
          Si lo cambiás, la persona pasa a ingresar con este email nuevo (la
          contraseña actual se mantiene).
        </p>
      </div>

      {estado?.error && <p className="text-xs text-negativo">{estado.error}</p>}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={enviando}
          className="rounded-sm bg-acento px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {enviando ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          disabled={enviando}
          className="rounded-sm border border-borde px-3 py-1 text-xs hover:bg-papel disabled:opacity-60"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
