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
  PanelLeftClose,
  PanelLeftOpen,
  Maximize2,
  Minimize2,
  ArrowUp,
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
    pill: "bg-indigo-100/80 text-indigo-950 border-indigo-200/80 shadow-2xs",
    icon: "text-indigo-700",
  },
  {
    pill: "bg-sky-100/80 text-sky-950 border-sky-200/80 shadow-2xs",
    icon: "text-sky-700",
  },
  {
    pill: "bg-emerald-100/80 text-emerald-950 border-emerald-200/80 shadow-2xs",
    icon: "text-emerald-700",
  },
  {
    pill: "bg-amber-100/80 text-amber-950 border-amber-200/80 shadow-2xs",
    icon: "text-amber-700",
  },
];

function etiquetaRol(rol: RolUsuario): string {
  if (rol === "jefe") return "Jefe";
  if (rol === "operario") return "Operario";
  return "Admin";
}

export default function ModuloShell({
  titulo,
  soloOperarioPermitido = false,
  children,
}: ModuloShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [rolActual, setRolActual] = useState<RolUsuario>("operario");
  const [cargandoRol, setCargandoRol] = useState<boolean>(Boolean(supabase));
  const [cerrandoSesion, setCerrandoSesion] = useState<boolean>(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [barraLateralOculta, setBarraLateralOculta] = useState(false);
  const [anchoCompleto, setAnchoCompleto] = useState(false);
  const ultimoUserIdRef = useRef<string | null>(null);
  const rolResueltoRef = useRef<boolean>(false);

  useEffect(() => {
    let activo = true;
    const cliente = supabase;

    async function resolverPerfil(userId: string) {
      if (!cliente || !activo) return;

      const { data: profile } = await cliente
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
      if (!cliente) {
        if (activo) {
          ultimoUserIdRef.current = null;
          rolResueltoRef.current = true;
          setRolActual("operario");
          setCargandoRol(false);
        }
        return;
      }

      const { data: sessionData } = await cliente.auth.getSession();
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

    const { data: authListener } = cliente
      ? cliente.auth.onAuthStateChange((_event, session) => {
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
      setRolActual("operario");
      setMenuMovilAbierto(false);
      router.replace("/iniciar-sesion");
      router.refresh();
    } catch {
      setCerrandoSesion(false);
    }
  }

  function subirArriba() {
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  const claseContenedor = anchoCompleto ? "max-w-full" : "max-w-6xl";

  return (
    <div
      className={`${inter.className} font-normal min-h-dvh overflow-x-hidden bg-[#F5F4F0] text-slate-800 flex tabular-nums`}
    >
      {/* Barra lateral escritorio (ocultable) */}
      {!barraLateralOculta && (
        <aside className="hidden lg:flex w-68 shrink-0 flex-col bg-gradient-to-b from-indigo-50/45 via-white to-sky-50/35 border border-slate-200/80 my-3 ml-3 rounded-2xl overflow-hidden shadow-[0_10px_28px_-14px_rgba(79,70,229,0.12)]">
          <div className="h-15 px-5 border-b border-slate-200/70 bg-white/80 flex items-center justify-between shrink-0">
            <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
              <img
                src="/LOGO.png"
                alt={NOMBRE_EMPRESA}
                className="w-8 h-8 rounded-lg object-contain bg-white border border-indigo-200/70 p-0.5 shrink-0 transition-transform duration-150 group-hover:scale-105"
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
              const estilo =
                ESTILOS_ITEM_ACTIVO[idx % ESTILOS_ITEM_ACTIVO.length];

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={`group flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs tracking-[-0.005em] border transition-colors duration-150 ${
                    activo
                      ? `${estilo.pill} font-medium`
                      : "border-transparent text-slate-600 hover:bg-indigo-50/60 hover:text-slate-950 font-normal"
                  }`}
                >
                  <Icono
                    className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                      activo
                        ? estilo.icon
                        : "text-slate-400 group-hover:text-indigo-700"
                    }`}
                  />
                  <span className="truncate">{item.etiqueta}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200/70 bg-white/80 space-y-2 shrink-0">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-50/75 border border-sky-200/80 text-xs text-sky-950">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-700 shrink-0" />
              <span className="truncate">
                Rol activo:{" "}
                <strong className="font-semibold text-slate-950">
                  {textoRolVisible}
                </strong>
              </span>
            </div>

            <button
              type="button"
              disabled={cerrandoSesion}
              onClick={handleCerrarSesion}
              className="w-full min-h-[36px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-50/90 hover:bg-rose-100/90 border border-rose-200/80 text-rose-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{cerrandoSesion ? "Cerrando..." : "Cerrar sesión"}</span>
            </button>
          </div>
        </aside>
      )}

      {/* Menú lateral móvil (PWA) */}
      {menuMovilAbierto && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={() => setMenuMovilAbierto(false)}
          />
          <aside className="relative w-72 max-w-[84vw] bg-gradient-to-b from-indigo-50/45 via-white to-sky-50/35 border-r border-slate-200/90 rounded-r-2xl flex flex-col z-10 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] overflow-hidden shadow-lg">
            <div className="h-15 px-5 border-b border-slate-200/70 bg-white/85 flex items-center justify-between shrink-0">
              <span className="text-sm font-semibold tracking-[-0.015em] text-slate-950 truncate">
                {NOMBRE_EMPRESA}
              </span>
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(false)}
                className="p-2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl bg-indigo-50/70 border border-indigo-200/75 text-indigo-800 hover:bg-indigo-100 transition-colors cursor-pointer"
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
                    className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs border transition-colors ${
                      activo
                        ? `${estilo.pill} font-medium`
                        : "border-transparent text-slate-600 hover:bg-indigo-50/60 hover:text-slate-950 font-normal"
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

            <div className="p-3 border-t border-slate-200/70 bg-white/85 shrink-0">
              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-rose-50/90 hover:bg-rose-100/90 border border-rose-200/80 text-rose-800 transition-colors cursor-pointer disabled:opacity-60"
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
        <header className="px-4 sm:px-6 pt-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] flex flex-col gap-2.5 shrink-0">
          <div
            className={`w-full ${claseContenedor} mx-auto px-4 sm:px-5 py-3 rounded-2xl bg-gradient-to-r from-indigo-50/55 via-white to-sky-50/45 border border-slate-200/80 flex items-center justify-between gap-3 shadow-[0_8px_24px_-14px_rgba(79,70,229,0.12)] relative overflow-hidden`}
          >
            <span className="absolute inset-y-0 left-0 w-1.5 bg-indigo-600" />
            <div className="flex items-center gap-2.5 min-w-0 pl-1.5">
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(true)}
                className="lg:hidden p-2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl bg-indigo-100/80 border border-indigo-200/80 text-indigo-900 hover:bg-indigo-100 transition-colors cursor-pointer"
                aria-label="Abrir menú"
              >
                <Menu className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setBarraLateralOculta((prev) => !prev)}
                title={
                  barraLateralOculta
                    ? "Mostrar barra lateral"
                    : "Ocultar barra lateral"
                }
                className="hidden lg:inline-flex p-2 rounded-xl bg-white hover:bg-indigo-50/80 border border-slate-200/80 hover:border-indigo-200/80 text-slate-600 hover:text-indigo-800 transition-colors cursor-pointer"
              >
                {barraLateralOculta ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-semibold uppercase tracking-[0.06em] text-slate-950 truncate">
                  {titulo}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-100/80 border border-sky-200/80 text-xs font-medium text-sky-950">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-700" />
                <span>{textoRolVisible}</span>
              </div>

              <button
                type="button"
                disabled={cerrandoSesion}
                onClick={handleCerrarSesion}
                title="Cerrar sesión"
                className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50/90 hover:bg-rose-100/90 border border-rose-200/80 text-rose-800 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {cerrandoSesion ? "Saliendo..." : "Salir"}
                </span>
              </button>
            </div>
          </div>

          {/* Barra de controles propios de vista/página */}
          <div
            className={`w-full ${claseContenedor} mx-auto px-3.5 py-2 rounded-2xl bg-white/95 border border-slate-200/80 flex items-center justify-between gap-2 overflow-x-auto shadow-[0_6px_18px_-14px_rgba(15,23,42,0.10)]`}
          >
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setAnchoCompleto((prev) => !prev)}
                title={anchoCompleto ? "Ancho estándar" : "Ancho completo"}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-medium text-indigo-950 bg-indigo-50/75 hover:bg-indigo-100/80 border border-indigo-200/70 whitespace-nowrap cursor-pointer"
              >
                {anchoCompleto ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5 text-indigo-700" />
                    <span>Centrado</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5 text-indigo-700" />
                    <span>Ancho completo</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={subirArriba}
                title="Subir al inicio"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-medium text-slate-700 hover:text-slate-950 bg-sky-50/65 hover:bg-sky-100/70 border border-sky-200/70 whitespace-nowrap cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5 text-sky-700" />
                <span>Arriba</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setBarraLateralOculta((prev) => !prev)}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-medium text-slate-700 hover:text-slate-950 bg-slate-50 hover:bg-indigo-50/70 border border-slate-200/75 whitespace-nowrap cursor-pointer shrink-0"
            >
              {barraLateralOculta ? (
                <>
                  <PanelLeftOpen className="w-3.5 h-3.5 text-indigo-700" />
                  <span>Mostrar menú</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="w-3.5 h-3.5 text-indigo-700" />
                  <span>Ocultar menú</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
          <div className={`${claseContenedor} mx-auto`}>
            {cerrandoSesion ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-8 text-center text-[13px] text-slate-600 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.10)]">
                Cerrando sesión...
              </div>
            ) : cargandoRol && !rolResueltoRef.current ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-8 text-center text-[13px] text-slate-600 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.10)]">
                Comprobando permisos de sesión...
              </div>
            ) : tieneAcceso ? (
              children
            ) : (
              <div className="bg-white border border-rose-200/80 rounded-2xl p-8 text-center space-y-1.5 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.10)]">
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