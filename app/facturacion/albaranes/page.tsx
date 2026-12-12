"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ModuloShell from "../../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { ClipboardCheck, Plus, Search, Truck, Calendar, ArrowLeft } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface AlbaranFacturacion {
  id: string;
  numero?: string | null;
  codigo?: string | null;
  fecha?: string | null;
  created_at?: string | null;
  obra?: string | null;
  camion?: string | null;
  vehiculo?: string | null;
  material?: string | null;
  cantidad?: number | string | null;
  unidad?: string | null;
  peso?: number | string | null;
}

function formatearFecha(item: AlbaranFacturacion): string | null {
  const raw = item.fecha || item.created_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearCantidad(item: AlbaranFacturacion): string | null {
  const valor = item.cantidad ?? item.peso;
  if (valor === null || valor === undefined || valor === "") return null;
  const texto = String(valor).trim();
  if (item.unidad && !texto.toLowerCase().includes(item.unidad.toLowerCase())) {
    return `${texto} ${item.unidad}`;
  }
  return texto;
}

export default function AlbaranesFacturacionPage() {
  const [albaranes, setAlbaranes] = useState<AlbaranFacturacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarAlbaranes() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase
        .from("albaranes")
        .select("*")
        .order("fecha", { ascending: false });

      if (!activo) return;

      if (!error) {
        setAlbaranes((data ?? []) as AlbaranFacturacion[]);
        setCargando(false);
        return;
      }

      const fallback = await supabase.from("albaranes").select("*");
      if (!activo) return;

      if (!fallback.error) {
        setAlbaranes((fallback.data ?? []) as AlbaranFacturacion[]);
      } else {
        setErrorCarga(fallback.error.message);
        setAlbaranes([]);
      }

      setCargando(false);
    }

    cargarAlbaranes();

    return () => {
      activo = false;
    };
  }, []);

  const albaranesFiltrados = albaranes.filter((alb) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const identificador = (alb.numero || alb.codigo || alb.id || "").toLowerCase();
    const obra = (alb.obra || "").toLowerCase();
    const camion = (alb.camion || alb.vehiculo || "").toLowerCase();
    const material = (alb.material || "").toLowerCase();

    return (
      identificador.includes(texto) ||
      obra.includes(texto) ||
      camion.includes(texto) ||
      material.includes(texto)
    );
  });

  return (
    <ModuloShell
      titulo="Albaranes de facturación"
      descripcion="Relación de albaranes de transporte, obras, materiales y cantidades para facturar."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/facturacion"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5612] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a Facturación</span>
          </Link>

          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/facturacion/facturas"
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EFE0AC] text-[#5C533D] hover:bg-[#FCF8E8] transition"
            >
              Facturas
            </Link>
            <Link
              href="/facturacion/presupuestos"
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EFE0AC] text-[#5C533D] hover:bg-[#FCF8E8] transition"
            >
              Presupuestos
            </Link>
          </div>
        </div>

        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <ClipboardCheck className="w-4 h-4 text-[#8C6D1F]" />
              <span>Control de albaranes asociados a facturación</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo albarán
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por número, obra, vehículo o material..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando albaranes desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los albaranes: {errorCarga}
            </div>
          ) : albaranesFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay albaranes que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Crea un nuevo albarán o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {albaranesFiltrados.map((alb) => {
                const codigoVisible = alb.numero || alb.codigo || `#${alb.id}`;
                const vehiculoTexto = alb.camion || alb.vehiculo || null;
                const cantidadTexto = formatearCantidad(alb);
                const fechaTexto = formatearFecha(alb);

                return (
                  <div
                    key={alb.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#FCF8E8] border border-[#F1DC93] font-semibold text-[#292524]">
                          {codigoVisible}
                        </span>
                        {alb.obra && (
                          <span className="font-medium text-[#3F3A2C]">
                            {alb.obra}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {vehiculoTexto && (
                          <span className="inline-flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5 text-[#8C6D1F]" />
                            {vehiculoTexto}
                          </span>
                        )}
                        {alb.material && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50/90 text-amber-900 border border-amber-200/80 font-medium">
                            {alb.material}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                      {cantidadTexto && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 font-semibold text-xs">
                          {cantidadTexto}
                        </span>
                      )}
                      {fechaTexto && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#786E54]">
                          <Calendar className="w-3 h-3 text-[#9A8B5A]" />
                          {fechaTexto}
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
