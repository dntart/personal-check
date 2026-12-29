import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/supabase/sesion";
import { Logo } from "@/components/Logo";
import { RecuperarContrasenaForm } from "./RecuperarContrasenaForm";

export default async function RecuperarContrasenaPage() {
  const sesion = await obtenerSesion();
  if (sesion) redirect("/");

  return (
    <div className="flex min-h-screen flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-sm border border-borde bg-superficie p-8">
        <Logo className="mx-auto mb-6 h-24 w-auto" />
        <p className="mb-6 text-center text-sm opacity-70">
          Ingresá tu email y te mandamos un link para restablecer tu contraseña.
        </p>
        <RecuperarContrasenaForm />
      </div>
    </div>
  );
}
