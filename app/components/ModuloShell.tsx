"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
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
  Landmark,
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

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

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
  {
    etiqueta: "Portal del empleado",
    href: "/portal-empleado",
    icono: UserCheck,
    soloOperario: true,
  },
  {
    etiqueta: "Notas personales",
    href: "/notas-jefe",
    icono: NotebookPen,
    soloGestion: true,
  },
  {
    etiqueta: "Informes diarios",
    href: "/informes-diarios",
    icono: FileCheck2,
    soloOperario: true,
  },
  {
    etiqueta: "Partes de horas",
    href: "/partes",
    icono: Clock,
    soloOperario: true,
  },
  {
    etiqueta: "Fichajes",
    href: "/fichajes",
    icono: Clock,
    soloOperario: true,
  },
  {
    etiqueta: "Vacaciones",
    href: "/vacaciones",
    icono: CalendarDays,
    soloOperario: true,
  },
  { etiqueta: "Facturación", href: "/facturacion", icono: Euro },
  { etiqueta: "Clientes", href: "/clientes", icono: Building2 },
  { etiqueta: "Vehículos", href: "/vehiculos", icono: Truck },
  { etiqueta: "Gasóleo", href: "/gasoleo", icono: Fuel },
  { etiqueta: "Gastos", href: "/gastos", icono: Receipt },
  { etiqueta: "Control financiero", href: "/control-financiero", icono: Landmark },
  { etiqueta: "Viabilidad", href: "/viabilidad", icono: Compass },
  { etiqueta: "Operarios", href: "/operarios", icono: Users },
  { etiqueta: "Ajustes", href: "/ajustes", icono: Settings },
];

