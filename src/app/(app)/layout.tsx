import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/supabase/sesion";
import { obtenerAlertas, obtenerNotaOrganizacion } from "@/lib/personal/data";
import { AppNav } from "@/components/AppNav";
import { NotaOrganizacion } from "@/components/NotaOrganizacion";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");

  const [alertas, nota] = await Promise.all([
    sesion.tipo === "admin" ? obtenerAlertas() : Promise.resolve(0),
    sesion.tipo === "admin" ? obtenerNotaOrganizacion() : Promise.resolve(null),
  ]);

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <AppNav
        nombre={sesion.nombre}
        organizacionNombre={
          sesion.tipo === "admin" ? sesion.organizacionNombre : null
        }
        esAdminDeOrganizacion={
          sesion.tipo === "admin" && sesion.rol === "admin"
        }
        esSuperAdmin={sesion.tipo === "super_admin"}
        alertas={alertas}
      />
      {sesion.tipo === "admin" && (
        <NotaOrganizacion
          texto={nota?.texto ?? null}
          actualizadaEn={nota?.updatedAt ?? null}
          puedeEditar={sesion.rol === "admin"}
        />
      )}
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
