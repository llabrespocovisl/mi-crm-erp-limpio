"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  LayoutDashboard,
  Users,
  Building2,
  FileText,
  ClipboardList,
  FileCheck2,
  Clock,
  HardHat,
  Truck,
  Fuel,
  Receipt,
  Tags,
  Palmtree,
  Compass,
  UserCheck,
  Settings,
  LogOut,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type RolUsuario = "admin" | "jefe" | "operario";

interface ModuloShellProps {
  titulo: string;
  descripcion?: string;
  soloOperarioPermitido?: boolean;
  children?: React.ReactNode;
}

const NAVEGACION = [
  { label: "Resumen", href: "/resumen", icon: LayoutDashboard, soloOperario: false },
  { label: "Clientes", href: "/clientes", icon: Users, soloOperario: false },
  { label: "Obras", href: "/obras", icon: Building2, soloOperario: false },
  { label: "Viabilidad", href: "/viabilidad", icon: Compass, soloOperario: false },
  { label: "Facturación", href: "/facturacion", icon: FileText, soloOperario: false },
  { label: "Informes diarios", href: "/informes-diarios", icon: FileCheck2, soloOperario: true },
  { label: "Partes", href: "/partes", icon: ClipboardList, soloOperario: true },
  { label: "Fichajes", href: "/fichajes", icon: Clock, soloOperario: true },
  { label: "Operarios", href: "/operarios", icon: HardHat, soloOperario: false },
  { label: "Vehículos", href: "/vehiculos", icon: Truck, soloOperario: false },
  { label: "Gasóleo", href: "/gasoleo", icon: Fuel, soloOperario: false },
  { label: "Gastos", href: "/gastos", icon: Receipt, soloOperario: false },
  { label: "Precios", href: "/precios", icon: Tags, soloOperario: false },
  { label: "Vacaciones", href: "/vacaciones", icon: Palmtree, soloOperario: true },
  { label: "Portal del Empleado", href: "/portal-empleado", icon: UserCheck, soloOperario: true },
  { label: "Ajustes", href: "/ajustes", icon: Settings, soloOperario: false },
];

export default function ModuloShell({
  titulo,
  descripcion = "Sección operativa de NexusERP.",
  soloOperarioPermitido = false,
  children,
}: ModuloShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [emailUsuario, setEmailUsuario] = useState<string>("");
  const [rol, setRol] = useState<RolUsuario>("operario");
  const [cargando, setCargando] = useState<boolean>(true);

  useEffect(() => {
    let activo = true;

    async function cargarSesionYPerfil() {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;

      if (!user) {
        if (activo) {
          setCargando(false);
          router.push("/");
        }
        return;
      }

      if (activo) setEmailUsuario(user.email ?? "");

      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", user.id)
        .single();

      if (activo) {
        const rolDetectado = (profile?.rol as RolUsuario) || "operario";
        setRol(rolDetectado);
        setCargando(false);
      }
    }

    cargarSesionYPerfil();

    return () => {
      activo = false;
    };
  }, [router]);

  async function cerrarSesion() {
    await supabase.auth.signOut();
    router.push("/");
  }

  const menusVisibles = NAVEGACION.filter((item) => {
    if (rol === "operario") return item.soloOperario;
    return true;
  });

  const puedeCrear = rol === "admin" || rol === "jefe";
  const puedeModificar = rol === "admin";
  const puedeEliminar = rol === "admin";

  const sinPermisoEnRuta = !cargando && rol === "operario" && !soloOperarioPermitido;

  const etiquetaRol =
    rol === "admin" ? "Administrador" : rol === "jefe" ? "Jefe" : "Operario";

  return (
    <div className="min-h-screen flex bg-zinc-50 text-zinc-900">
      {/* Menú lateral */}
      <aside className="w-64 bg-slate-950 text-slate-100 flex flex-col justify-between shrink-0">
        <div className="p-4 space-y-6 overflow-y-auto">
          <div>
            <p className="text-lg font-bold tracking-tight text-white">NexusERP</p>
            <p className="text-xs text-slate-400">Gestión Integral Empresarial</p>
          </div>

          <nav className="space-y-1">
            {menusVisibles.map((item) => {
              const Icono = item.icon;
              const activa = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition ${
                    activa
                      ? "bg-blue-600 text-white font-medium"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white"
                  }`}
                >
                  <Icono className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs space-y-1">
            <p className="text-slate-400 truncate">{emailUsuario || "Usuario"}</p>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Rol:</span>
              <span className="px-2 py-0.5 rounded bg-blue-600/20 text-blue-300 font-medium">
                {etiquetaRol}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={cerrarSesion}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Contenido principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-zinc-200 px-6 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-zinc-900">{titulo}</h1>
          <span className="text-xs text-zinc-500">
            Perfil activo: <strong className="text-zinc-800">{etiquetaRol}</strong>
          </span>
        </header>

        <main className="p-6 space-y-4">
          {cargando ? (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 text-sm text-zinc-500">
              Cargando permisos y sección...
            </div>
          ) : sinPermisoEnRuta ? (
            <div className="bg-white border border-amber-200 rounded-xl p-6 space-y-2">
              <h2 className="text-base font-semibold text-amber-900">
                Acceso restringido para el rol Operario
              </h2>
              <p className="text-sm text-amber-800">
                Este apartado no está habilitado para consulta de operarios. Usa el menú
                lateral para ir a tu Portal del Empleado o apartados permitidos.
              </p>
            </div>
          ) : (
            <>
              <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-zinc-900">{titulo}</h2>
                  <p className="text-sm text-zinc-500">{descripcion}</p>
                  <p className="text-xs text-zinc-400 pt-1">
                    {rol === "admin" && "Permisos: Ver, Crear, Modificar y Eliminar."}
                    {rol === "jefe" && "Permisos: Ver y Crear (sin modificar ni eliminar)."}
                    {rol === "operario" && "Permisos: Consulta / uso limitado asignado a operarios."}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {puedeCrear && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Crear</span>
                    </button>
                  )}

                  {puedeModificar && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-zinc-300 hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Modificar</span>
                    </button>
                  )}

                  {puedeEliminar && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Eliminar</span>
                    </button>
                  )}
                </div>
              </div>

              {children}
            </>
          )}
        </main>
      </div>
    </div>
  );
}