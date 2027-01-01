import { supabase } from "./supabaseClient";

export type RolUsuario = "admin" | "jefe" | "operario";

export function normalizarRolUsuario(
  valor: string | null | undefined
): RolUsuario {
  const limpio = String(valor ?? "").trim().toLowerCase();
  if (limpio === "admin") return "admin";
  if (limpio === "jefe") return "jefe";
  return "operario";
}

export async function obtenerRolUsuario(): Promise<RolUsuario> {
  if (!supabase) return "operario";

  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return "operario";

  const { data: profile } = await supabase
    .from("profiles")
    .select("rol")
    .eq("id", user.id)
    .maybeSingle();

  return normalizarRolUsuario(profile?.rol);
}

export function esRolGestion(rol: RolUsuario): boolean {
  return rol === "admin" || rol === "jefe";
}