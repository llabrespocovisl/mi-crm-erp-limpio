"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ModuloShell from "../../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Euro, Plus, Search, Calendar, ArrowLeft } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Factura {
  id: string;
  numero?: string | null;
  codigo?: string | null;
  cliente?: string | null;
  empresa?: string | null;
  fecha?: string | null;
  fecha_emision?: string | null;
  created_at?: string | null;
  total?: number | string | null;
  importe?: number | string | null;
  estado?: string | null;
}

function estiloEstadoFactura(estado: string | null | undefined) {
  const texto = (estado || "").toLowerCase();
  if (texto.includes("cobrada") || texto.includes("pagada") || texto.includes("cobrado")) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (texto.includes("pendiente") || texto.includes("emitida")) {
    return "bg-amber-100/80 text-amber-900 border-amber-300/80";
  }
  if (texto.includes("vencida") || texto.includes("impagada") || texto.includes("retrasada")) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
}

function formatearFechaFactura(fac: Factura): string | null {
  const raw = fac.fecha || fac.fecha_emision || fac.created_at;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearImporte(valor: number | string | null | undefined): string | null {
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

export default function FacturasSubseccionPage() {
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarFacturas() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase
        .from("facturacion")
        .select("*")
        .order("fecha", { ascending: false });

      if (!activo) return;

      if (!error) {
        setFacturas((data ?? []) as Factura[]);
        setCargando(false);
        return;
      }

      const fallback = await supabase.from("facturacion").select("*");
      if (!activo) return;

      if (!fallback.error) {
        setFacturas((fallback.data ?? []) as Factura[]);
      } else {
        setErrorCarga(fallback.error.message);
        setFacturas([]);
      }

      setCargando(false);
    }

    cargarFacturas();

    return () => {
      activo = false;
    };
  }, []);

  const facturasFiltradas = facturas.filter((fac) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const identificador = (fac.numero || fac.codigo || fac.id || "").toLowerCase();
    const cliente = (fac.cliente || fac.empresa || "").toLowerCase();
    const estado = (fac.estado || "").toLowerCase();

    return (
      identificador.includes(texto) ||
      cliente.includes(texto) ||
      estado.includes(texto)
    );
  });

  return (
    <ModuloShell
      titulo="Facturas"
      descripcion="Listado de facturas emitidas, clientes, fechas, importes y estados de cobro."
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
              href="/facturacion/presupuestos"
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EFE0AC] text-[#5C533D] hover:bg-[#FCF8E8] transition"
            >
              Presupuestos
            </Link>
            <Link
              href="/facturacion/albaranes"
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EFE0AC] text-[#5C533D] hover:bg-[#FCF8E8] transition"
            >
              Albaranes
            </Link>
          </div>
        </div>

        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Euro className="w-4 h-4 text-[#8C6D1F]" />
              <span>Control de facturas y cobros</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva factura
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por número, cliente o estado..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando facturas desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar las facturas: {errorCarga}
            </div>
          ) : facturasFiltradas.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay facturas que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Crea una nueva factura o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {facturasFiltradas.map((fac) => {
                const codigoVisible = fac.numero || fac.codigo || `#${fac.id}`;
                const nombreCliente = fac.cliente || fac.empresa || null;
                const fechaTexto = formatearFechaFactura(fac);
                const importeTexto = formatearImporte(fac.total ?? fac.importe);

                return (
                  <div
                    key={fac.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#FCF8E8] border border-[#F1DC93] font-semibold text-[#292524]">
                          {codigoVisible}
                        </span>
                        {nombreCliente && (
                          <span className="font-medium text-[#3F3A2C] text-sm">
                            {nombreCliente}
                          </span>
                        )}
                      </div>

                      {fechaTexto && (
                        <div className="flex items-center gap-1 text-xs text-[#786E54]">
                          <Calendar className="w-3.5 h-3.5 text-[#8C6D1F]" />
                          <span>Fecha emisión: {fechaTexto}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      {importeTexto && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#FDFBF2] border border-[#F2E2AD] font-semibold text-[#292524]">
                          {importeTexto}
                        </span>
                      )}

                      {fac.estado && (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${estiloEstadoFactura(
                            fac.estado
                          )}`}
                        >
                          {fac.estado}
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
