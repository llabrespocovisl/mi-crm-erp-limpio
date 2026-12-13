"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  FileText,
  FileSpreadsheet,
  ClipboardCheck,
  ArrowUpRight,
  Euro,
  RefreshCw,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

interface ApartadoConfig {
  titulo: string;
  descripcion: string;
  href: string;
  contador: string;
  icono: React.ComponentType<{ className?: string }>;
  badgeClass: string;
  cardGradiente: string;
  sombraReposo: string;
  sombraHover: string;
  enlaceClass: string;
}

function parsearImporte(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (typeof raw !== "string") return 0;
  const limpio = raw.replace(/[€\s]/g, "").trim();
  if (!limpio) return 0;
  const normalizado =
    limpio.includes(",") && limpio.includes(".")
      ? limpio.replace(/\./g, "").replace(",", ".")
      : limpio.replace(",", ".");
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : 0;
}

function TarjetaApartadoFlotante({ item }: { item: ApartadoConfig }) {
  const [flotando, setFlotando] = useState(false);
  const Icono = item.icono;

  return (
    <Link
      href={item.href}
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: flotando ? item.sombraHover : item.sombraReposo,
      }}
      className={`bg-gradient-to-br ${item.cardGradiente} rounded-[36px] p-6 flex flex-col justify-between gap-5 transition-all duration-200 group ${
        flotando ? "-translate-y-1.5 scale-[1.015]" : "translate-y-0 scale-100"
      }`}
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span
            style={{
              boxShadow:
                "0 8px 18px -6px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255,255,255,0.85)",
            }}
            className={`p-3 rounded-full transition-transform duration-200 ${
              flotando ? "scale-110" : "scale-100"
            } ${item.badgeClass}`}
          >
            <Icono className="w-4 h-4" />
          </span>
          <span className="px-3.5 py-1 rounded-full text-xs font-medium bg-white/90 text-slate-700 tabular-nums shadow-[0_6px_14px_-6px_rgba(15,23,42,0.12)]">
            {item.contador}
          </span>
        </div>

        <div>
          <h4 className="text-sm font-medium text-slate-800 tracking-[-0.01em] group-hover:text-indigo-700 transition-colors">
            {item.titulo}
          </h4>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {item.descripcion}
          </p>
        </div>
      </div>

      <div
        className={`pt-3 flex items-center justify-between text-xs font-medium ${item.enlaceClass}`}
      >
        <span>Abrir apartado</span>
        <span className="w-7 h-7 rounded-full bg-white/85 flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
          <ArrowUpRight className="w-4 h-4" />
        </span>
      </div>
    </Link>
  );
}

