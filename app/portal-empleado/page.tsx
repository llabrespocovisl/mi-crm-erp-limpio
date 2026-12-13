"use client";

import React, { useState } from "react";
import Link from "next/link";
import ModuloShell from "../components/ModuloShell";
import {
  Clock,
  FileCheck2,
  CalendarDays,
  Camera,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";

interface AccesoRapido {
  titulo: string;
  descripcion: string;
  href?: string;
  estadoNota: string;
  icono: React.ComponentType<{ className?: string }>;
}

const ACCESOS_EMPLEADO: AccesoRapido[] = [
  {
    titulo: "Fichajes y jornada",
    descripcion: "Registra tu entrada, pausas y salida diaria con hora exacta.",
    href: "/fichajes",
    estadoNota: "Disponible",
    icono: Clock,
  },
  {
    titulo: "Partes de horas",
    descripcion: "Completa y revisa tus partes de trabajo y horas imputadas.",
    href: "/partes",
    estadoNota: "Disponible",
    icono: Clock,
  },
  {
    titulo: "Informes diarios",
    descripcion: "Anota el avance diario de la tarea o trabajo realizado.",
    href: "/informes-diarios",
    estadoNota: "Disponible",
    icono: FileCheck2,
  },
];

export default function PaginaSeccion() {
  const [avisoSeccion, setAvisoSeccion] = useState<string | null>(null);

  return (
    <ModuloShell
      titulo="Portal del Empleado"
      descripcion="Tu espacio de trabajo: fichajes, partes de horas, informes diarios, vacaciones y subida de albaranes."
      soloOperarioPermitido={true}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ACCESOS_EMPLEADO.map((item) => {
            const Icono = item.icono;

            return (
              <Link
                key={item.titulo}
                href={item.href || "/portal-empleado"}
                className="group bg-white border border-stone-200 hover:border-amber-200 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FCF9EE] border border-[#E5D6A3] text-[#6E5B23]">
                      <Icono className="w-4 h-4" />
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      {item.estadoNota}
                    </span>
                  </div>

                  <h2 className="text-sm font-semibold text-[#27272A] pt-1">
                    {item.titulo}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#686870]">
                    {item.descripcion}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C4D1E] group-hover:text-[#27272A]">
                  <span>Abrir apartado</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#27272A]">
                <CalendarDays className="w-4 h-4 text-[#7D6A2A]" />
                <span>Vacaciones y ausencias</span>
              </div>
              <p className="text-xs leading-relaxed text-[#686870]">
                Consulta tus días solicitados o envía una petición de vacaciones desde tu espacio personal.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  setAvisoSeccion(
                    "El apartado de vacaciones está listo para conectarse a tu tabla o formulario cuando lo indiques."
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F7F1DC] hover:bg-[#EFE5C2] text-[#27272A] border border-[#E5D6A3] text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Solicitar o ver vacaciones</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#27272A]">
                <Camera className="w-4 h-4 text-[#7D6A2A]" />
                <span>Subir albarán (foto o escaneo)</span>
              </div>
              <p className="text-xs leading-relaxed text-[#686870]">
                Adjunta una foto o documento escaneado de tus albaranes de entrega sin ver importes ni facturación.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  setAvisoSeccion(
                    "La subida de albaranes por foto o escaneo está preparada para conectarse a tu almacenamiento cuando quieras."
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F7F1DC] hover:bg-[#EFE5C2] text-[#27272A] border border-[#E5D6A3] text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Subir foto o escaneo</span>
              </button>
            </div>
          </div>
        </div>

        {avisoSeccion && (
          <div className="bg-[#FCF9EE] border border-[#E5D6A3] rounded-xl px-4 py-3 text-xs text-[#5C4D1E]">
            {avisoSeccion}
          </div>
        )}
      </div>
    </ModuloShell>
  );
}
