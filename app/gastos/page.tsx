"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Euro, Plus, Search, Calendar, Tag } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Gasto {
  id: string;
  concepto?: string | null;
  descripcion?: string | null;
  categoria?: string | null;
  importe?: number | string | null;
  total?: number | string | null;
  fecha?: string | null;
  created_at?: string | null;
}

function estiloCategoriaGasto(categoria: string | null | undefined) {
  const texto = (categoria || "").toLowerCase();
  if (texto.includes("mantenimiento") || texto.includes("taller") || texto.includes("reparación") || texto.includes("reparacion")) {
    return "bg-amber-100/80 text-amber-900 border-amber-300/80";
  }
  if (texto.includes("neumático") || texto.includes("neumatico") || texto.includes("recambio") || texto.includes("pieza")) {
    return "bg-sky-50/90 text-sky-800 border-sky-200/80";
  }
  return "bg-stone-50 text-[#5C4B16] border-[#F3DF99]";
}

function formatearFechaGasto(gasto: Gasto): string | null {
  const raw = gasto.fecha || gasto.created_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearImporteGasto(valor: number | string | null | undefined): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") {
    return `-${valor.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  const limpio = String(valor).trim().replace(/^-\s*/, "");
  if (limpio.includes("€")) return `-${limpio}`;
  const num = Number(limpio.replace(",", "."));
  if (Number.isFinite(num) && limpio !== "") {
    return `-${num.toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  return `-${limpio}`;
}

export default function GastosPage() {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarGastos() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase
        .from("gastos")
        .select("*")
        .order("fecha", { ascending: false });

      if (!activo) return;

      if (!error) {
        setGastos((data ?? []) as Gasto[]);
        setCargando(false);
        return;
      }

      const fallback = await supabase.from("gastos").select("*");
      if (!activo) return;

      if (!fallback.error) {
        setGastos((fallback.data ?? []) as Gasto[]);
      } else {
        setErrorCarga(fallback.error.message);
        setGastos([]);
      }

      setCargando(false);
    }

    cargarGastos();

    return () => {
      activo = false;
    };
  }, []);

  const gastosFiltrados = gastos.filter((g) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const concepto = (g.concepto || g.descripcion || "").toLowerCase();
    const categoria = (g.categoria || "").toLowerCase();
    const importe = String(g.importe ?? g.total ?? "").toLowerCase();

    return (
      concepto.includes(texto) ||
      categoria.includes(texto) ||
      importe.includes(texto)
    );
  });

  return (
    <ModuloShell
      titulo="Control de gastos operativos"
      descripcion="Registro de reparaciones, recambios, talleres, categorías y costes generales."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-stone-200 rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Euro className="w-4 h-4 text-[#8C6D1F]" />
              <span>Listado de gastos registrados en Supabase</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-amber-50 hover:bg-amber-100/80 text-[#292524] border border-amber-200 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo gasto
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por concepto, categoría o importe..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-white border border-stone-200 text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-amber-200"
            />
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando gastos desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los gastos: {errorCarga}
            </div>
          ) : gastosFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay gastos que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Registra un nuevo gasto o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {gastosFiltrados.map((g) => {
                const conceptoTexto =
                  g.concepto || g.descripcion || `Gasto #${g.id}`;
                const importeTexto = formatearImporteGasto(g.importe ?? g.total);
                const fechaTexto = formatearFechaGasto(g);

                return (
                  <div
                    key={g.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-stone-50/70 transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#292524] text-sm">
                        {conceptoTexto}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {g.categoria && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium ${estiloCategoriaGasto(
                              g.categoria
                            )}`}
                          >
                            <Tag className="w-3 h-3" />
                            {g.categoria}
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

                    {importeTexto && (
                      <div className="flex items-center justify-end">
                        <span className="px-3 py-1 rounded-xl bg-rose-50/90 text-rose-800 border border-rose-200/80 font-semibold text-xs">
                          {importeTexto}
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