export default function FacturacionHomePage() {
  const [cargando, setCargando] = useState(true);
  const [totalFacturas, setTotalFacturas] = useState<number>(0);
  const [totalPresupuestos, setTotalPresupuestos] = useState<number>(0);
  const [totalAlbaranes, setTotalAlbaranes] = useState<number>(0);
  const [importeFacturado, setImporteFacturado] = useState<number>(0);
  const [flotandoResumen, setFlotandoResumen] = useState(false);

  const cargarResumenFacturacion = useCallback(async () => {
    setCargando(true);

    if (!supabase) {
      setTotalFacturas(0);
      setTotalPresupuestos(0);
      setTotalAlbaranes(0);
      setImporteFacturado(0);
      setCargando(false);
      return;
    }

    const [facRes, presRes, albRes] = await Promise.allSettled([
      supabase.from("facturacion").select("*").limit(200),
      supabase.from("presupuestos").select("id").limit(200),
      supabase.from("albaranes").select("id").limit(200),
    ]);

    if (facRes.status === "fulfilled" && !facRes.value.error) {
      const rows = (facRes.value.data ?? []) as Record<string, unknown>[];
      setTotalFacturas(rows.length);
      const suma = rows.reduce((acc, item) => {
        const raw = item.total ?? item.importe ?? item.monto ?? 0;
        return acc + parsearImporte(raw);
      }, 0);
      setImporteFacturado(suma);
    } else {
      setTotalFacturas(0);
      setImporteFacturado(0);
    }

    if (presRes.status === "fulfilled" && !presRes.value.error) {
      setTotalPresupuestos((presRes.value.data ?? []).length);
    } else {
      setTotalPresupuestos(0);
    }

    if (albRes.status === "fulfilled" && !albRes.value.error) {
      setTotalAlbaranes((albRes.value.data ?? []).length);
    } else {
      setTotalAlbaranes(0);
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarResumenFacturacion();
  }, [cargarResumenFacturacion]);

  const apartados: ApartadoConfig[] = [
    {
      titulo: "Facturas",
      descripcion:
        "Emisión, control de cobros, importes y estados de facturas.",
      href: "/facturacion/facturas",
      contador: cargando ? "—" : `${totalFacturas} registros`,
      icono: FileText,
      badgeClass: "bg-indigo-100 text-indigo-700",
      cardGradiente: "from-indigo-50/90 via-white to-white",
      sombraReposo:
        "0 24px 48px -12px rgba(79, 70, 229, 0.28), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
      sombraHover:
        "0 34px 64px -10px rgba(79, 70, 229, 0.42), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
      enlaceClass: "text-indigo-700",
    },
    {
      titulo: "Presupuestos",
      descripcion:
        "Ofertas, valoraciones de obra o transporte y seguimiento comercial.",
      href: "/facturacion/presupuestos",
      contador: cargando ? "—" : `${totalPresupuestos} registros`,
      icono: FileSpreadsheet,
      badgeClass: "bg-sky-100 text-sky-700",
      cardGradiente: "from-sky-50/90 via-white to-white",
      sombraReposo:
        "0 24px 48px -12px rgba(2, 132, 199, 0.28), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
      sombraHover:
        "0 34px 64px -10px rgba(2, 132, 199, 0.42), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
      enlaceClass: "text-sky-700",
    },
    {
      titulo: "Albaranes",
      descripcion:
        "Justificantes de entrega, viajes, materiales y pesajes vinculados.",
      href: "/facturacion/albaranes",
      contador: cargando ? "—" : `${totalAlbaranes} registros`,
      icono: ClipboardCheck,
      badgeClass: "bg-emerald-100 text-emerald-700",
      cardGradiente: "from-emerald-50/90 via-white to-white",
      sombraReposo:
        "0 24px 48px -12px rgba(5, 150, 105, 0.26), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
      sombraHover:
        "0 34px 64px -10px rgba(5, 150, 105, 0.40), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
      enlaceClass: "text-emerald-700",
    },
  ];

  return (
    <ModuloShell
      titulo="Facturación"
      descripcion="Gestión centralizada de facturas, presupuestos y albaranes de facturación."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-6 overflow-x-hidden`}
      >
        <div
          onMouseEnter={() => setFlotandoResumen(true)}
          onMouseLeave={() => setFlotandoResumen(false)}
          style={{
            boxShadow: flotandoResumen
              ? "0 34px 64px -10px rgba(225, 29, 72, 0.32), 0 18px 32px -6px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)"
              : "0 24px 48px -12px rgba(225, 29, 72, 0.22), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className={`bg-gradient-to-br from-rose-50/85 via-white to-indigo-50/60 rounded-[36px] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 transition-all duration-200 ${
            flotandoResumen
              ? "-translate-y-1 scale-[1.01]"
              : "translate-y-0 scale-100"
          }`}
        >
          <div className="flex items-center gap-4">
            <span
              style={{
                boxShadow:
                  "0 8px 18px -6px rgba(225, 29, 72, 0.34), inset 0 1px 0 rgba(255,255,255,0.85)",
              }}
              className={`w-11 h-11 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 transition-transform duration-200 ${
                flotandoResumen ? "scale-110" : "scale-100"
              }`}
            >
              <Euro className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-medium text-slate-800 tracking-[-0.01em]">
                Volumen facturado registrado
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Accede a cada apartado para consultar o gestionar sus documentos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <button
              type="button"
              disabled={cargando}
              onClick={() => {
                void cargarResumenFacturacion();
              }}
              style={{
                boxShadow:
                  "0 8px 18px -6px rgba(79, 70, 229, 0.24), inset 0 1px 0 rgba(255,255,255,0.9)",
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/90 hover:bg-white disabled:opacity-50 text-slate-700 text-xs font-medium transition-all duration-200 cursor-pointer"
              title="Actualizar resumen"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>

            <div
              style={{
                boxShadow:
                  "0 12px 26px -10px rgba(79, 70, 229, 0.24), inset 0 1px 0 rgba(255,255,255,0.95)",
              }}
              className="px-5 py-3 rounded-[28px] bg-white/95 text-right shrink-0"
            >
              <span className="block text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                Total acumulado
              </span>
              <span className="text-base font-medium text-slate-800 tabular-nums">
                {cargando
                  ? "—"
                  : `${importeFacturado.toLocaleString("es-ES", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} €`}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {apartados.map((item) => (
            <TarjetaApartadoFlotante key={item.href} item={item} />
          ))}
        </div>
      </div>
    </ModuloShell>
  );
}