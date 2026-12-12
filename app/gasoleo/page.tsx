"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Fuel, Plus, Search, Calendar } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Repostaje {
  id: string;
  fecha?: string | null;
  created_at?: string | null;
  vehiculo?: string | null;
  camion?: string | null;
  litros?: number | string | null;
  coste?: number | string | null;
  importe?: number | string | null;
  tipo?: string | null;
  tipo_combustible?: string | null;
}

function formatearFecha(rep: Repostaje): string | null {
  const raw = rep.fecha || rep.created_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearLitros(valor: number | string | null | undefined): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") {
    return `${valor.toLocaleString("es-ES", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} L`;
  }
  const limpio = String(valor).trim();
  if (limpio.toLowerCase().endsWith("l")) return limpio;
  const num = Number(limpio.replace(",", "."));
  if (Number.isFinite(num) && limpio !== "") {
    return `${num.toLocaleString("es-ES", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} L`;
  }
  return limpio;
}

function formatearCoste(valor: number | string | null | undefined): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") {
    return `${valor.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  const limpio = String(valor).trim();
  if (limpio.includes("€")) return limpio;
  const num = Number(limpio.replace(",", "."));
  if (Number.isFinite(num) && limpio !== "") {
    return `${num.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  return limpio;
}

function estiloTipoGasoleo(tipo: string | null | undefined) {
  const texto = (tipo || "").toLowerCase();
  if (texto.includes("b") || texto.includes("bonificado")) {
    return "bg-sky-50/90 text-sky-800 border-sky-200/80";
  }
  if (texto.includes("a")) {
    return "bg-amber-100/80 text-amber-900 border-amber-300/80";
  }
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
}

export default function GasoleoPage() {
  const [repostajes, setRepostajes] = useState<Repostaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarRepostajes() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase
        .from("gasoleo")
        .select("*")
        .order("fecha", { ascending: false });

      if (!activo) return;

      if (!error) {
        setRepostajes((data ?? []) as Repostaje[]);
        setCargando(false);
        return;
      }

      const fallback = await supabase.from("gasoleo").select("*");
      if (!activo) return;

      if (!fallback.error) {
        setRepostajes((fallback.data ?? []) as Repostaje[]);
      } else {
        setErrorCarga(fallback.error.message);
        setRepostajes([]);
      }

      setCargando(false);
    }

    cargarRepostajes();

    return () => {
      activo = false;
    };
  }, []);

  const repostajesFiltrados = repostajes.filter((rep) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const vehiculo = (rep.vehiculo || rep.camion || "").toLowerCase();
    const tipo = (rep.tipo || rep.tipo_combustible || "").toLowerCase();

    return vehiculo.includes(texto) || tipo.includes(texto);
  });

  return (
    <ModuloShell
      titulo="Gasóleo y consumos"
      descripcion="Registro de repostajes, litros suministrados y costes operativos de la flota."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Fuel className="w-4 h-4 text-[#8C6D1F]" />
              <span>Control de repostajes y consumos de vehículos y maquinaria</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Registrar repostaje
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por vehículo o tipo de gasóleo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando repostajes desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los repostajes: {errorCarga}
            </div>
          ) : repostajesFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay repostajes que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Registra un repostaje o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {repostajesFiltrados.map((rep) => {
                const nombreVehiculo =
                  rep.vehiculo || rep.camion || `Repostaje #${rep.id}`;
                const tipoCombustible = rep.tipo || rep.tipo_combustible || null;
                const litrosTexto = formatearLitros(rep.litros);
                const costeTexto = formatearCoste(rep.coste ?? rep.importe);
                const fechaTexto = formatearFecha(rep);

                return (
                  <div
                    key={rep.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#292524] text-sm">
                        {nombreVehiculo}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {tipoCombustible && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium ${estiloTipoGasoleo(
                              tipoCombustible
                            )}`}
                          >
                            <Fuel className="w-3 h-3" />
                            {tipoCombustible}
                          </span>
                        )}
                        {fechaTexto && (
                          <span className="inline-flex items-center gap-1 text-[#786E54]">
                            <Calendar className="w-3 h-3 text-[#9A8B5A]" />
                            {fechaTexto}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                      {litrosTexto && (
                        <span className="px-2.5 py-1 rounded-full bg-[#FCF8E8] border border-[#F1DC93] font-semibold text-[#292524] text-xs">
                          {litrosTexto}
                        </span>
                      )}
                      {costeTexto && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 font-semibold text-xs">
                          {costeTexto}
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
