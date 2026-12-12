"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Truck, Plus, Search, CalendarCheck2 } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Vehiculo {
  id: string;
  nombre?: string | null;
  denominacion?: string | null;
  matricula?: string | null;
  tipo?: string | null;
  estado?: string | null;
  itv?: string | null;
  proxima_itv?: string | null;
}

function estiloEstadoVehiculo(estado: string | null | undefined) {
  const texto = (estado || "").toLowerCase();
  if (texto.includes("operativo") || texto.includes("activo") || texto.includes("disponible")) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (texto.includes("revisión") || texto.includes("revision") || texto.includes("taller") || texto.includes("mantenimiento")) {
    return "bg-amber-100/80 text-amber-900 border-amber-300/80";
  }
  if (texto.includes("baja") || texto.includes("averiado") || texto.includes("inactivo")) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
}

function estiloTipoVehiculo(tipo: string | null | undefined) {
  const texto = (tipo || "").toLowerCase();
  if (texto.includes("camión") || texto.includes("camion") || texto.includes("bañera")) {
    return "bg-sky-50/90 text-sky-800 border-sky-200/80";
  }
  if (texto.includes("excavadora") || texto.includes("pala") || texto.includes("maquinaria")) {
    return "bg-[#FFFBEB] text-[#6B5616] border-[#FDE68A]";
  }
  return "bg-stone-100/80 text-stone-700 border-stone-200/80";
}

function formatearItv(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const limpio = String(valor).trim();
  if (!limpio) return null;
  const parsed = new Date(limpio);
  if (!Number.isNaN(parsed.getTime()) && limpio.includes("-")) {
    return parsed.toLocaleDateString("es-ES");
  }
  return limpio;
}

export default function VehiculosPage() {
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarVehiculos() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase.from("vehiculos").select("*");

      if (!activo) return;

      if (error) {
        setErrorCarga(error.message);
        setVehiculos([]);
      } else {
        setVehiculos((data ?? []) as Vehiculo[]);
      }

      setCargando(false);
    }

    cargarVehiculos();

    return () => {
      activo = false;
    };
  }, []);

  const vehiculosFiltrados = vehiculos.filter((v) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const nombre = (v.nombre || v.denominacion || "").toLowerCase();
    const matricula = (v.matricula || "").toLowerCase();
    const tipo = (v.tipo || "").toLowerCase();
    const estado = (v.estado || "").toLowerCase();

    return (
      nombre.includes(texto) ||
      matricula.includes(texto) ||
      tipo.includes(texto) ||
      estado.includes(texto)
    );
  });

  return (
    <ModuloShell
      titulo="Vehículos y maquinaria"
      descripcion="Control de flota de camiones, excavadoras, maquinaria, revisiones e ITV."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Truck className="w-4 h-4 text-[#8C6D1F]" />
              <span>Listado de flota y maquinaria registrada en el sistema</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir vehículo
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por vehículo, matrícula, tipo o estado..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando vehículos y maquinaria desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudo cargar la flota: {errorCarga}
            </div>
          ) : vehiculosFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay vehículos que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Añade un vehículo o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {vehiculosFiltrados.map((v) => {
                const nombreVisible =
                  v.nombre || v.denominacion || `Vehículo #${v.id}`;
                const itvTexto = formatearItv(v.itv ?? v.proxima_itv);

                return (
                  <div
                    key={v.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[#292524] text-sm">
                          {nombreVisible}
                        </p>
                        {v.matricula && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FCF8E8] border border-[#F1DC93] text-[#4A3B12] font-semibold text-xs">
                            {v.matricula}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {v.tipo && (
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${estiloTipoVehiculo(
                              v.tipo
                            )}`}
                          >
                            {v.tipo}
                          </span>
                        )}
                        {itvTexto && (
                          <span className="inline-flex items-center gap-1 text-[#786E54]">
                            <CalendarCheck2 className="w-3.5 h-3.5 text-[#8C6D1F]" />
                            ITV: {itvTexto}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end">
                      {v.estado && (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${estiloEstadoVehiculo(
                            v.estado
                          )}`}
                        >
                          {v.estado}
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
