"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Truck,
  Shovel,
  Users,
  Euro,
  ArrowUpRight,
  Building2,
  ClipboardList,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ObraResumen {
  id: string;
  nombre?: string | null;
  titulo?: string | null;
  estado?: string | null;
  cliente?: string | null;
}

interface VehiculoResumen {
  id: string;
  tipo?: string | null;
  estado?: string | null;
}

function badgeEstadoObra(estado: string | null | undefined) {
  switch ((estado || "").toLowerCase()) {
    case "en curso":
    case "activa":
    case "activo":
      return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
    case "planificado":
    case "pendiente":
      return "bg-sky-50/90 text-sky-800 border-sky-200/80";
    case "finalizada":
    case "completada":
      return "bg-stone-100/80 text-stone-700 border-stone-200/80";
    default:
      return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
  }
}

export default function ResumenPage() {
  const [cargando, setCargando] = useState(true);
  const [totalObras, setTotalObras] = useState<number>(0);
  const [totalVehiculos, setTotalVehiculos] = useState<number>(0);
  const [totalClientes, setTotalClientes] = useState<number>(0);
  const [totalFacturacion, setTotalFacturacion] = useState<number>(0);
  const [obrasRecientes, setObrasRecientes] = useState<ObraResumen[]>([]);
  const [vehiculosLista, setVehiculosLista] = useState<VehiculoResumen[]>([]);

  useEffect(() => {
    let activo = true;

    async function cargarResumen() {
      setCargando(true);

      const [obrasRes, vehiculosRes, clientesRes, facturacionRes] =
        await Promise.allSettled([
          supabase.from("obras").select("*").limit(20),
          supabase.from("vehiculos").select("*").limit(50),
          supabase.from("clientes").select("id").limit(100),
          supabase.from("facturacion").select("*").limit(100),
        ]);

      if (!activo) return;

      if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
        const rows = (obrasRes.value.data ?? []) as ObraResumen[];
        setTotalObras(rows.length);
        setObrasRecientes(rows.slice(0, 5));
      } else {
        setTotalObras(0);
        setObrasRecientes([]);
      }

      if (vehiculosRes.status === "fulfilled" && !vehiculosRes.value.error) {
        const rows = (vehiculosRes.value.data ?? []) as VehiculoResumen[];
        setTotalVehiculos(rows.length);
        setVehiculosLista(rows);
      } else {
        setTotalVehiculos(0);
        setVehiculosLista([]);
      }

      if (clientesRes.status === "fulfilled" && !clientesRes.value.error) {
        setTotalClientes((clientesRes.value.data ?? []).length);
      } else {
        setTotalClientes(0);
      }

      if (facturacionRes.status === "fulfilled" && !facturacionRes.value.error) {
        const rows = (facturacionRes.value.data ?? []) as Record<string, unknown>[];
        const suma = rows.reduce((acc, item) => {
          const candidato =
            item.importe ?? item.total ?? item.monto ?? item.base_imponible ?? 0;
          const numero = typeof candidato === "number" ? candidato : Number(candidato);
          return acc + (Number.isFinite(numero) ? numero : 0);
        }, 0);
        setTotalFacturacion(suma);
      } else {
        setTotalFacturacion(0);
      }

      setCargando(false);
    }

    cargarResumen();

    return () => {
      activo = false;
    };
  }, []);

  const resumenFlotaPorTipo = vehiculosLista.reduce<Record<string, number>>(
    (acc, v) => {
      const clave = (v.tipo || v.estado || "Vehículo").trim();
      acc[clave] = (acc[clave] || 0) + 1;
      return acc;
    },
    {}
  );

  const entradasFlota = Object.entries(resumenFlotaPorTipo);

  const kpis = [
    {
      titulo: "Obras registradas",
      valor: cargando ? "—" : String(totalObras),
      subtexto: "Datos en tiempo real",
      href: "/obras",
      icono: Shovel,
      badgeClass: "bg-amber-100/80 text-amber-900 border-amber-300/80",
    },
    {
      titulo: "Vehículos y maquinaria",
      valor: cargando ? "—" : String(totalVehiculos),
      subtexto: "Control de flota",
      href: "/vehiculos",
      icono: Truck,
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    },
    {
      titulo: "Facturación acumulada",
      valor: cargando
        ? "—"
        : `${totalFacturacion.toLocaleString("es-ES", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} €`,
      subtexto: "Registro contable",
      href: "/facturacion",
      icono: Euro,
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    {
      titulo: "Empresas en directorio",
      valor: cargando ? "—" : String(totalClientes),
      subtexto: "Clientes y proveedores",
      href: "/clientes",
      icono: Users,
      badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
    },
  ];

  return (
    <ModuloShell
      titulo="Resumen general"
      descripcion="Panel ejecutivo de operaciones, obras, flota, clientes y facturación en NexusERP."
      soloOperarioPermitido={false}
    >
      <div className="space-y-6">
        {/* Cabecera ejecutiva */}
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3CC] border border-[#F1DC93] flex items-center justify-center text-[#6E5612] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#292524]">
                Transports i Excavacions Llabrés Pocoví S.L.
              </h3>
              <p className="text-xs text-[#6E6242] mt-0.5">
                Visión consolidada de la actividad operativa conectada a Supabase.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center self-start sm:self-auto px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FCF8E8] text-[#4A3B12] border border-[#EBD282]">
            Ejercicio 2026
          </span>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icono = kpi.icono;
            return (
              <Link
                key={kpi.titulo}
                href={kpi.href}
                className="bg-white border border-[#E8E4DA] hover:border-[#E4C565] rounded-2xl p-5 flex flex-col justify-between transition shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-xs font-semibold text-[#6E6242]">
                    {kpi.titulo}
                  </span>
                  <span
                    className={`p-2.5 rounded-xl border ${kpi.badgeClass}`}
                  >
                    <Icono className="w-4 h-4" />
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-2xl font-bold tracking-tight text-[#292524]">
                    {kpi.valor}
                  </p>
                  <p className="text-xs text-[#7D7050] mt-1 inline-flex items-center gap-1 font-medium">
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8C6D1F]" />
                    <span>{kpi.subtexto}</span>
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bloques inferiores */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Obras registradas */}
          <div className="lg:col-span-2 bg-white border border-[#E8E4DA] rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#8C6D1F]" />
                <h3 className="text-sm font-semibold text-[#292524]">
                  Obras registradas en el sistema
                </h3>
              </div>
              <Link
                href="/obras"
                className="text-xs font-medium text-[#6E5612] hover:underline"
              >
                Ver todas
              </Link>
            </div>

            {cargando ? (
              <p className="text-xs text-[#786E54] py-6 text-center">
                Cargando obras desde Supabase...
              </p>
            ) : obrasRecientes.length === 0 ? (
              <div className="rounded-xl bg-[#FFFDF7] border border-[#F5E9C2] p-6 text-center space-y-1">
                <p className="text-xs font-semibold text-[#3F3A2C]">
                  No hay obras registradas todavía
                </p>
                <p className="text-xs text-[#85795B]">
                  Los registros aparecerán aquí automáticamente al crearlos en Obras.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {obrasRecientes.map((obra) => {
                  const tituloObra =
                    obra.nombre || obra.titulo || `Obra #${obra.id}`;
                  return (
                    <div
                      key={obra.id}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-xl bg-[#FFFDF7] border border-[#F5E9C2]"
                    >
                      <div>
                        <p className="font-semibold text-[#292524]">
                          {tituloObra}
                        </p>
                        {obra.cliente && (
                          <p className="text-xs text-[#786E54] mt-0.5">
                            Cliente: {obra.cliente}
                          </p>
                        )}
                      </div>
                      {obra.estado && (
                        <span
                          className={`self-start sm:self-auto px-2.5 py-1 rounded-full text-xs font-medium border ${badgeEstadoObra(
                            obra.estado
                          )}`}
                        >
                          {obra.estado}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Resumen de flota */}
          <div className="bg-white border border-[#E8E4DA] rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-[#292524]">
                Estado de flota
              </h3>
              <Link
                href="/vehiculos"
                className="text-xs font-medium text-[#6E5612] hover:underline"
              >
                Gestionar
              </Link>
            </div>

            {cargando ? (
              <p className="text-xs text-[#786E54] py-6 text-center">
                Cargando flota desde Supabase...
              </p>
            ) : entradasFlota.length === 0 ? (
              <div className="rounded-xl bg-[#FFFDF7] border border-[#F5E9C2] p-6 text-center space-y-1">
                <p className="text-xs font-semibold text-[#3F3A2C]">
                  Sin vehículos registrados
                </p>
                <p className="text-xs text-[#85795B]">
                  Añade vehículos o maquinaria en el módulo Vehículos.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {entradasFlota.map(([categoria, cantidad]) => (
                  <div
                    key={categoria}
                    className="flex items-center justify-between text-[#57503E] pb-2.5 border-b border-[#F8F0D4] last:border-b-0 last:pb-0"
                  >
                    <span>{categoria}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FCF8E8] border border-[#F2DF99] text-[#292524] font-semibold text-xs">
                      {cantidad}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModuloShell>
  );
}
