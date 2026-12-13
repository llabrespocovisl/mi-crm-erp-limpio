"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Clock, Plus, Search, Calendar } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ParteHoras {
  id: string;
  operario?: string | null;
  empleado?: string | null;
  obra?: string | null;
  fecha?: string | null;
  created_at?: string | null;
  horas?: number | string | null;
  tarea?: string | null;
  descripcion?: string | null;
}

function formatearFechaParte(parte: ParteHoras): string | null {
  const raw = parte.fecha || parte.created_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearHoras(valor: number | string | null | undefined): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") {
    return `${valor.toLocaleString("es-ES", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} ${valor === 1 ? "hora" : "horas"}`;
  }
  const limpio = String(valor).trim();
  if (limpio.toLowerCase().includes("hora")) return limpio;
  const num = Number(limpio.replace(",", "."));
  if (Number.isFinite(num) && limpio !== "") {
    return `${num.toLocaleString("es-ES", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} ${num === 1 ? "hora" : "horas"}`;
  }
  return limpio;
}

export default function PartesPage() {
  const [partes, setPartes] = useState<ParteHoras[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarPartes() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase
        .from("partes")
        .select("*")
        .order("fecha", { ascending: false });

      if (!activo) return;

      if (!error) {
        setPartes((data ?? []) as ParteHoras[]);
        setCargando(false);
        return;
      }

      const fallback = await supabase.from("partes").select("*");
      if (!activo) return;

      if (!fallback.error) {
        setPartes((fallback.data ?? []) as ParteHoras[]);
      } else {
        setErrorCarga(fallback.error.message);
        setPartes([]);
      }

      setCargando(false);
    }

    cargarPartes();

    return () => {
      activo = false;
    };
  }, []);

  const partesFiltradas = partes.filter((parte) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const operario = (parte.operario || parte.empleado || "").toLowerCase();
    const obra = (parte.obra || "").toLowerCase();
    const tarea = (parte.tarea || parte.descripcion || "").toLowerCase();

    return (
      operario.includes(texto) ||
      obra.includes(texto) ||
      tarea.includes(texto)
    );
  });

  return (
    <ModuloShell
      titulo="Partes de horas"
      descripcion="Registro diario de horas trabajadas por operario, obra y tarea asignada."
      soloOperarioPermitido={true}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-stone-200 rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Clock className="w-4 h-4 text-[#8C6D1F]" />
              <span>Control de partes de horas del personal en obra y transporte</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-amber-50 hover:bg-amber-100/80 text-[#292524] border border-amber-200 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo parte
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por operario, obra o tarea..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-white border border-stone-200 text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-amber-200"
            />
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando partes de horas desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los partes de horas: {errorCarga}
            </div>
          ) : partesFiltradas.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay partes de horas que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Crea un nuevo parte o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {partesFiltradas.map((parte) => {
                const nombreOperario =
                  parte.operario || parte.empleado || `Parte #${parte.id}`;
                const tareaTexto = parte.tarea || parte.descripcion || null;
                const horasTexto = formatearHoras(parte.horas);
                const fechaTexto = formatearFechaParte(parte);

                return (
                  <div
                    key={parte.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-stone-50/70 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#292524] text-sm">
                          {nombreOperario}
                        </span>
                        {parte.obra && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-stone-50 border border-stone-200 font-medium text-[#4A3B12]">
                            {parte.obra}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {tareaTexto && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-50/90 text-sky-800 border border-sky-200/80 font-medium">
                            {tareaTexto}
                          </span>
                        )}
                        {fechaTexto && (
                          <span className="inline-flex items-center gap-1 text-[#786E54]">
                            <Calendar className="w-3.5 h-3.5 text-[#8C6D1F]" />
                            {fechaTexto}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end">
                      {horasTexto && (
                        <span className="px-3 py-1 rounded-xl bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 font-semibold text-xs">
                          {horasTexto}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ModuloShell>
  );
}

