"use client";

import React, { useEffect, useMemo, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Compass, Plus, Search, TrendingUp } from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

interface EstudioViabilidadRaw {
  id?: string | number;
  fecha?: string | null;
  cod_obra?: string | null;
  codObra?: string | null;
  obra?: string | null;
  nombre_obra?: string | null;
  cliente?: string | null;
  total_horas?: number | string | null;
  totalHoras?: number | string | null;
  prod_trailers?: number | string | null;
  prodTrailers?: number | string | null;
  prod_3_ejes?: number | string | null;
  prod3Ejes?: number | string | null;
  prod_mixta_jcb?: number | string | null;
  prodMixtaJcb?: number | string | null;
  prod_bobcat?: number | string | null;
  prodBobcat?: number | string | null;
  prod_multilift?: number | string | null;
  prodMultilift?: number | string | null;
  prod_mini?: number | string | null;
  prodMini?: number | string | null;
  prod_takeuchi?: number | string | null;
  prodTakeuchi?: number | string | null;
  prod_gondola?: number | string | null;
  prodGondola?: number | string | null;
  prod_operarios?: number | string | null;
  prodOperarios?: number | string | null;
  coste_horas?: number | string | null;
  costeHoras?: number | string | null;
  gasto_gasoil?: number | string | null;
  gastoGasoil?: number | string | null;
  gasto_gasoil_b?: number | string | null;
  gastoGasoilB?: number | string | null;
  presupuesto?: number | string | null;
  ingreso?: number | string | null;
  facturacion_final?: number | string | null;
  facturacionFinal?: number | string | null;
  costeEstimado?: number | string | null;
  coste_estimado?: number | string | null;
  facturacion_simulada?: number | string | null;
  facturacionSimulada?: number | string | null;
  margen?: number | string | null;
}

interface FilaViabilidad {
  id: string;
  fecha: string;
  codObra: string;
  obra: string;
  cliente: string;
  totalHoras: number;
  prodTrailers: number;
  prod3Ejes: number;
  prodMixtaJcb: number;
  prodBobcat: number;
  prodMultilift: number;
  prodMini: number;
  prodTakeuchi: number;
  prodGondola: number;
  prodOperarios: number;
  costeHoras: number;
  gastoGasoil: number;
  gastoGasoilB: number;
  facturacionFinal: number;
  facturacionSimulada: number;
  margenGuardado: number | string | null;
}

const CODIGOS_OBRA = [
  "COD.46", "COD.37", "COD.32", "COD.34", "COD.38", "COD.41", "COD.48", "COD.44",
  "COD.47", "COD.35", "COD.36", "COD.23", "COD.18", "COD.19", "COD.20", "COD.21",
  "COD.22", "COD.24", "COD.25", "COD.26", "COD.27", "COD.28", "COD.29", "COD.30",
  "COD.31", "COD.33", "COD.39", "COD.40", "COD.42", "COD.43", "COD.45", "COD.49",
  "COD.50", "COD.51", "COD.52", "COD.53",
];

function parsearNumero(valor: number | string | null | undefined): number {
  if (valor === null || valor === undefined || valor === "") return 0;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const limpio = String(valor)
    .replace("€", "")
    .replace("%", "")
    .replace(/\s+/g, "")
    .replace(",", ".")
    .trim();
  const num = Number(limpio);
  return Number.isFinite(num) ? num : 0;
}

function crearFilasBase(): FilaViabilidad[] {
  return CODIGOS_OBRA.map((codObra, i) => ({
    id: `base-${i}-${codObra}`,
    fecha: "2026-11-15",
    codObra,
    obra: "",
    cliente: "",
    totalHoras: 0,
    prodTrailers: 0,
    prod3Ejes: 0,
    prodMixtaJcb: 0,
    prodBobcat: 0,
    prodMultilift: 0,
    prodMini: 0,
    prodTakeuchi: 0,
    prodGondola: 0,
    prodOperarios: 0,
    costeHoras: 0,
    gastoGasoil: 0,
    gastoGasoilB: 0,
    facturacionFinal: 0,
    facturacionSimulada: 0,
    margenGuardado: null,
  }));
}

