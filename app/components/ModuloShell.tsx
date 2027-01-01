"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Inter } from "next/font/google";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";
import {
  RolUsuario,
  normalizarRolUsuario,
  esRolGestion,
} from "../../lib/roles";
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

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const NOMBRE_EMPRESA = "Llabrés Pocoví";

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
    pill: "bg-indigo-50 text-indigo-900 border-indigo-200/80",
    icon: "text-indigo-700",
    shadow: "0 4px 12px -4px rgba(79, 70, 229, 0.22)",
  },
  {
    pill: "bg-sky-50 text-sky-900 border-sky-200/80",
    icon: "text-sky-700",
    shadow: "0 4px 12px -4px rgba(2, 132, 199, 0.22)",
  },
  {
    pill: "bg-emerald-50 text-emerald-900 border-emerald-200/80",
    icon: "text-emerald-700",
    shadow: "0 4px 12px -4px rgba(5, 150, 105, 0.20)",
  },
  {
    pill: "bg-amber-50 text-amber-950 border-amber-200/80",
    icon: "text-amber-700",
    shadow: "0 4px 12px -4px rgba(217, 119, 6, 0.20)",
  },
];

function etiquetaRol(rol: RolUsuario): string {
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
  const [rolActual, setRolActual] = useState<RolUsuario>("operario");
  const [cargandoRol, setCargandoRol] = useState<boolean>(Boolean(supabase));
  const [cerrandoSesion, setCerrandoSesion] = useState<boolean>(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const ultimoUserIdRef = useRef<string | null>(null);
  const rolResueltoRef = useRef<boolean>(false);

  useEffect(() => {
    let activo = true;

    async function resolverPerfil(userId: string) {
      if (!supabase || !activo) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", userId)
        .single();

      if (!activo) return;

      setRolActual(normalizarRolUsuario(profile?.rol));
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

    void iniciarSesionYRol();

    const { data: authListener } = supabase
      ? supabase.auth.onAuthStateChange((_event, session) => {
          if (!activo) return;
          const nextUserId = session?.user?.id ?? null;

          if (!nextUserId) {
            ultimoUserIdRef.current = null;
            rolResueltoRef.current = true;
            setRolActual("operario");
            setCargandoRol(false);
            return;
          }

          if (ultimoUserIdRef.current !== nextUserId) {
            ultimoUserIdRef.current = nextUserId;
            rolResueltoRef.current = false;
            setCargandoRol(true);
          }

          void resolverPerfil(nextUserId);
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
    if (item.soloGestion && !esRolGestion(rolActual)) {
      return false;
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
      className={`${inter.className} font-normal min-h-dvh overflow-x-hidden bg-[#F5F4F0] text-slate-800 flex tabular-nums`}
    >
      {/* Barra lateral escritorio */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col bg-white border border-slate-200/85 my-3 ml-3 rounded-2xl overflow-hidden shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)]">
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <Link href="/" className="flex items-center gap-3 min-w-0 group">
            <img
              src="/LOGO.png"
              alt={NOMBRE_EMPRESA}
              className="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200/70 p-0.5 shrink-0 group-hover:border-indigo-300 transition-colors"
            />
            <span className="text-sm font-semibold tracking-[-0.015em] text-slate-950 truncate">
              {NOMBRE_EMPRESA}
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-2.5 space-y-1 overflow-y-auto">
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
                className={`group flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs tracking-[-0.005em] border transition-all duration-150 ${
                  activo
                    ? `${estilo.pill} font-medium translate-x-0.5`
                    : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-950 hover:translate-x-0.5 hover:border-slate-200/60 font-normal"
                }`}
              >
                <Icono
                  className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    activo ? estilo.icon : "text-slate-400 group-hover:text-slate-700"
                  }`}
                />
                <span className="truncate">{item.etiqueta}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-100 bg-slate-50/70 space-y-2 shrink-0">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-700 shrink-0" />
            <span className="truncate">
              Rol activo:{" "}
              <strong className="font-medium text-slate-950">
                {textoRolVisible}
              </strong>
            </span>
          </div>

          <button
            type="button"
            disabled={cerrandoSesion}
            onClick={handleCerrarSesion}
            className="w-full min-h-[36px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-50/90 hover:bg-rose-100 hover:-translate-y-0.5 border border-rose-200/80 text-rose-800 transition-all duration-150 cursor-pointer disabled:opacity-60"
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
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={() => setMenuMovilAbierto(false)}
          />
          <aside className="relative w-76 max-w-[84vw] bg-white border-r border-slate-200/90 rounded-r-2xl flex flex-col z-10 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] overflow-hidden shadow-xl">
            <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <span className="text-sm font-semibold tracking-[-0.015em] text-slate-950 truncate">
                {NOMBRE_EMPRESA}
              </span>
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(false)}
                className="p-2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 transition-colors cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-2.5 space-y-1 overflow-y-auto">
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
                    className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs border transition-all duration-150 ${
                      activo
                        ? `${estilo.pill} font-medium`
                        : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-950 font-normal"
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

            <div className="p-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0">
              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-50/90 hover:bg-rose-100 border border-rose-200/80 text-rose-800 transition-colors cursor-pointer disabled:opacity-60"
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
          <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-3 rounded-2xl bg-white border border-slate-200/85 hover:-translate-y-0.5 transition-all duration-150 flex items-center justify-between gap-3 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.07)]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(true)}
                className="lg:hidden p-2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl bg-indigo-50/80 border border-indigo-200/70 text-indigo-800 hover:bg-indigo-100 transition-colors cursor-pointer"
                aria-label="Abrir menú"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-slate-950 truncate">
                  {titulo}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50/85 border border-sky-200/80 text-xs font-medium text-sky-900">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-700" />
                <span>{textoRolVisible}</span>
              </div>

              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                title="Cerrar sesión"
                className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50/85 hover:bg-rose-100 hover:-translate-y-0.5 border border-rose-200/80 text-rose-800 text-xs font-medium transition-all duration-150 cursor-pointer disabled:opacity-60"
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
              <div className="bg-white border border-slate-200/85 hover:-translate-y-0.5 transition-all duration-150 rounded-2xl px-5 py-3.5 shadow-[0_4px_14px_-8px_rgba(15,23,42,0.06)]">
                <p className="text-[13px] leading-relaxed text-slate-700">
                  {descripcion}
                </p>
              </div>
            )}

            {cerrandoSesion ? (
              <div className="bg-white border border-slate-200/85 rounded-2xl p-8 text-center text-[13px] text-slate-600">
                Cerrando sesión...
              </div>
            ) : cargandoRol && !rolResueltoRef.current ? (
              <div className="bg-white border border-slate-200/85 rounded-2xl p-8 text-center text-[13px] text-slate-600">
                Comprobando permisos de sesión...
              </div>
            ) : tieneAcceso ? (
              children
            ) : (
              <div className="bg-white border border-rose-200/80 rounded-2xl p-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-slate-950">
                  Acceso restringido para el rol Operario
                </p>
                <p className="text-[13px] text-slate-600">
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