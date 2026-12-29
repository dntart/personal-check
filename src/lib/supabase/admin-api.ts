import "server-only";
import { getSiteUrl } from "@/lib/site-url";

// Llama a la Auth Admin API (GoTrue) directo por fetch, en vez del SDK
// completo de supabase-js: ese SDK inicializa un cliente Realtime que
// necesita WebSocket nativo (Node >=22) y este proyecto corre en Node 20
// en desarrollo — rompe con "native WebSocket not found" (ver historial:
// mismo problema que tuvimos al resetear una contraseña por Admin API).

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

function headers() {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };
}

type ResultadoInvitacion =
  { id: string; yaExistia: boolean } | { error: string };

/**
 * Cambia el email de login de un usuario ya existente. Hace falta tocar
 * auth.users (vía Admin API), no solo la columna email de
 * personalcheck.admins: signInWithPassword, generarLinkInvitacion y
 * existeCuentaActiva resuelven la cuenta por el email de auth.users — si
 * solo editáramos la columna de personalcheck, el login seguiría pidiendo
 * el email viejo y un link de recuperación al email nuevo terminaría
 * creándole una identidad de auth distinta en vez de reusar la que ya
 * tiene. `email_confirm: true` para que quede utilizable al toque, sin
 * que GoTrue le exija confirmar por mail (el Admin ya está vouching por
 * ese email al cargarlo).
 */
export async function actualizarEmailUsuario(
  userId: string,
  nuevoEmail: string,
): Promise<{ ok: true } | { error: string }> {
  const res = await fetch(`${url}/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify({ email: nuevoEmail, email_confirm: true }),
  });
  if (res.ok) return { ok: true };

  const data = await res.json().catch(() => ({}) as Record<string, string>);
  const mensaje = data.msg || data.error_description || data.error || "";
  const yaRegistrado = /already.*registered|already exists/i.test(mensaje);
  return {
    error: yaRegistrado
      ? "Ese email ya está en uso por otra cuenta."
      : mensaje || "No se pudo actualizar el email.",
  };
}

/**
 * Chequea, bypaseando RLS con la service key, si el email pertenece a un
 * admin/supervisor activo o a un super_admin de PersonalCheck. La usa
 * /recuperar-contrasena (que corre sin sesión) por dos motivos: nunca decir
 * "ese email no existe" — si no, cualquiera podría usar el formulario para
 * averiguar qué emails son cuentas de este SaaS — y no generarle una cuenta
 * nueva a un email que nunca fue invitado (generarLinkInvitacion pide type
 * "invite" para un email sin cuenta, y eso crea el usuario en auth.users).
 */
export async function existeCuentaActiva(email: string): Promise<boolean> {
  const filtro = `email=ilike.${encodeURIComponent(email)}&select=id`;
  const [admins, superAdmins] = await Promise.all([
    fetch(`${url}/rest/v1/admins?${filtro}&deleted_at=is.null`, {
      headers: { ...headers(), "Accept-Profile": "personalcheck" },
    }),
    fetch(`${url}/rest/v1/super_admins?${filtro}`, {
      headers: { ...headers(), "Accept-Profile": "personalcheck" },
    }),
  ]);
  const [filasAdmins, filasSuperAdmins]: [unknown[], unknown[]] =
    await Promise.all([
      admins.ok ? admins.json() : [],
      superAdmins.ok ? superAdmins.json() : [],
    ]);
  return filasAdmins.length > 0 || filasSuperAdmins.length > 0;
}

/**
 * Invita a un email a PersonalCheck (spec sección 3: alta de admins/
 * supervisores exclusivamente por invitación).
 *
 * `auth.users` es compartido por todo el portfolio: si el email ya tiene
 * cuenta (por ejemplo, ya es usuario de otro SaaS del mismo Dante), no se
 * crea una identidad nueva — se reusa el mismo `auth.users.id` y solo se le
 * da acceso a PersonalCheck vía una fila en `personalcheck.admins`.
 */
export async function invitarOEncontrarUsuario(
  email: string,
): Promise<ResultadoInvitacion> {
  const sitio = getSiteUrl();
  const redirectTo = `${sitio}/invitacion`;

  const invite = await fetch(
    `${url}/auth/v1/invite?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ email }),
    },
  );

  if (invite.ok) {
    const data = await invite.json();
    return { id: data.id, yaExistia: false };
  }

  const cuerpoError = await invite.text();
  const yaRegistrado = /already.*registered|already exists/i.test(cuerpoError);
  if (!yaRegistrado) {
    return { error: `No se pudo invitar: ${cuerpoError}` };
  }

  const lista = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, {
    headers: headers(),
  });
  if (!lista.ok) {
    return { error: "El email ya existe pero no se pudo resolver su cuenta." };
  }
  const { users } = (await lista.json()) as {
    users: { id: string; email: string }[];
  };
  const encontrado = users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );
  if (!encontrado) {
    return { error: "El email ya existe pero no se pudo resolver su cuenta." };
  }
  return { id: encontrado.id, yaExistia: true };
}

