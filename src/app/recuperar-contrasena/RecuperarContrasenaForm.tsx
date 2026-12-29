"use client";

import { useActionState } from "react";
import Link from "next/link";
import { recuperarContrasena } from "./actions";

export function RecuperarContrasenaForm() {
  const [estado, formAction, enviando] = useActionState(
    recuperarContrasena,
    null,
  );

  if (estado && "enviado" in estado) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-sm border border-positivo bg-positivo/10 px-3 py-2 text-sm text-positivo">
          Si ese email está registrado, te enviamos un link para restablecer tu
          contraseña. Revisá tu bandeja de entrada (y spam).
        </p>
        <Link
          href="/login"
          className="text-center text-sm text-acento hover:underline"
        >
          Volver a Ingresar
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="rounded-sm border border-borde bg-superficie px-3 py-2 text-sm outline-none focus:border-acento"
        />
      </div>

      {estado?.error && (
        <p
          role="alert"
          className="rounded-sm border border-negativo bg-negativo/10 px-3 py-2 text-sm text-negativo"
        >
          {estado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="mt-2 rounded-sm bg-acento px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {enviando ? "Enviando…" : "Enviar link de recuperación"}
      </button>

      <Link
        href="/login"
        className="text-center text-sm opacity-70 hover:underline"
      >
        Volver a Ingresar
      </Link>
    </form>
  );
}