function normalizarFila(raw: EstudioViabilidadRaw, index: number): FilaViabilidad {
  const codObra = String(raw.cod_obra ?? raw.codObra ?? `COD.${index + 1}`).trim();
  const obra = String(raw.obra ?? raw.nombre_obra ?? "").trim();
  const ingresoBase = parsearNumero(
    raw.facturacion_final ?? raw.facturacionFinal ?? raw.presupuesto ?? raw.ingreso
  );
  const costeBase = parsearNumero(
    raw.coste_horas ?? raw.costeHoras ?? raw.coste_estimado ?? raw.costeEstimado
  );

  return {
    id: String(raw.id ?? `db-${index}-${codObra}`),
    fecha: String(raw.fecha ?? "2026-11-15").slice(0, 10),
    codObra,
    obra,
    cliente: String(raw.cliente ?? "").trim(),
    totalHoras: parsearNumero(raw.total_horas ?? raw.totalHoras),
    prodTrailers: parsearNumero(raw.prod_trailers ?? raw.prodTrailers),
    prod3Ejes: parsearNumero(raw.prod_3_ejes ?? raw.prod3Ejes),
    prodMixtaJcb: parsearNumero(raw.prod_mixta_jcb ?? raw.prodMixtaJcb),
    prodBobcat: parsearNumero(raw.prod_bobcat ?? raw.prodBobcat),
    prodMultilift: parsearNumero(raw.prod_multilift ?? raw.prodMultilift),
    prodMini: parsearNumero(raw.prod_mini ?? raw.prodMini),
    prodTakeuchi: parsearNumero(raw.prod_takeuchi ?? raw.prodTakeuchi),
    prodGondola: parsearNumero(raw.prod_gondola ?? raw.prodGondola),
    prodOperarios: parsearNumero(raw.prod_operarios ?? raw.prodOperarios),
    costeHoras: costeBase,
    gastoGasoil: parsearNumero(raw.gasto_gasoil ?? raw.gastoGasoil),
    gastoGasoilB: parsearNumero(raw.gasto_gasoil_b ?? raw.gastoGasoilB),
    facturacionFinal: ingresoBase,
    facturacionSimulada: parsearNumero(
      raw.facturacion_simulada ?? raw.facturacionSimulada
    ),
    margenGuardado: raw.margen ?? null,
  };
}

