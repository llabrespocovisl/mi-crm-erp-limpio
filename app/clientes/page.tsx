"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Users, Plus, Search, Phone, User } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Cliente {
  id: string;
  empresa?: string | null;
  nombre?: string | null;
  nif?: string | null;
  cif?: string | null;
  contacto?: string | null;
  telf?: string | null;
  telefono?: string | null;
  estado?: string | null;
}

function estiloEstadoCliente(estado: string | null | undefined) {
  const texto = (estado || "").toLowerCase();
  if (texto.includes("activo") || texto.includes("alta")) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (texto.includes("vip") || texto.includes("preferente")) {
    return "bg-amber-100/80 text-amber-900 border-amber-300/80";
  }
  if (texto.includes("inactivo") || texto.includes("baja")) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarClientes() {
      setCargando(true);
      setErrorCarga(null);

      const { data, error } = await supabase
        .from("clientes")
        .select("*")
        .order("empresa", { ascending: true });

      if (!activo) return;

      if (!error) {
        setClientes((data ?? []) as Cliente[]);
        setCargando(false);
        return;
      }

      const fallback = await supabase.from("clientes").select("*");
      if (!activo) return;

      if (!fallback.error) {
        setClientes((fallback.data ?? []) as Cliente[]);
      } else {
        setErrorCarga(fallback.error.message);
        setClientes([]);
      }

      setCargando(false);
    }

    cargarClientes();

    return () => {
      activo = false;
    };
  }, []);

  const clientesFiltrados = clientes.filter((c) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;

    const empresa = (c.empresa || c.nombre || "").toLowerCase();
    const nif = (c.nif || c.cif || "").toLowerCase();
    const contacto = (c.contacto || "").toLowerCase();
    const telefono = (c.telefono || c.telf || "").toLowerCase();

    return (
      empresa.includes(texto) ||
      nif.includes(texto) ||
      contacto.includes(texto) ||
      telefono.includes(texto)
    );
  });

  return (
    <ModuloShell
      titulo="Base de datos de clientes"
      descripcion="Gestión de empresas constructoras, promotoras, clientes y datos de contacto."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Users className="w-4 h-4 text-[#8C6D1F]" />
              <span>Directorio de clientes registrados en Supabase</span>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo cliente
            </button>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por empresa, NIF, contacto o teléfono..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando clientes desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los clientes: {errorCarga}
            </div>
          ) : clientesFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay clientes que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Añade un cliente o limpia el filtro para ver los registros existentes.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {clientesFiltrados.map((c) => {
                const nombreEmpresa =
                  c.empresa || c.nombre || `Cliente #${c.id}`;
                const nifTexto = c.nif || c.cif || null;
                const telefonoTexto = c.telefono || c.telf || null;

                return (
                  <div
                    key={c.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#292524] text-sm">
                          {nombreEmpresa}
                        </span>
                        {nifTexto && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FCF8E8] border border-[#F1DC93] text-[#4A3B12] font-semibold text-xs">
                            {nifTexto}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        {c.contacto && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50/90 text-sky-800 border border-sky-200/80 font-medium">
                            <User className="w-3 h-3" />
                            Contacto: {c.contacto}
                          </span>
                        )}
                        {telefonoTexto && (
                          <span className="inline-flex items-center gap-1 text-[#786E54]">
                            <Phone className="w-3.5 h-3.5 text-[#8C6D1F]" />
                            Tel: {telefonoTexto}
                          </span>
                        )}
                      </div>
                    </div>

                    {c.estado && (
                      <div className="flex items-center justify-end">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${estiloEstadoCliente(
                            c.estado
                          )}`}
                        >
                          {c.estado}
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