const ESTILOS_ITEM_ACTIVO = [
  {
    pill: "bg-indigo-100/90 text-indigo-800",
    icon: "text-indigo-700",
    shadow:
      "0 12px 26px -8px rgba(79, 70, 229, 0.36), inset 0 1px 0 rgba(255,255,255,0.9)",
  },
  {
    pill: "bg-sky-100/90 text-sky-800",
    icon: "text-sky-700",
    shadow:
      "0 12px 26px -8px rgba(2, 132, 199, 0.36), inset 0 1px 0 rgba(255,255,255,0.9)",
  },
  {
    pill: "bg-emerald-100/90 text-emerald-800",
    icon: "text-emerald-700",
    shadow:
      "0 12px 26px -8px rgba(5, 150, 105, 0.34), inset 0 1px 0 rgba(255,255,255,0.9)",
  },
  {
    pill: "bg-amber-100/90 text-amber-900",
    icon: "text-amber-800",
    shadow:
      "0 12px 26px -8px rgba(217, 119, 6, 0.34), inset 0 1px 0 rgba(255,255,255,0.9)",
  },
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
  const [cargandoRol, setCargandoRol] = useState<boolean>(Boolean(supabase));
  const [cerrandoSesion, setCerrandoSesion] = useState<boolean>(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const ultimoUserIdRef = useRef<string | null>(null);
  const rolResueltoRef = useRef<boolean>(false);

  useEffect(() => {
    let activo = true;

    async function resolverPerfil(userId: string) {
      if (!supabase) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", userId)
        .single();

      if (!activo) return;

      setRolActual(normalizarRol(profile?.rol));
      rolResueltoRef.current = true;
      setCargandoRol(false);
    }

    async function iniciarSesionYRol() {
      if (!supabase) {
        if (activo) {
          ultimoUserIdRef.current = null;
          rolResueltoRef.current = true;
          setRolActual("operario");
          setCargandoRol(false);
        }
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;

      if (!activo) return;

      if (!user) {
        ultimoUserIdRef.current = null;
        rolResueltoRef.current = true;
        setRolActual("operario");
        setCargandoRol(false);
        return;
      }

      const esMismoUsuario =
        ultimoUserIdRef.current === user.id && rolResueltoRef.current;
      ultimoUserIdRef.current = user.id;

      if (!esMismoUsuario) {
        setCargandoRol(true);
      }

      await resolverPerfil(user.id);
    }

    iniciarSesionYRol();

    const { data: authListener } = supabase
      ? supabase.auth.onAuthStateChange((_event, session) => {
          const nextUserId = session?.user?.id ?? null;

          if (!nextUserId) {
            ultimoUserIdRef.current = null;
            rolResueltoRef.current = true;
            if (activo) {
              setRolActual("operario");
              setCargandoRol(false);
            }
            return;
          }

          if (ultimoUserIdRef.current !== nextUserId) {
            ultimoUserIdRef.current = nextUserId;
            rolResueltoRef.current = false;
            if (activo) {
              setCargandoRol(true);
            }
          }

          resolverPerfil(nextUserId);
        })
      : { data: null };

    return () => {
      activo = false;
      authListener?.subscription.unsubscribe();
    };
  }, []);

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
      rolResueltoRef.current = false;
      setMenuMovilAbierto(false);
      router.replace("/iniciar-sesion");
      router.refresh();
    } catch {
      setCerrandoSesion(false);
    }
  }

  const itemsVisibles = NAVEGACION_EMPRESA.filter((item) => {
    if (cargandoRol && !rolResueltoRef.current) {
      return Boolean(item.soloOperario);
    }
    if (rolActual === "operario") {
      return Boolean(item.soloOperario);
    }
    return true;
  });

  const tieneAcceso =
    (!cargandoRol || rolResueltoRef.current) &&
    (rolActual !== "operario" || Boolean(soloOperarioPermitido));

  function estaActivo(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const textoRolVisible = cerrandoSesion
    ? "Saliendo..."
    : cargandoRol && !rolResueltoRef.current
    ? "Comprobando..."
    : etiquetaRol(rolActual);

  return (
    <div
      className={`${plusJakarta.className} font-normal min-h-dvh overflow-x-hidden bg-[#F5F4F0] text-slate-800 flex`}
    >
      {/* Barra lateral escritorio */}
      <aside
        style={{
          boxShadow:
            "0 26px 56px -14px rgba(79, 70, 229, 0.22), 0 12px 24px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
        }}
        className="hidden lg:flex w-72 shrink-0 flex-col bg-white my-3 ml-3 rounded-[36px] overflow-hidden"
      >
        <div className="h-16 px-5 flex items-center justify-between shrink-0">
          <Link href="/" className="flex items-center gap-3 min-w-0 group">
            <img
              src="/LOGO.png"
              alt={NOMBRE_EMPRESA}
              style={{
                boxShadow: "0 10px 22px -6px rgba(79, 70, 229, 0.30)",
              }}
              className="w-9 h-9 rounded-full object-contain bg-white p-1 shrink-0 group-hover:scale-110 transition-transform duration-200"
            />
            <span className="text-sm font-medium tracking-[-0.015em] text-slate-800 truncate">
              {NOMBRE_EMPRESA}
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
          {itemsVisibles.map((item, idx) => {
            const Icono = item.icono;
            const activo = estaActivo(item.href);
            const estilo = ESTILOS_ITEM_ACTIVO[idx % ESTILOS_ITEM_ACTIVO.length];

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                style={activo ? { boxShadow: estilo.shadow } : undefined}
                className={`group flex items-center gap-2.5 px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.04em] transition-all duration-200 ${
                  activo
                    ? `${estilo.pill} font-medium translate-x-1`
                    : "text-slate-600 hover:bg-white hover:text-slate-900 hover:translate-x-1 hover:shadow-[0_12px_24px_-10px_rgba(79,70,229,0.24)] font-normal"
                }`}
              >
                <Icono
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    activo ? estilo.icon : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.etiqueta}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 bg-slate-50/70 space-y-2 shrink-0">
          <div
            style={{
              boxShadow:
                "0 10px 22px -8px rgba(2, 132, 199, 0.22), inset 0 1px 0 rgba(255,255,255,0.95)",
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white text-xs text-slate-700"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="truncate">Rol activo: {textoRolVisible}</span>
          </div>

          <button
            type="button"
            disabled={cerrandoSesion}
            onClick={handleCerrarSesion}
            style={{
              boxShadow:
                "0 12px 24px -8px rgba(225, 29, 72, 0.30), inset 0 1px 0 rgba(255,255,255,0.9)",
            }}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-rose-50 hover:bg-rose-100 hover:-translate-y-0.5 text-rose-700 transition-all duration-200 cursor-pointer disabled:opacity-60"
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
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMenuMovilAbierto(false)}
          />
          <aside
            style={{
              boxShadow:
                "0 30px 64px -14px rgba(79, 70, 229, 0.32), 0 12px 24px -6px rgba(15, 23, 42, 0.16)",
            }}
            className="relative w-76 max-w-[84vw] bg-white rounded-r-[36px] flex flex-col z-10 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] overflow-hidden"
          >
            <div className="h-16 px-5 flex items-center justify-between shrink-0">
              <span className="text-sm font-medium tracking-[-0.015em] text-slate-800 truncate">
                {NOMBRE_EMPRESA}
              </span>
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(false)}
                style={{
                  boxShadow: "0 8px 18px -6px rgba(79, 70, 229, 0.24)",
                }}
                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:-translate-y-0.5 transition-all cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
              {itemsVisibles.map((item, idx) => {
                const Icono = item.icono;
                const activo = estaActivo(item.href);
                const estilo =
                  ESTILOS_ITEM_ACTIVO[idx % ESTILOS_ITEM_ACTIVO.length];

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => setMenuMovilAbierto(false)}
                    style={activo ? { boxShadow: estilo.shadow } : undefined}
                    className={`flex items-center gap-2.5 px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.04em] transition-all duration-200 ${
                      activo
                        ? `${estilo.pill} font-medium`
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-normal"
                    }`}
                  >
                    <Icono
                      className={`w-4 h-4 shrink-0 ${
                        activo ? estilo.icon : "text-slate-400"
                      }`}
                    />
                    <span className="truncate">{item.etiqueta}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 bg-slate-50/70 shrink-0">
              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                style={{
                  boxShadow:
                    "0 12px 24px -8px rgba(225, 29, 72, 0.30), inset 0 1px 0 rgba(255,255,255,0.9)",
                }}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-700 transition-all cursor-pointer disabled:opacity-60"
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
        <header className="px-4 sm:px-8 pt-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] flex items-center shrink-0">
          <div
            style={{
              boxShadow:
                "0 22px 46px -12px rgba(79, 70, 229, 0.22), 0 8px 20px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
            }}
            className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-3 rounded-[36px] bg-white hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(true)}
                style={{
                  boxShadow: "0 8px 18px -6px rgba(79, 70, 229, 0.26)",
                }}
                className="lg:hidden p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:-translate-y-0.5 transition-all cursor-pointer"
                aria-label="Abrir menú"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-[17px] font-medium tracking-[-0.015em] text-slate-800 truncate">
                  {titulo}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                style={{
                  boxShadow:
                    "0 10px 22px -8px rgba(2, 132, 199, 0.28), inset 0 1px 0 rgba(255,255,255,0.95)",
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sky-50 text-xs font-medium text-sky-800"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                <span>{textoRolVisible}</span>
              </div>

              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                title="Cerrar sesión"
                style={{
                  boxShadow:
                    "0 10px 22px -8px rgba(225, 29, 72, 0.30), inset 0 1px 0 rgba(255,255,255,0.9)",
                }}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 hover:-translate-y-0.5 text-rose-700 text-xs font-medium transition-all duration-200 cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {cerrandoSesion ? "Saliendo..." : "Salir"}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
          <div className="max-w-6xl mx-auto space-y-5">
            {descripcion && (
              <div
                style={{
                  boxShadow:
                    "0 18px 38px -12px rgba(5, 150, 105, 0.20), 0 8px 18px -6px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 1)",
                }}
                className="bg-white hover:-translate-y-0.5 transition-all duration-200 rounded-[32px] px-5 py-3.5"
              >
                <p className="text-[13px] leading-relaxed text-slate-600">
                  {descripcion}
                </p>
              </div>
            )}

            {cerrandoSesion ? (
              <div
                style={{
                  boxShadow:
                    "0 22px 46px -12px rgba(79, 70, 229, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                }}
                className="bg-white rounded-[36px] p-8 text-center text-[13px] text-slate-500"
              >
                Cerrando sesión...
              </div>
            ) : cargandoRol && !rolResueltoRef.current ? (
              <div
                style={{
                  boxShadow:
                    "0 22px 46px -12px rgba(2, 132, 199, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                }}
                className="bg-white rounded-[36px] p-8 text-center text-[13px] text-slate-500"
              >
                Comprobando permisos de sesión...
              </div>
            ) : tieneAcceso ? (
              children
            ) : (
              <div
                style={{
                  boxShadow:
                    "0 24px 48px -12px rgba(225, 29, 72, 0.26), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
                }}
                className="bg-white rounded-[36px] p-8 text-center space-y-1.5"
              >
                <p className="text-sm font-medium text-slate-800">
                  Acceso restringido para el rol Operario
                </p>
                <p className="text-[13px] text-slate-500">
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