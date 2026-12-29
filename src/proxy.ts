import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Refresca la sesión de Supabase en cada request y protege las rutas
 * privadas. Sin sesión activa no se entra al sistema bajo ninguna
 * circunstancia (spec, sección 3) — ni admin ni supervisor tienen otra
 * puerta de entrada que no sea /login.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: "personalcheck" },
      // Mismo nombre de cookie que los otros dos clientes (ver
      // lib/supabase/client.ts) — si no coincide, el middleware no
      // reconoce la sesión que el navegador ya tiene.
      cookieOptions: { name: "sb-personalcheck-auth" },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicRoute =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/invitacion") ||
    request.nextUrl.pathname.startsWith("/completar-invitacion") ||
    request.nextUrl.pathname.startsWith("/recuperar-contrasena");

  if (!user && !isPublicRoute) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
