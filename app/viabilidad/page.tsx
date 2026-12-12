"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Compass, Plus, Search, TrendingUp } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface EstudioViabilidad {
  id: string;
  obra?: string | null;
  nombre_obra?: string | null;
  presupuesto?: number | string | null;
  ingreso?: number | string | null;
  costeEstimado?: number | string | null;
  coste_estimado?: number | string | null;
  margen?: number | string | null;
}

function parsearNumero(valor: number | string | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  const limpio = String(valor)
    .replace("€", "")
    .replace("%", "")
    .replace(/\s+/g, "")
    .replace(",", ".")
    .trim();
  const num = Number(limpio);
  return Number.isFinite(num) ? num : null;
}

function formatearEuros(valor: number | string | null | undefined): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const num = parsearNumero(valor);
  if (num !== null) {
    return `${num.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  return String(valor);
}

function calcularMargenTexto(
  margenRaw: number | string | null | undefined,
  presupuestoRaw: number | string | null | undefined,
  costeRaw: number | string | null | undefined
): { texto: string | null; valorNumerico: number | null } {
  if (margenRaw !== null && margenRaw !== undefined && String(margenRaw).trim() !== "") {
    const limpio = String(margenRaw).trim();
    const num = parsearNumero(limpio);
    if (limpio.includes("%")) {
      return { texto: limpio, valorNumerico: num };
    }
    if (num !== null) {
      const prefijo = num > 0 ? "+" : "";
      return {
        texto: `${prefijo}${num.toLocaleString("es-ES", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })}%`,
        valorNumerico: num,
      };
    }
    return { texto: limpio, valorNumerico: null };
  }

  const ingreso = parsearNumero(presupuestoRaw);
  const coste = parsearNumero(costeRaw);
  if (ingreso !== null && coste !== null && ingreso > 0) {
    const pct = ((ingreso - coste) / ingreso) * 100;
    const prefijo = pct > 0 ? "+" : "";
    return {
      texto: `${prefijo}${pct.toLocaleString("es-ES", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%`,
      valorNumerico: pct,
    };
  }

  return { texto: null, valorNumerico: null };
}

function estiloBadgeMargen(valorNumerico: number | null) {
  if (valorNumerico !== null && valorNumerico >= 15) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (valorNumerico !== null && valorNumerico < 0) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
}

export default function ViabilidadPage() {
  const [estudios, setEstudios] = useState<EstudioViabilidad[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarEstudios() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase.from("viabilidad").select("*");

      if (!activo) return;

      if (error) {
        setErrorCarga(error.message);
        setEstudios([]);
      } else {
        setEstudios((data ?? []) as EstudioViabilidad[]);
      }

      setCargando(false);
    }

    cargarEstudios();

    return () => {
      activo = false;
    };
  }, []);

  const estudiosFiltrados = estudios.filter((est) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const obra = (est.obra || est.nombre_obra || "").toLowerCase();
    const margen = String(est.margen ?? "").toLowerCase();

    return obra.includes(texto) || margen.includes(texto);
  });

  return (
    <ModuloShell
      titulo="Viabilidad y estudios de obras"
      descripcion="Análisis de rentabilidad, ingresos previstos, costes estimados y márgenes por tajo."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Compass className="w-4 h-4 text-[#8C6D1F]" />
              <span>Estudios de viabilidad registrados en Supabase</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo estudio
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar estudio por obra o margen..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando estudios de viabilidad desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los estudios de viabilidad: {errorCarga}
            </div>
          ) : estudiosFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay estudios que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Crea un nuevo estudio o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {estudiosFiltrados.map((est) => {
                const nombreObra =
                  est.obra || est.nombre_obra || `Estudio #${est.id}`;
                const presupuestoTexto = formatearEuros(
                  est.presupuesto ?? est.ingreso
                );
                const costeTexto = formatearEuros(
                  est.costeEstimado ?? est.coste_estimado
                );
                const margenInfo = calcularMargenTexto(
                  est.margen,
                  est.presupuesto ?? est.ingreso,
                  est.costeEstimado ?? est.coste_estimado
                );

                return (
                  <div
                    key={est.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#292524] text-sm">
                        {nombreObra}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {presupuestoTexto && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FFFDF7] border border-[#EFE0AC] text-[#3F3A2C] font-medium">
                            Ingreso: {presupuestoTexto}
                          </span>
                        )}
                        {costeTexto && (
                          <span className="px-2 py-0.5 rounded-lg bg-sky-50/80 border border-sky-200/70 text-sky-900 font-medium">
                            Coste est.: {costeTexto}
                          </span>
                        )}
                      </div>
                    </div>

                    {margenInfo.texto && (
                      <div className="flex items-center justify-end">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl border font-semibold text-xs ${estiloBadgeMargen(
                            margenInfo.valorNumerico
                          )}`}
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          Margen: {margenInfo.texto}
                        </span>
                      </div>
                    )}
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
