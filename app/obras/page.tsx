"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Shovel, Plus, Search, MapPin } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Obra {
  id: string;
  nombre?: string | null;
  titulo?: string | null;
  cliente?: string | null;
  ubicacion?: string | null;
  poblacion?: string | null;
  estado?: string | null;
  presupuesto?: number | string | null;
}

function estiloEstadoObra(estado: string | null | undefined) {
  switch ((estado || "").toLowerCase()) {
    case "en curso":
    case "activa":
    case "activo":
      return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
    case "planificado":
    case "pendiente":
      return "bg-sky-50/90 text-sky-800 border-sky-200/80";
    case "pausada":
    case "en espera":
      return "bg-orange-50/90 text-orange-800 border-orange-200/80";
    case "finalizada":
    case "completada":
      return "bg-stone-100/80 text-stone-700 border-stone-200/80";
    default:
      return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
  }
}

function formatearPresupuesto(valor: number | string | null | undefined) {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") {
    return `${valor.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  const limpio = String(valor).trim();
  const num = Number(limpio.replace(",", "."));
  if (Number.isFinite(num) && limpio !== "") {
    return `${num.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  return limpio;
}

export default function ObrasPage() {
  const [obras, setObras] = useState<Obra[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("Todos");

  useEffect(() => {
    let activo = true;

    async function cargarObras() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase.from("obras").select("*");

      if (!activo) return;

      if (error) {
        setErrorCarga(error.message);
        setObras([]);
      } else {
        setObras((data ?? []) as Obra[]);
      }

      setCargando(false);
    }

    cargarObras();

    return () => {
      activo = false;
    };
  }, []);

  const estadosDisponibles = [
    "Todos",
    ...Array.from(
      new Set(
        obras
          .map((o) => (o.estado || "").trim())
          .filter((est): est is string => est.length > 0)
      )
    ),
  ];

  const obrasFiltradas = obras.filter((obra) => {
    const texto = busqueda.trim().toLowerCase();
    const titulo = (obra.nombre || obra.titulo || "").toLowerCase();
    const cliente = (obra.cliente || "").toLowerCase();
    const lugar = (obra.ubicacion || obra.poblacion || "").toLowerCase();

    const coincideTexto =
      !texto ||
      titulo.includes(texto) ||
      cliente.includes(texto) ||
      lugar.includes(texto);

    const estadoActual = (obra.estado || "").trim();
    const coincideEstado =
      estadoFiltro === "Todos" ||
      estadoActual.toLowerCase() === estadoFiltro.toLowerCase();

    return coincideTexto && coincideEstado;
  });

  return (
    <ModuloShell
      titulo="Obras y tajos"
      descripcion="Control de excavaciones, ubicaciones, clientes y presupuestos asignados."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Shovel className="w-4 h-4 text-[#8C6D1F]" />
              <span>Búsqueda por obra, cliente o ubicación</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva obra
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por obra, cliente o ubicación..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>

          {estadosDisponibles.length > 1 && (
            <div className="flex flex-wrap gap-1.5 pt-3 border-t border-[#F7EED0]">
              {estadosDisponibles.map((estado) => {
                const activa =
                  estadoFiltro.toLowerCase() === estado.toLowerCase();
                return (
                  <button
                    key={estado}
                    type="button"
                    onClick={() => setEstadoFiltro(estado)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      activa
                        ? "bg-[#F3E4AE] text-[#292524] font-semibold border border-[#D8C272]"
                        : "text-[#6E6449] hover:bg-[#FCF8E8] hover:text-[#292524]"
                    }`}
                  >
                    {estado}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando obras desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar las obras: {errorCarga}
            </div>
          ) : obrasFiltradas.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay obras que coincidan con el filtro actual
              </p>
              <p className="text-xs text-[#85795B]">
                Revisa la búsqueda o crea una nueva obra para empezar.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {obrasFiltradas.map((obra) => {
                const titulo =
                  obra.nombre || obra.titulo || `Obra #${obra.id}`;
                const lugar = obra.ubicacion || obra.poblacion || null;
                const presupuestoTexto = formatearPresupuesto(
                  obra.presupuesto
                );

                return (
                  <div
                    key={obra.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#292524] text-sm">
                        {titulo}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {lugar && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#8C6D1F]" />
                            {lugar}
                          </span>
                        )}
                        {obra.cliente && <span>Cliente: {obra.cliente}</span>}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      {presupuestoTexto && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#FDFBF2] border border-[#F2E2AD] font-semibold text-[#292524]">
                          {presupuestoTexto}
                        </span>
                      )}

                      {obra.estado && (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${estiloEstadoObra(
                            obra.estado
                          )}`}
                        >
                          {obra.estado}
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
