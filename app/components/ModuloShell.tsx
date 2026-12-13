"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  LayoutDashboard,
  Shovel,
  FileCheck2,
  Euro,
  Clock,
  Users,
  Truck,
  Building2,
  Fuel,
  Receipt,
  Compass,
  Settings,
  Menu,
  X,
  ShieldCheck,
  UserCheck,
  NotebookPen,
  LogOut,
  CalendarDays,
} from "lucide-react";

const NOMBRE_EMPRESA = "Llabrés Pocoví";

type RolInterno = "admin" | "jefe" | "operario";

interface ModuloShellProps {
  titulo: string;
  descripcion?: string;
  soloOperarioPermitido?: boolean;
  children?: React.ReactNode;
}

interface ItemNavegacion {
  etiqueta: string;
  href: string;
  icono: React.ComponentType<{ className?: string }>;
  soloOperario?: boolean;
  soloGestion?: boolean;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const NAVEGACION_EMPRESA: ItemNavegacion[] = [
  { etiqueta: "Resumen", href: "/", icono: LayoutDashboard },
  { etiqueta: "Obras", href: "/obras", icono: Shovel },
  { etiqueta: "Portal del empleado", href: "/portal-empleado", icono: UserCheck, soloOperario: true },
  { etiqueta: "Notas personales", href: "/notas-jefe", icono: NotebookPen, soloGestion: true },
  { etiqueta: "Informes diarios", href: "/informes-diarios", icono: FileCheck2, soloOperario: true },
  { etiqueta: "Partes de horas", href: "/partes", icono: Clock, soloOperario: true },
  { etiqueta: "Fichajes", href: "/fichajes", icono: Clock, soloOperario: true },
  { etiqueta: "Vacaciones", href: "/vacaciones", icono: CalendarDays, soloOperario: true },
  { etiqueta: "Facturación", href: "/facturacion", icono: Euro },
  { etiqueta: "Clientes", href: "/clientes", icono: Building2 },
  { etiqueta: "Vehículos", href: "/vehiculos", icono: Truck },
  { etiqueta: "Gasóleo", href: "/gasoleo", icono: Fuel },
  { etiqueta: "Gastos", href: "/gastos", icono: Receipt },
  { etiqueta: "Viabilidad", href: "/viabilidad", icono: Compass },
  { etiqueta: "Operarios", href: "/operarios", icono: Users },
  { etiqueta: "Ajustes", href: "/ajustes", icono: Settings },
];

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function etiquetaRol(rol: RolInterno): string {
  if (rol === "jefe") return "Jefe";
  if (rol === "operario") return "Operario";
  return "Admin";
}

export default function ModuloShell({
  titulo,
  descripcion,
  soloOperarioPermitido = false,
  children,
}: ModuloShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [rolActual, setRolActual] = useState<RolInterno>("operario");
  const [cargandoRol, setCargandoRol] = useState<boolean>(true);
  const [cerrandoSesion, setCerrandoSesion] = useState<boolean>(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const ultimoUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarRolSesion(esCambioDeRuta = false) {
      if (!supabase) {
        if (activo) {
          ultimoUserIdRef.current = null;
          setRolActual("operario");
          setCargandoRol(false);
        }
        return;
      }

      if (!esCambioDeRuta && !ultimoUserIdRef.current) {
        setCargandoRol(true);
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;

      if (!user || !activo) {
        if (activo) {
          ultimoUserIdRef.current = null;
          setRolActual("operario");
          setCargandoRol(false);
        }
        return;
      }

      const cambioUsuario = ultimoUserIdRef.current !== user.id;
      if (cambioUsuario) {
        ultimoUserIdRef.current = user.id;
        setCargandoRol(true);
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", user.id)
        .single();

      if (!activo) return;

      setRolActual(normalizarRol(profile?.rol));
      setCargandoRol(false);
    }

    cargarRolSesion(true);

    const { data: authListener } = supabase
      ? supabase.auth.onAuthStateChange((_event, session) => {
          const nextUserId = session?.user?.id ?? null;
          if (nextUserId !== ultimoUserIdRef.current) {
            ultimoUserIdRef.current = nextUserId;
            if (!nextUserId) {
              setRolActual("operario");
              setCargandoRol(false);
              return;
            }
            setCargandoRol(true);
          }
          cargarRolSesion(false);
        })
      : { data: null };

    return () => {
      activo = false;
      authListener?.subscription.unsubscribe();
    };
  }, [pathname]);

  useEffect(() => {
    setMenuMovilAbierto(false);
  }, [pathname]);

  async function handleCerrarSesion() {
    if (cerrandoSesion) return;
    setCerrandoSesion(true);

    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
      ultimoUserIdRef.current = null;
      setMenuMovilAbierto(false);
      router.replace("/iniciar-sesion");
      router.refresh();
    } catch {
      setCerrandoSesion(false);
    }
  }

  const itemsVisibles = NAVEGACION_EMPRESA.filter((item) => {
    if (cargandoRol && !ultimoUserIdRef.current) {
      return Boolean(item.soloOperario);
    }
    if (rolActual === "operario") {
      return Boolean(item.soloOperario);
    }
    return true;
  });

  const tieneAcceso =
    !cargandoRol &&
    (rolActual !== "operario" || Boolean(soloOperarioPermitido));

  function estaActivo(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const textoRolVisible = cerrandoSesion
    ? "Saliendo..."
    : cargandoRol
    ? "Comprobando..."
    : etiquetaRol(rolActual);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F4F3EF] text-[#1C1917] flex">
      {/* Barra lateral escritorio */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-stone-200">
        <div className="h-16 px-5 flex items-center justify-between border-b border-stone-200/80">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/LOGO.png"
              alt={NOMBRE_EMPRESA}
              className="w-8 h-8 rounded-md object-contain bg-stone-50 border border-stone-200 p-0.5 shrink-0"
            />
            <span className="text-sm font-semibold tracking-[-0.015em] text-stone-900 truncate">
              {NOMBRE_EMPRESA}
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {itemsVisibles.map((item) => {
            const Icono = item.icono;
            const activo = estaActivo(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-[11px] uppercase tracking-[0.04em] transition-colors ${
                  activo
                    ? "bg-amber-50/90 text-stone-900 font-semibold border border-amber-200/90"
                    : "text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 font-medium border border-transparent"
                }`}
              >
                <Icono
                  className={`w-4 h-4 shrink-0 ${
                    activo ? "text-amber-800" : "text-stone-400"
                  }`}
                />
                <span className="truncate">{item.etiqueta}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-stone-200/80 bg-stone-50/50 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs text-stone-600">
            <ShieldCheck className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <span className="truncate">Rol activo: {textoRolVisible}</span>
          </div>

          <button
            type="button"
            disabled={cerrandoSesion}
            onClick={handleCerrarSesion}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{cerrandoSesion ? "Cerrando..." : "Cerrar sesión"}</span>
          </button>
        </div>
      </aside>

      {/* Menú lateral móvil (PWA) */}
      {menuMovilAbierto && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-950/35"
            onClick={() => setMenuMovilAbierto(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white border-r border-stone-200 flex flex-col z-10 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-stone-200/80">
              <span className="text-sm font-semibold tracking-[-0.015em] text-stone-900 truncate">
                {NOMBRE_EMPRESA}
              </span>
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(false)}
                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md text-stone-600 hover:bg-stone-100"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {itemsVisibles.map((item) => {
                const Icono = item.icono;
                const activo = estaActivo(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => setMenuMovilAbierto(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-[11px] uppercase tracking-[0.04em] transition-colors ${
                      activo
                        ? "bg-amber-50/90 text-stone-900 font-semibold border border-amber-200/90"
                        : "text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 font-medium border border-transparent"
                    }`}
                  >
                    <Icono
                      className={`w-4 h-4 shrink-0 ${
                        activo ? "text-amber-800" : "text-stone-400"
                      }`}
                    />
                    <span className="truncate">{item.etiqueta}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-3.5 border-t border-stone-200/80 bg-stone-50/50">
              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{cerrandoSesion ? "Cerrando..." : "Cerrar sesión"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Columna principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="min-h-16 bg-white border-b border-stone-200 px-4 sm:px-8 pt-[env(safe-area-inset-top)] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuMovilAbierto(true)}
              className="lg:hidden p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-md border border-stone-200 text-stone-700 hover:bg-stone-50"
              aria-label="Abrir menú"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-[17px] font-semibold tracking-[-0.015em] text-stone-900 truncate">
                {titulo}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-stone-50 border border-stone-200 text-xs font-medium text-stone-700">
              <ShieldCheck className="w-3.5 h-3.5 text-stone-500" />
              <span>{textoRolVisible}</span>
            </div>

            <button
              type="button"
              disabled={cerrandoSesion}
              onClick={handleCerrarSesion}
              title="Cerrar sesión"
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200 hover:border-rose-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {cerrandoSesion ? "Saliendo..." : "Salir"}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
          <div className="max-w-6xl mx-auto space-y-5">
            {descripcion && (
              <div className="bg-white border border-stone-200/90 rounded-lg px-4 py-3">
                <p className="text-[13px] leading-relaxed text-stone-600">
                  {descripcion}
                </p>
              </div>
            )}

            {cerrandoSesion ? (
              <div className="bg-white border border-stone-200 rounded-lg p-8 text-center text-[13px] text-stone-500">
                Cerrando sesión...
              </div>
            ) : cargandoRol ? (
              <div className="bg-white border border-stone-200 rounded-lg p-8 text-center text-[13px] text-stone-500">
                Comprobando permisos de sesión...
              </div>
            ) : tieneAcceso ? (
              children
            ) : (
              <div className="bg-white border border-stone-200 rounded-lg p-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-stone-900">
                  Acceso restringido para el rol Operario
                </p>
                <p className="text-[13px] text-stone-500">
                  Este módulo está disponible para los roles Jefe y Admin.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