/**
 * Genera un link de invitación/recuperación válido SIN pasar por el mailer
 * de Supabase (que tiene un límite muy bajo por defecto — ver historial:
 * dos supervisores se quedaron con la invitación vencida porque el mail no
 * volvía a salir por el rate limit compartido). El admin copia este link y
 * lo manda él mismo por el canal que quiera (WhatsApp, email, lo que sea).
 *
 * GoTrue distingue el `type` según si la cuenta ya confirmó el mail o no:
 * "invite" es para el primer alta (todavía sin confirmar); una vez que el
 * mail ya está confirmado (por ejemplo, abrió el link de invitación pero
 * nunca llegó a poner contraseña), hay que pedir "recovery" en su lugar —
 * "invite" para un mail ya confirmado no sirve para completar el alta. Por
 * eso siempre resolvemos el tipo correcto acá adentro en vez de asumir uno
 * fijo (ver historial: esto costó varias idas y vueltas manuales).
 *
 * El link que se devuelve NO apunta directo al endpoint de Supabase que
 * verifica el token — apunta a /completar-invitacion, una página propia.
 * Y el token va en el FRAGMENTO de la URL (#token=...), no en la query
 * string (?token=...): un fragmento nunca se manda al servidor — ningún
 * rastreador ni scanner de links (WhatsApp armando la vista previa, un
 * antivirus corporativo, etc.) puede verlo jamás, solo JavaScript
 * corriendo en un navegador real después de que la persona lo abre. Es
 * el patrón que la propia documentación de Supabase/GoTrue recomienda
 * para este problema exacto (ver historial: así se murieron en silencio
 * los links de Yamila, Ada y Diego — con el token en la query string,
 * cualquier GET automático a la página ya alcanzaba para exponerlo).
 */
export async function generarLinkInvitacion(
  email: string,
): Promise<{ link: string } | { error: string }> {
  const sitio = getSiteUrl();
  const redirectTo = `${sitio}/invitacion`;

  const lista = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, {
    headers: headers(),
  });
  if (!lista.ok) {
    return { error: "No se pudo verificar el estado de la cuenta." };
  }
  const { users } = (await lista.json()) as {
    users: { email: string; email_confirmed_at: string | null }[];
  };
  const cuenta = users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );
  const tipo = cuenta?.email_confirmed_at ? "recovery" : "invite";

  const res = await fetch(
    `${url}/auth/v1/admin/generate_link?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ type: tipo, email, redirect_to: redirectTo }),
    },
  );

  const data = await res.json();
  if (!res.ok || !data.hashed_token) {
    return {
      error:
        data.msg || data.error_description || "No se pudo generar el link.",
    };
  }
  const link =
    `${sitio}/completar-invitacion#token=${encodeURIComponent(data.hashed_token)}` +
    `&type=${encodeURIComponent(data.verification_type ?? tipo)}`;
  return { link };
}
