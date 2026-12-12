"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";

type RolNexus = "Admin" | "Jefe" | "Operario";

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
}

const NAVEGACION_NEXUS: ItemNavegacion[] = [
  { etiqueta: "Resumen", href: "/", icono: LayoutDashboard },
  { etiqueta: "Obras", href: "/obras", icono: Shovel },
  { etiqueta: "Informes diarios", href: "/informes-diarios", icono: FileCheck2, soloOperario: true },
  { etiqueta: "Partes de horas", href: "/partes", icono: Clock, soloOperario: true },
  { etiqueta: "Fichajes", href: "/fichajes", icono: Clock, soloOperario: true },
  { etiqueta: "Facturación", href: "/facturacion", icono: Euro },
  { etiqueta: "Clientes", href: "/clientes", icono: Building2 },
  { etiqueta: "Vehículos", href: "/vehiculos", icono: Truck },
  { etiqueta: "Gasóleo", href: "/gasoleo", icono: Fuel },
  { etiqueta: "Gastos", href: "/gastos", icono: Receipt },
  { etiqueta: "Viabilidad", href: "/viabilidad", icono: Compass },
  { etiqueta: "Operarios", href: "/operarios", icono: Users },
  { etiqueta: "Ajustes", href: "/ajustes", icono: Settings },
];

export default function ModuloShell({
  titulo,
  descripcion,
  soloOperarioPermitido = false,
  children,
}: ModuloShellProps) {
  const pathname = usePathname();
  const [rolActual, setRolActual] = useState<RolNexus>("Admin");
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

  const itemsVisibles = NAVEGACION_NEXUS.filter((item) => {
    if (rolActual === "Operario") {
      return Boolean(item.soloOperario);
    }
    return true;
  });

  const tieneAcceso =
    rolActual !== "Operario" || Boolean(soloOperarioPermitido);

  function estaActivo(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#27272A] flex">
      {/* Barra lateral escritorio: reposada para jornadas largas */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#FCFBF8] border-r border-[#E8E4DA]">
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#EFECE4]">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/LOGO.png" alt="NexusERP" className="w-8 h-8 rounded-lg object-contain bg-[#FCF9EE] border border-[#E8E4DA] p-0.5 shrink-0" />
            <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#27272A]">
              NexusERP
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {itemsVisibles.map((item) => {
            const Icono = item.icono;
            const activo = estaActivo(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors ${
                  activo
                    ? "bg-[#F7F1DC] text-[#27272A] font-medium border border-[#E5D6A3]"
                    : "text-[#5A5A62] hover:bg-[#F3F1EC] hover:text-[#27272A] border border-transparent"
                }`}
              >
                <Icono
                  className={`w-4 h-4 shrink-0 ${
                    activo ? "text-[#6E5B23]" : "text-[#8A8A93]"
                  }`}
                />
                <span className="truncate">{item.etiqueta}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-[#EFECE4] text-xs text-[#7A7A82]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#7D6A2A]" />
            <span>Vista activa: {rolActual}</span>
          </div>
        </div>
      </aside>

      {/* Menú lateral móvil */}
      {menuMovilAbierto && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-900/20"
            onClick={() => setMenuMovilAbierto(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#FCFBF8] border-r border-[#E8E4DA] flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#EFECE4]">
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#27272A]">
                NexusERP
              </span>
              <button
                type="button"
                onClick={() => setMenuMovilAbierto(false)}
                className="p-1.5 rounded-lg text-[#686870] hover:bg-[#F3F1EC]"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
              {itemsVisibles.map((item) => {
                const Icono = item.icono;
                const activo = estaActivo(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuMovilAbierto(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors ${
                      activo
                        ? "bg-[#F7F1DC] text-[#27272A] font-medium border border-[#E5D6A3]"
                        : "text-[#5A5A62] hover:bg-[#F3F1EC] hover:text-[#27272A] border border-transparent"
                    }`}
                  >
                    <Icono
                      className={`w-4 h-4 shrink-0 ${
                        activo ? "text-[#6E5B23]" : "text-[#8A8A93]"
                      }`}
                    />
                    <span className="truncate">{item.etiqueta}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Columna principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E8E4DA] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuMovilAbierto(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E8E4DA] text-[#5A5A62] hover:bg-[#F8F7F4]"
              aria-label="Abrir menú"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#27272A] truncate">
                {titulo}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#F8F7F4] p-1 rounded-lg border border-[#E8E4DA]">
            {(["Admin", "Jefe", "Operario"] as RolNexus[]).map((rol) => {
              const seleccionado = rolActual === rol;
              return (
                <button
                  key={rol}
                  type="button"
                  onClick={() => setRolActual(rol)}
                  className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                    seleccionado
                      ? "bg-[#F7F1DC] text-[#27272A] font-medium border border-[#E5D6A3]"
                      : "text-[#686870] hover:text-[#27272A]"
                  }`}
                >
                  {rol}
                </button>
              );
            })}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6">
          <div className="max-w-6xl mx-auto space-y-5">
            {descripcion && (
              <div className="bg-[#FCF9EE] border border-[#ECE4C6] rounded-xl px-4 py-3">
                <p className="text-[13px] leading-relaxed text-[#5C594E]">
                  {descripcion}
                </p>
              </div>
            )}

            {tieneAcceso ? (
              children
            ) : (
              <div className="bg-white border border-[#E8E4DA] rounded-xl p-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#27272A]">
                  Acceso restringido para el rol Operario
                </p>
                <p className="text-[13px] text-[#686870]">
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