function formatearEuros(valor: number): string {
  return `${Number(valor || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function formatearPorcentaje(ratio: number): string {
  if (!Number.isFinite(ratio) || Number.isNaN(ratio)) return "0,00%";
  return `${(ratio * 100).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

function estiloBadgeMargen(valorPorcentaje: number) {
  if (valorPorcentaje >= 15) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (valorPorcentaje < 0) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FCF8E8] text-[#5C4B16] border-[#F3DF99]";
}

export default function ViabilidadPage() {
  const [filas, setFilas] = useState<FilaViabilidad[]>(() => crearFilasBase());
  const [cargando, setCargando] = useState(true);
  const [avisoTabla, setAvisoTabla] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [fechaDesde, setFechaDesde] = useState("2026-11-01");
  const [fechaHasta, setFechaHasta] = useState("2026-11-30");

  useEffect(() => {
    let activo = true;

    async function cargarEstudios() {
      setCargando(true);
      setAvisoTabla(null);

      if (!supabase) {
        if (activo) setCargando(false);
        return;
      }

      const { data, error } = await supabase.from("viabilidad").select("*");

      if (!activo) return;

      if (error) {
        setAvisoTabla(
          `Mostrando plantilla base local (${error.message}). Crea la tabla public.viabilidad en Supabase para persistir registros.`
        );
        setFilas(crearFilasBase());
      } else if (Array.isArray(data) && data.length > 0) {
        const desdeBD = (data as EstudioViabilidadRaw[]).map(normalizarFila);
        const codigosExistentes = new Set(
          desdeBD.map((item) => item.codObra.toLowerCase())
        );
        const complementarias = crearFilasBase().filter(
          (base) => !codigosExistentes.has(base.codObra.toLowerCase())
        );
        setFilas([...desdeBD, ...complementarias]);
      } else {
        setFilas(crearFilasBase());
      }

      setCargando(false);
    }

    void cargarEstudios();

    return () => {
      activo = false;
    };
  }, []);

  const agregarEstudioManual = () => {
    const siguienteNum = filas.length + 1;
    setFilas((prev) => [
      {
        id: `manual-${Date.now()}`,
        fecha: fechaDesde || "2026-11-01",
        codObra: `COD.${siguienteNum}`,
        obra: "",
        cliente: "",
        totalHoras: 0,
        prodTrailers: 0,
        prod3Ejes: 0,
        prodMixtaJcb: 0,
        prodBobcat: 0,
        prodMultilift: 0,
        prodMini: 0,
        prodTakeuchi: 0,
        prodGondola: 0,
        prodOperarios: 0,
        costeHoras: 0,
        gastoGasoil: 0,
        gastoGasoilB: 0,
        facturacionFinal: 0,
        facturacionSimulada: 0,
        margenGuardado: null,
      },
      ...prev,
    ]);
  };

  const actualizarSimulacion = (id: string, valor: number) => {
    setFilas((prev) =>
      prev.map((f) =>
        f.id === id
          ? { ...f, facturacionSimulada: Number.isNaN(valor) ? 0 : valor }
          : f
      )
    );
  };

  const filasCalculadas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return filas
      .filter((f) => {
        if (fechaDesde && f.fecha && f.fecha < fechaDesde) return false;
        if (fechaHasta && f.fecha && f.fecha > fechaHasta) return false;
        if (!texto) return true;

        return (
          f.codObra.toLowerCase().includes(texto) ||
          f.obra.toLowerCase().includes(texto) ||
          f.cliente.toLowerCase().includes(texto) ||
          String(f.margenGuardado ?? "").toLowerCase().includes(texto)
        );
      })
      .map((f) => {
        const produccionTotal =
          f.prodTrailers +
          f.prod3Ejes +
          f.prodMixtaJcb +
          f.prodBobcat +
          f.prodMultilift +
          f.prodMini +
          f.prodTakeuchi +
          f.prodGondola +
          f.prodOperarios;
        const gastoGasoilTotal = f.gastoGasoil + f.gastoGasoilB;
        const costeTotal = f.costeHoras + gastoGasoilTotal;
        const beneficio = f.facturacionFinal - costeTotal;
        const margenRealRatio =
          f.facturacionFinal !== 0 ? beneficio / f.facturacionFinal : 0;
        const margenSimuladoRatio =
          f.facturacionSimulada !== 0
            ? (f.facturacionSimulada - costeTotal) / f.facturacionSimulada
            : 0;

        return {
          ...f,
          produccionTotal,
          gastoGasoilTotal,
          costeTotal,
          beneficio,
          margenRealRatio,
          margenRealPct: margenRealRatio * 100,
          margenSimuladoRatio,
          margenSimuladoPct: margenSimuladoRatio * 100,
        };
      });
  }, [filas, busqueda, fechaDesde, fechaHasta]);

  return (
    <ModuloShell
      titulo="Viabilidad y estudios de obras"
      descripcion="Rentabilidad por obra y periodo: producción por equipo y operario, gasóleo, costes, beneficio, margen real y facturación simulada."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Compass className="w-4 h-4 text-[#8C6D1F]" />
              <span>Estudios de viabilidad · Periodo {fechaDesde} a {fechaHasta}</span>
            </div>

            <button
              type="button"
              onClick={agregarEstudioManual}
              className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo estudio
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="text-xs font-semibold text-[#3F3A2C]">
              FECHA DESDE
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="mt-1 w-full text-xs px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524]"
              />
            </label>

            <label className="text-xs font-semibold text-[#3F3A2C]">
              FECHA HASTA
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="mt-1 w-full text-xs px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524]"
              />
            </label>

            <div className="sm:col-span-2 relative flex flex-col justify-end">
              <Search className="w-4 h-4 text-[#9A8B5A] left-3.5 bottom-2.5 absolute" />
              <input
                type="text"
                placeholder="Buscar por COD.OBRA, obra, cliente o margen..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-10 pr-4 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72]"
              />
            </div>
          </div>
        </div>

        {avisoTabla && (
          <div className="bg-amber-50/90 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3 text-xs">
            {avisoTabla}
          </div>
        )}

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando estudios de viabilidad desde Supabase...
            </div>
          ) : filasCalculadas.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay estudios que coincidan con el filtro
              </p>
              <p className="text-xs text-[#85795B]">
                Ajusta el rango de fechas o limpia la búsqueda para ver los registros.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FFFDF7] border-b border-[#EFE0AC] text-[#6E6242] uppercase text-[10px] whitespace-nowrap">
                    <th className="py-3 px-3">COD.OBRA</th>
                    <th className="py-3 px-3">OBRA</th>
                    <th className="py-3 px-3">CLIENTE</th>
                    <th className="py-3 px-3 text-right">TOTAL HORAS</th>
                    <th className="py-3 px-3 text-right">TRÁILERS</th>
                    <th className="py-3 px-3 text-right">3 EJES</th>
                    <th className="py-3 px-3 text-right">MIXTA/JCB</th>
                    <th className="py-3 px-3 text-right">BOBCAT</th>
                    <th className="py-3 px-3 text-right">MULTILIFT</th>
                    <th className="py-3 px-3 text-right">MINI</th>
                    <th className="py-3 px-3 text-right">TAKEUCHI</th>
                    <th className="py-3 px-3 text-right">GÓNDOLA</th>
                    <th className="py-3 px-3 text-right">OPERARIOS</th>
                    <th className="py-3 px-3 text-right">PROD. TOTAL</th>
                    <th className="py-3 px-3 text-right">COSTE HORAS</th>
                    <th className="py-3 px-3 text-right">GASOIL</th>
                    <th className="py-3 px-3 text-right">GASOIL B</th>
                    <th className="py-3 px-3 text-right">GASOIL TOTAL</th>
                    <th className="py-3 px-3 text-right">COSTE TOTAL</th>
                    <th className="py-3 px-3 text-right">FACT. FINAL</th>
                    <th className="py-3 px-3 text-right">BENEFICIO</th>
                    <th className="py-3 px-3 text-right">MARGEN REAL</th>
                    <th className="py-3 px-3 text-right">FACT. SIMULADA</th>
                    <th className="py-3 px-3 text-right">MARGEN SIMULADO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F8F0D4]">
                  {filasCalculadas.map((f) => (
                    <tr key={f.id} className="hover:bg-[#FFFDF5] whitespace-nowrap">
                      <td className="py-2.5 px-3 font-semibold text-[#292524]">
                        {f.codObra}
                      </td>
                      <td className="py-2.5 px-3 text-[#3F3A2C]">
                        {f.obra || `Estudio ${f.codObra}`}
                      </td>
                      <td className="py-2.5 px-3 text-[#6E6242]">
                        {f.cliente || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right">{f.totalHoras}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodTrailers)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prod3Ejes)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodMixtaJcb)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodBobcat)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodMultilift)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodMini)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodTakeuchi)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodGondola)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.prodOperarios)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#292524]">
                        {formatearEuros(f.produccionTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.costeHoras)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.gastoGasoil)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.gastoGasoilB)}</td>
                      <td className="py-2.5 px-3 text-right">{formatearEuros(f.gastoGasoilTotal)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-sky-900">
                        {formatearEuros(f.costeTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#292524]">
                        {formatearEuros(f.facturacionFinal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#292524]">
                        {formatearEuros(f.beneficio)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border font-semibold ${estiloBadgeMargen(
                            f.margenRealPct
                          )}`}
                        >
                          <TrendingUp className="w-3 h-3" />
                          {formatearPorcentaje(f.margenRealRatio)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          step="0.01"
                          value={f.facturacionSimulada}
                          onChange={(e) =>
                            actualizarSimulacion(f.id, parseFloat(e.target.value))
                          }
                          className="w-28 px-2 py-1 text-right text-xs bg-[#FFFDF7] border border-[#EFE0AC] rounded-lg text-[#292524]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border font-semibold ${estiloBadgeMargen(
                            f.margenSimuladoPct
                          )}`}
                        >
                          {formatearPorcentaje(f.margenSimuladoRatio)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModuloShell>
  );
}
