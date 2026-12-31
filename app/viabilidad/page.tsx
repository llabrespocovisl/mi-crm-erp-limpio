"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Inter } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Building2,
  Truck,
  Wrench,
  Users,
  Plus,
  Search,
  TrendingUp,
  LayoutList,
  LayoutGrid,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Maximize2,
  Sparkles,
  Receipt,
} from "lucide-react";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

interface VistaViabilidadRow {
  informe_id?: string | null;
  fecha?: string | null;
  obra_clave?: string | null;
  obra_nombre?: string | null;
  cliente_nombre?: string | null;
  matricula_o_equipo?: string | null;
  operario_nombre?: string | null;
  horas?: number | string | null;
  tarifa_hora_aplicada?: number | string | null;
  coste_hora_operario?: number | string | null;
  valoracion_horas?: number | string | null;
  coste_mano_obra?: number | string | null;
  litros_gasoil_imputados?: number | string | null;
  coste_gasoil_imputado?: number | string | null;
  coste_total_estimado?: number | string | null;
  margen_estimado_horas?: number | string | null;
}

interface FacturaRowRaw {
  id?: string | number;
  cod_obra?: string | null;
  obra?: string | null;
  total?: number | string | null;
  importe?: number | string | null;
  base_imponible?: number | string | null;
  estado?: string | null;
}

interface ViabilidadDbRaw {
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
  otra_produccion?: number | string | null;
  otraProduccion?: number | string | null;
  coste_horas?: number | string | null;
  costeHoras?: number | string | null;
  gasto_gasoil?: number | string | null;
  gastoGasoil?: number | string | null;
  gasto_gasoil_b?: number | string | null;
  gastoGasoilB?: number | string | null;
  otros_gastos?: number | string | null;
  otrosGastos?: number | string | null;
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

type CategoriaRentabilidad = "OBRAS" | "CAMIONES" | "MAQUINAS" | "OPERARIOS";
type FiltroMargen = "TODOS" | "RENTABLES" | "AJUSTADOS" | "PERDIDA";

interface FilaViabilidad {
  id: string;
  categoria: CategoriaRentabilidad;
  fecha: string;
  codigo: string;
  titulo: string;
  subtitulo: string;
  numAlbaranes: number;
  totalHoras: number;
  litrosGasoil: number;
  prodTrailers: number;
  prod3Ejes: number;
  prodMixtaJcb: number;
  prodBobcat: number;
  prodMultilift: number;
  prodMini: number;
  prodTakeuchi: number;
  prodGondola: number;
  prodOperarios: number;
  otraProduccion: number;
  costeHoras: number;
  gastoGasoil: number;
  gastoGasoilB: number;
  otrosGastos: number;
  facturacionFinal: number;
  facturacionFacturas: number;
  facturacionSimulada: number;
}

interface FilaCalculada extends FilaViabilidad {
  facturacionTotalReal: number;
  produccionTotal: number;
  gastoGasoilTotal: number;
  costeTotal: number;
  beneficio: number;
  beneficioSimulado: number;
  margenRealRatio: number;
  margenRealPct: number;
  margenSimuladoRatio: number;
  margenSimuladoPct: number;
  costePorHora: number;
  ingresoPorHora: number;
  facturacionObjetivo15: number;
  diagnostico: string;
}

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

function esCamion(texto: string): boolean {
  const t = texto.toUpperCase();
  return (
    t.includes("TRÁILER") ||
    t.includes("TRAILER") ||
    t.includes("3 EJES") ||
    t.includes("MULTILIFT") ||
    t.includes("GÓNDOLA") ||
    t.includes("GONDOLA") ||
    t.includes("CAMIÓN") ||
    t.includes("CAMION") ||
    /^[0-9]{4}[A-Z]{3}$/.test(t.replace(/\s+/g, ""))
  );
}

function imputarProduccionPorEquipo(
  target: FilaViabilidad,
  equipoTexto: string,
  importe: number
) {
  if (!importe) return;
  const t = equipoTexto.toUpperCase();
  if (t.includes("TRÁILER") || t.includes("TRAILER")) {
    target.prodTrailers += importe;
  } else if (t.includes("3 EJES") || t.includes("3EJES")) {
    target.prod3Ejes += importe;
  } else if (t.includes("MIXTA") || t.includes("JCB")) {
    target.prodMixtaJcb += importe;
  } else if (t.includes("BOBCAT")) {
    target.prodBobcat += importe;
  } else if (t.includes("MULTILIFT")) {
    target.prodMultilift += importe;
  } else if (t.includes("MINI")) {
    target.prodMini += importe;
  } else if (t.includes("TAKEUCHI")) {
    target.prodTakeuchi += importe;
  } else if (t.includes("GÓNDOLA") || t.includes("GONDOLA")) {
    target.prodGondola += importe;
  } else if (t.includes("OPERARIO") || t.includes("PEÓN") || t.includes("PEON")) {
    target.prodOperarios += importe;
  } else {
    target.otraProduccion += importe;
  }
}

function normalizarObraDb(raw: ViabilidadDbRaw, index: number): FilaViabilidad {
  const cod = String(raw.cod_obra ?? raw.codObra ?? `OBR-${index + 1}`).trim();
  const obra = String(raw.obra ?? raw.nombre_obra ?? "").trim();
  const ingreso = parsearNumero(
    raw.facturacion_final ?? raw.facturacionFinal ?? raw.presupuesto ?? raw.ingreso
  );
  const coste = parsearNumero(
    raw.coste_horas ?? raw.costeHoras ?? raw.coste_estimado ?? raw.costeEstimado
  );

  return {
    id: String(raw.id ?? `db-${index}-${cod}`),
    categoria: "OBRAS",
    fecha: String(raw.fecha ?? "").slice(0, 10),
    codigo: cod,
    titulo: obra ? (obra.startsWith(cod) ? obra : `${cod} · ${obra}`) : cod,
    subtitulo: String(raw.cliente ?? "").trim() || "Sin cliente",
    numAlbaranes: 0,
    totalHoras: parsearNumero(raw.total_horas ?? raw.totalHoras),
    litrosGasoil: 0,
    prodTrailers: parsearNumero(raw.prod_trailers ?? raw.prodTrailers),
    prod3Ejes: parsearNumero(raw.prod_3_ejes ?? raw.prod3Ejes),
    prodMixtaJcb: parsearNumero(raw.prod_mixta_jcb ?? raw.prodMixtaJcb),
    prodBobcat: parsearNumero(raw.prod_bobcat ?? raw.prodBobcat),
    prodMultilift: parsearNumero(raw.prod_multilift ?? raw.prodMultilift),
    prodMini: parsearNumero(raw.prod_mini ?? raw.prodMini),
    prodTakeuchi: parsearNumero(raw.prod_takeuchi ?? raw.prodTakeuchi),
    prodGondola: parsearNumero(raw.prod_gondola ?? raw.prodGondola),
    prodOperarios: parsearNumero(raw.prod_operarios ?? raw.prodOperarios),
    otraProduccion: parsearNumero(raw.otra_produccion ?? raw.otraProduccion),
    costeHoras: coste,
    gastoGasoil: parsearNumero(raw.gasto_gasoil ?? raw.gastoGasoil),
    gastoGasoilB: parsearNumero(raw.gasto_gasoil_b ?? raw.gastoGasoilB),
    otrosGastos: parsearNumero(raw.otros_gastos ?? raw.otrosGastos),
    facturacionFinal: ingreso,
    facturacionFacturas: 0,
    facturacionSimulada: parsearNumero(
      raw.facturacion_simulada ?? raw.facturacionSimulada
    ),
  };
}

function construirCategoriasDesdeVista(rows: VistaViabilidadRow[]): {
  obras: FilaViabilidad[];
  camiones: FilaViabilidad[];
  maquinas: FilaViabilidad[];
  operarios: FilaViabilidad[];
} {
  const mapObras = new Map<string, FilaViabilidad>();
  const mapCamiones = new Map<string, FilaViabilidad>();
  const mapMaquinas = new Map<string, FilaViabilidad>();
  const mapOperarios = new Map<string, FilaViabilidad>();

  const acumular = (
    target: Map<string, FilaViabilidad>,
    clave: string,
    categoria: CategoriaRentabilidad,
    codigo: string,
    titulo: string,
    subtitulo: string,
    r: VistaViabilidadRow,
    idx: number
  ) => {
    const fechaRow = String(r.fecha ?? "").slice(0, 10);
    const horas = parsearNumero(r.horas);
    const valoracion = parsearNumero(r.valoracion_horas);
    const costeMo = parsearNumero(r.coste_mano_obra) || horas * 30;
    const litrosGas = parsearNumero(r.litros_gasoil_imputados);
    const costeGas = parsearNumero(r.coste_gasoil_imputado);
    const equipoTexto = String(r.matricula_o_equipo ?? "").trim();

    let actual = target.get(clave);
    if (!actual) {
      actual = {
        id: `${categoria.toLowerCase()}-${idx}-${clave}`,
        categoria,
        fecha: fechaRow,
        codigo,
        titulo,
        subtitulo,
        numAlbaranes: 1,
        totalHoras: horas,
        litrosGasoil: litrosGas,
        prodTrailers: 0,
        prod3Ejes: 0,
        prodMixtaJcb: 0,
        prodBobcat: 0,
        prodMultilift: 0,
        prodMini: 0,
        prodTakeuchi: 0,
        prodGondola: 0,
        prodOperarios: 0,
        otraProduccion: 0,
        costeHoras: costeMo,
        gastoGasoil: costeGas,
        gastoGasoilB: 0,
        otrosGastos: 0,
        facturacionFinal: valoracion,
        facturacionFacturas: 0,
        facturacionSimulada: valoracion,
      };
      imputarProduccionPorEquipo(actual, equipoTexto, valoracion);
      target.set(clave, actual);
    } else {
      actual.numAlbaranes += 1;
      actual.totalHoras += horas;
      actual.litrosGasoil += litrosGas;
      actual.costeHoras += costeMo;
      actual.gastoGasoil += costeGas;
      actual.facturacionFinal += valoracion;
      actual.facturacionSimulada += valoracion;
      imputarProduccionPorEquipo(actual, equipoTexto, valoracion);
      if (fechaRow && (!actual.fecha || fechaRow > actual.fecha)) {
        actual.fecha = fechaRow;
      }
    }
  };

  rows.forEach((r, idx) => {
    const esSinObra =
      !r.obra_nombre ||
      String(r.obra_nombre).trim() === "" ||
      String(r.obra_clave ?? "").toUpperCase() === "SIN_OBRA";

    const nombreObra = esSinObra ? "Sin obra" : String(r.obra_nombre).trim();
    const claveObra = esSinObra ? "SIN_OBRA" : nombreObra.toUpperCase();
    const cliente =
      String(r.cliente_nombre ?? "").trim() ||
      (esSinObra ? "Sin cliente asignado" : "Sin cliente");

    acumular(
      mapObras,
      claveObra,
      "OBRAS",
      esSinObra
        ? "SIN-OBRA"
        : nombreObra.split("·")[0].trim() || `OBR-${idx + 1}`,
      nombreObra,
      cliente,
      r,
      idx
    );

    const equipo = String(r.matricula_o_equipo ?? "").trim();
    if (equipo) {
      const claveEq = equipo.toUpperCase();
      if (esCamion(equipo)) {
        acumular(
          mapCamiones,
          claveEq,
          "CAMIONES",
          claveEq,
          equipo,
          nombreObra,
          r,
          idx
        );
      } else {
        acumular(
          mapMaquinas,
          claveEq,
          "MAQUINAS",
          claveEq,
          equipo,
          nombreObra,
          r,
          idx
        );
      }
    }

    const operario = String(r.operario_nombre ?? "").trim();
    if (operario) {
      const claveOp = operario.toUpperCase();
      acumular(
        mapOperarios,
        claveOp,
        "OPERARIOS",
        `OP-${idx + 1}`,
        operario,
        equipo || nombreObra,
        r,
        idx
      );
    }
  });

  return {
    obras: Array.from(mapObras.values()),
    camiones: Array.from(mapCamiones.values()),
    maquinas: Array.from(mapMaquinas.values()),
    operarios: Array.from(mapOperarios.values()),
  };
}

function aplicarFacturasAObras(
  obras: FilaViabilidad[],
  facturas: FacturaRowRaw[]
): FilaViabilidad[] {
  if (!Array.isArray(facturas) || facturas.length === 0) return obras;

  const importePorClave = new Map<string, number>();
  facturas.forEach((f) => {
    const estado = String(f.estado ?? "").toUpperCase();
    if (estado === "ANULADA" || estado === "CANCELADA") return;
    const clave = String(f.cod_obra ?? f.obra ?? "")
      .trim()
      .toUpperCase();
    if (!clave) return;
    const monto = parsearNumero(f.total ?? f.importe ?? f.base_imponible);
    importePorClave.set(clave, (importePorClave.get(clave) || 0) + monto);
  });

  return obras.map((o) => {
    const codKey = o.codigo.toUpperCase();
    const tituloKey = o.titulo.toUpperCase();
    const extraFactura =
      (importePorClave.get(codKey) || 0) +
      (tituloKey !== codKey ? importePorClave.get(tituloKey) || 0 : 0);
    if (extraFactura === 0) return o;
    return {
      ...o,
      facturacionFacturas: extraFactura,
      facturacionFinal: o.facturacionFinal + extraFactura,
    };
  });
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
    return "bg-emerald-50/80 text-emerald-700 border-emerald-200/80";
  }
  if (valorPorcentaje < 0) {
    return "bg-rose-50/80 text-rose-700 border-rose-200/80";
  }
  return "bg-amber-50/70 text-amber-800 border-amber-200/80";
}

function EsquemaRentabilidad({
  fila,
  onSimular,
  onCerrar,
  onAbrirPantallaGrande,
  esPantallaGrande = false,
}: {
  fila: FilaCalculada;
  onSimular: (id: string, valor: number) => void;
  onCerrar: () => void;
  onAbrirPantallaGrande?: () => void;
  esPantallaGrande?: boolean;
}) {
  const baseReferencia = Math.max(
    fila.facturacionTotalReal,
    fila.produccionTotal,
    fila.costeTotal,
    1
  );
  const pctCoste = Math.min(
    100,
    Math.max(0, (fila.costeTotal / baseReferencia) * 100)
  );
  const pctFact = Math.min(
    100,
    Math.max(0, (fila.facturacionTotalReal / baseReferencia) * 100)
  );

  const partidasProduccion = [
    { label: "Tráilers", valor: fila.prodTrailers },
    { label: "3 Ejes", valor: fila.prod3Ejes },
    { label: "Mixta / JCB", valor: fila.prodMixtaJcb },
    { label: "Bobcat", valor: fila.prodBobcat },
    { label: "Multilift", valor: fila.prodMultilift },
    { label: "Mini", valor: fila.prodMini },
    { label: "Takeuchi", valor: fila.prodTakeuchi },
    { label: "Góndola", valor: fila.prodGondola },
    { label: "Operarios", valor: fila.prodOperarios },
    { label: "Otra producción", valor: fila.otraProduccion },
  ];

  const partidasCoste = [
    { label: "Mano de obra (30 €/h)", valor: fila.costeHoras },
    { label: "Gasoil", valor: fila.gastoGasoil },
    { label: "Gasoil B", valor: fila.gastoGasoilB },
    { label: "Otros gastos", valor: fila.otrosGastos },
  ];

  const urlPestana = `/viabilidad?seleccion=${encodeURIComponent(fila.codigo)}`;

  return (
    <div
      className={`bg-white border border-slate-200/80 ${
        esPantallaGrande
          ? "rounded-xl p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto"
          : "rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      } space-y-5 text-xs tabular-nums`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-indigo-700">
              {esPantallaGrande ? "Vista ampliada" : "Detalle de rentabilidad"}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-[11px] font-mono text-slate-500">
              {fila.codigo}
            </span>
          </div>
          <h2 className="text-base font-semibold text-slate-900 mt-1">
            {fila.titulo}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {fila.subtitulo} · {fila.numAlbaranes} partes · {fila.totalHoras}h ·{" "}
            {fila.litrosGasoil.toFixed(1)} L gasoil
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${estiloBadgeMargen(
              fila.margenRealPct
            )}`}
          >
            Margen: {formatearPorcentaje(fila.margenRealRatio)}
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${estiloBadgeMargen(
              fila.margenSimuladoPct
            )}`}
          >
            Simulado: {formatearPorcentaje(fila.margenSimuladoRatio)}
          </span>
          {!esPantallaGrande && onAbrirPantallaGrande && (
            <button
              type="button"
              onClick={onAbrirPantallaGrande}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-indigo-200/80 bg-indigo-50/60 hover:bg-indigo-100/70 text-indigo-800 text-[11px] font-normal cursor-pointer transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5 text-indigo-600" />
              Pantalla grande
            </button>
          )}
          <a
            href={urlPestana}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-normal transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
            Abrir en pestaña
          </a>
          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 rounded-md border border-slate-200/80 text-slate-400 hover:bg-slate-50 hover:text-slate-700 cursor-pointer transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-indigo-50/40 border border-indigo-200/60 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>{fila.diagnostico}</span>
        </div>
        {fila.facturacionObjetivo15 > 0 && (
          <button
            type="button"
            onClick={() =>
              onSimular(fila.id, Number(fila.facturacionObjetivo15.toFixed(2)))
            }
            className="px-3 py-1.5 rounded-md bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-medium cursor-pointer transition-colors"
          >
            Simular objetivo 15% ({formatearEuros(fila.facturacionObjetivo15)})
          </button>
        )}
      </div>

      <div className="border border-slate-200/80 rounded-lg p-4 space-y-2.5 bg-white">
        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-600">
          <span>
            Coste total:{" "}
            <strong className="font-medium text-sky-800">
              {formatearEuros(fila.costeTotal)}
            </strong>
          </span>
          <span>
            Facturación final:{" "}
            <strong className="font-medium text-slate-900">
              {formatearEuros(fila.facturacionTotalReal)}
            </strong>{" "}
            · Beneficio:{" "}
            <strong
              className={`font-medium ${
                fila.beneficio >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatearEuros(fila.beneficio)}
            </strong>
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-sky-100/80 overflow-hidden">
          <div
            className="h-full bg-sky-600 transition-all"
            style={{ width: `${pctCoste}%` }}
          />
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full transition-all ${
              fila.beneficio >= 0 ? "bg-emerald-600" : "bg-rose-600"
            }`}
            style={{ width: `${pctFact}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="border border-sky-200/60 bg-sky-50/20 rounded-lg p-4 space-y-2">
          <p className="text-[11px] font-medium text-sky-800 border-b border-sky-200/50 pb-2">
            Gastos y horas
          </p>
          <div className="flex items-center justify-between gap-2 py-0.5">
            <span className="text-slate-600">Horas totales</span>
            <span className="font-medium text-slate-900">{fila.totalHoras}h</span>
          </div>
          {partidasCoste.map((p) => (
            <div
              key={p.label}
              className="flex items-center justify-between gap-2 py-0.5"
            >
              <span className="text-slate-600">{p.label}</span>
              <span className="font-normal text-slate-800 whitespace-nowrap">
                {formatearEuros(p.valor)}
              </span>
            </div>
          ))}
          <div className="pt-2 border-t border-sky-200/50 flex items-center justify-between gap-2 font-medium text-slate-800">
            <span>Gasoil total</span>
            <span>{formatearEuros(fila.gastoGasoilTotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 font-semibold text-sky-900">
            <span>Coste total</span>
            <span>{formatearEuros(fila.costeTotal)}</span>
          </div>
        </div>

        <div className="border border-indigo-200/60 bg-indigo-50/20 rounded-lg p-4 space-y-1.5">
          <p className="text-[11px] font-medium text-indigo-800 border-b border-indigo-200/50 pb-2">
            Producción por equipo
          </p>
          {partidasProduccion.map((p) => (
            <div
              key={p.label}
              className="flex items-center justify-between gap-2 py-0.5"
            >
              <span className="text-slate-600">{p.label}</span>
              <span className="font-normal text-slate-800 whitespace-nowrap">
                {formatearEuros(p.valor)}
              </span>
            </div>
          ))}
          <div className="pt-2 border-t border-indigo-200/50 flex items-center justify-between gap-2 font-semibold text-indigo-950">
            <span>Producción total</span>
            <span>{formatearEuros(fila.produccionTotal)}</span>
          </div>
        </div>

        <div className="border border-emerald-200/60 bg-emerald-50/20 rounded-lg p-4 space-y-3">
          <p className="text-[11px] font-medium text-emerald-800 border-b border-emerald-200/50 pb-2">
            Facturación y simulación
          </p>
          {fila.facturacionFacturas > 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] bg-emerald-50 border border-emerald-200/80 rounded-md px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-emerald-800">
                <Receipt className="w-3.5 h-3.5" />
                Facturas vinculadas
              </span>
              <span className="font-semibold text-emerald-900 whitespace-nowrap">
                {formatearEuros(fila.facturacionFacturas)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Coste / ingreso por hora</span>
            <span className="font-normal text-slate-800 whitespace-nowrap">
              {formatearEuros(fila.costePorHora)} /{" "}
              {formatearEuros(fila.ingresoPorHora)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Beneficio real</span>
            <span
              className={`font-medium whitespace-nowrap ${
                fila.beneficio >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatearEuros(fila.beneficio)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">Beneficio simulado</span>
            <span
              className={`font-medium whitespace-nowrap ${
                fila.beneficioSimulado >= 0
                  ? "text-emerald-700"
                  : "text-rose-700"
              }`}
            >
              {formatearEuros(fila.beneficioSimulado)}
            </span>
          </div>
          <label className="block pt-2 border-t border-emerald-200/50 text-[11px] font-normal text-slate-600">
            Facturación simulada (€)
            <input
              type="number"
              step="0.01"
              value={fila.facturacionSimulada}
              onChange={(e) => onSimular(fila.id, parseFloat(e.target.value))}
              className="mt-1.5 w-full px-3 py-2 text-right text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export default function ViabilidadPage() {
  const [categoriaActiva, setCategoriaActiva] =
    useState<CategoriaRentabilidad>("OBRAS");
  const [datosPorCategoria, setDatosPorCategoria] = useState<
    Record<CategoriaRentabilidad, FilaViabilidad[]>
  >(() => ({
    OBRAS: [],
    CAMIONES: [],
    MAQUINAS: [],
    OPERARIOS: [],
  }));

  const [cargando, setCargando] = useState(true);
  const [avisoTabla, setAvisoTabla] = useState<string | null>(null);
  const [avisoAccion, setAvisoAccion] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [filtroMargen, setFiltroMargen] = useState<FiltroMargen>("TODOS");
  const [vista, setVista] = useState<"tabla" | "resumen">("resumen");
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [pantallaGrandeId, setPantallaGrandeId] = useState<string | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [fechaForm, setFechaForm] = useState("");
  const [codigoForm, setCodigoForm] = useState("");
  const [obraForm, setObraForm] = useState("");
  const [clienteForm, setClienteForm] = useState("");
  const [totalHorasForm, setTotalHorasForm] = useState("0");
  const [prodTrailersForm, setProdTrailersForm] = useState("0");
  const [prod3EjesForm, setProd3EjesForm] = useState("0");
  const [prodMixtaForm, setProdMixtaForm] = useState("0");
  const [prodBobcatForm, setProdBobcatForm] = useState("0");
  const [prodMultiliftForm, setProdMultiliftForm] = useState("0");
  const [prodMiniForm, setProdMiniForm] = useState("0");
  const [prodTakeuchiForm, setProdTakeuchiForm] = useState("0");
  const [prodGondolaForm, setProdGondolaForm] = useState("0");
  const [prodOperariosForm, setProdOperariosForm] = useState("0");
  const [costeHorasForm, setCosteHorasForm] = useState("0");
  const [gasoilForm, setGasoilForm] = useState("0");
  const [gasoilBForm, setGasoilBForm] = useState("0");
  const [otrosGastosForm, setOtrosGastosForm] = useState("0");
  const [otraProduccionForm, setOtraProduccionForm] = useState("0");
  const [facturacionForm, setFacturacionForm] = useState("0");
  const [simulacionForm, setSimulacionForm] = useState("0");

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    setFechaForm(`${yyyy}-${mm}-${dd}`);
    setFechaDesde(`${yyyy}-01-01`);
    setFechaHasta(`${yyyy}-12-31`);

    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const seleccionQuery = params?.get("seleccion")?.trim().toUpperCase() || null;

    let activo = true;

    async function cargarDatos() {
      if (!supabase) {
        setAvisoTabla("No hay conexión configurada con Supabase.");
        setCargando(false);
        return;
      }

      setCargando(true);
      setAvisoTabla(null);

      const [
        { data: vistaData, error: vistaError },
        { data: dbData, error: dbError },
        { data: facturasData },
      ] = await Promise.all([
        supabase.from("vista_viabilidad_informes").select("*"),
        supabase.from("viabilidad").select("*"),
        supabase.from("facturas").select("*"),
      ]);

      if (!activo) return;

      const gruposVista =
        !vistaError && Array.isArray(vistaData) && vistaData.length > 0
          ? construirCategoriasDesdeVista(vistaData as VistaViabilidadRow[])
          : {
              obras: [] as FilaViabilidad[],
              camiones: [] as FilaViabilidad[],
              maquinas: [] as FilaViabilidad[],
              operarios: [] as FilaViabilidad[],
            };

      const obrasDb =
        !dbError && Array.isArray(dbData) && dbData.length > 0
          ? (dbData as ViabilidadDbRaw[]).map(normalizarObraDb)
          : [];

      const todasObras = aplicarFacturasAObras(
        [...gruposVista.obras, ...obrasDb],
        Array.isArray(facturasData) ? (facturasData as FacturaRowRaw[]) : []
      );

      setDatosPorCategoria({
        OBRAS: todasObras,
        CAMIONES: gruposVista.camiones,
        MAQUINAS: gruposVista.maquinas,
        OPERARIOS: gruposVista.operarios,
      });

      if (seleccionQuery) {
        const encontrada =
          todasObras.find((f) => f.codigo.toUpperCase() === seleccionQuery) ||
          gruposVista.camiones.find(
            (f) => f.codigo.toUpperCase() === seleccionQuery
          ) ||
          gruposVista.maquinas.find(
            (f) => f.codigo.toUpperCase() === seleccionQuery
          ) ||
          gruposVista.operarios.find(
            (f) => f.codigo.toUpperCase() === seleccionQuery
          );
        if (encontrada) {
          setCategoriaActiva(encontrada.categoria);
          setSeleccionadaId(encontrada.id);
        }
      }

      if (vistaError || dbError) {
        const msgs = [
          vistaError ? `vista_viabilidad_informes: ${vistaError.message}` : null,
          dbError ? `viabilidad: ${dbError.message}` : null,
        ].filter(Boolean);
        setAvisoTabla(`Aviso al consultar Supabase (${msgs.join(" | ")}).`);
      }

      setCargando(false);
    }

    void cargarDatos();

    return () => {
      activo = false;
    };
  }, []);

  const filasActuales = datosPorCategoria[categoriaActiva] || [];

  const abrirNuevo = () => {
    setEditandoId(null);
    setCodigoForm(`OBR-${String(filasActuales.length + 1).padStart(2, "0")}`);
    setObraForm("");
    setClienteForm("");
    setTotalHorasForm("0");
    setProdTrailersForm("0");
    setProd3EjesForm("0");
    setProdMixtaForm("0");
    setProdBobcatForm("0");
    setProdMultiliftForm("0");
    setProdMiniForm("0");
    setProdTakeuchiForm("0");
    setProdGondolaForm("0");
    setProdOperariosForm("0");
    setCosteHorasForm("0");
    setGasoilForm("0");
    setGasoilBForm("0");
    setOtrosGastosForm("0");
    setOtraProduccionForm("0");
    setFacturacionForm("0");
    setSimulacionForm("0");
    setAvisoAccion(null);
    setModalAbierto(true);
  };

  const abrirEditar = (fila: FilaViabilidad) => {
    setEditandoId(fila.id);
    setFechaForm(fila.fecha || fechaDesde || "");
    setCodigoForm(fila.codigo);
    setObraForm(fila.titulo);
    setClienteForm(fila.subtitulo);
    setTotalHorasForm(String(fila.totalHoras));
    setProdTrailersForm(String(fila.prodTrailers));
    setProd3EjesForm(String(fila.prod3Ejes));
    setProdMixtaForm(String(fila.prodMixtaJcb));
    setProdBobcatForm(String(fila.prodBobcat));
    setProdMultiliftForm(String(fila.prodMultilift));
    setProdMiniForm(String(fila.prodMini));
    setProdTakeuchiForm(String(fila.prodTakeuchi));
    setProdGondolaForm(String(fila.prodGondola));
    setProdOperariosForm(String(fila.prodOperarios));
    setCosteHorasForm(String(fila.costeHoras));
    setGasoilForm(String(fila.gastoGasoil));
    setGasoilBForm(String(fila.gastoGasoilB));
    setOtrosGastosForm(String(fila.otrosGastos));
    setOtraProduccionForm(String(fila.otraProduccion));
    setFacturacionForm(String(fila.facturacionFinal));
    setSimulacionForm(String(fila.facturacionSimulada));
    setAvisoAccion(null);
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    if (guardando) return;
    setModalAbierto(false);
    setEditandoId(null);
  };

  const guardarRegistro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setAvisoAccion({
        tipo: "error",
        texto: "No hay conexión configurada con Supabase.",
      });
      return;
    }

    const codigoLimpio = codigoForm.trim() || `OBR-${filasActuales.length + 1}`;
    setGuardando(true);
    setAvisoAccion(null);

    const existente = editandoId
      ? filasActuales.find((item) => item.id === editandoId)
      : undefined;

    const nuevaFila: FilaViabilidad = {
      id: editandoId || `manual-${Date.now()}`,
      categoria: categoriaActiva,
      fecha: fechaForm || "",
      codigo: codigoLimpio,
      titulo: obraForm.trim() || codigoLimpio,
      subtitulo: clienteForm.trim() || "Sin cliente",
      numAlbaranes: existente?.numAlbaranes ?? 0,
      totalHoras: parsearNumero(totalHorasForm),
      litrosGasoil: existente?.litrosGasoil ?? 0,
      prodTrailers: parsearNumero(prodTrailersForm),
      prod3Ejes: parsearNumero(prod3EjesForm),
      prodMixtaJcb: parsearNumero(prodMixtaForm),
      prodBobcat: parsearNumero(prodBobcatForm),
      prodMultilift: parsearNumero(prodMultiliftForm),
      prodMini: parsearNumero(prodMiniForm),
      prodTakeuchi: parsearNumero(prodTakeuchiForm),
      prodGondola: parsearNumero(prodGondolaForm),
      prodOperarios: parsearNumero(prodOperariosForm),
      otraProduccion: parsearNumero(otraProduccionForm),
      costeHoras: parsearNumero(costeHorasForm),
      gastoGasoil: parsearNumero(gasoilForm),
      gastoGasoilB: parsearNumero(gasoilBForm),
      otrosGastos: parsearNumero(otrosGastosForm),
      facturacionFinal: parsearNumero(facturacionForm),
      facturacionFacturas: existente?.facturacionFacturas ?? 0,
      facturacionSimulada: parsearNumero(simulacionForm),
    };

    if (categoriaActiva === "OBRAS") {
      const payloadDb = {
        fecha: nuevaFila.fecha || null,
        cod_obra: nuevaFila.codigo,
        obra: nuevaFila.titulo,
        cliente: nuevaFila.subtitulo,
        total_horas: nuevaFila.totalHoras,
        prod_trailers: nuevaFila.prodTrailers,
        prod_3_ejes: nuevaFila.prod3Ejes,
        prod_mixta_jcb: nuevaFila.prodMixtaJcb,
        prod_bobcat: nuevaFila.prodBobcat,
        prod_multilift: nuevaFila.prodMultilift,
        prod_mini: nuevaFila.prodMini,
        prod_takeuchi: nuevaFila.prodTakeuchi,
        prod_gondola: nuevaFila.prodGondola,
        prod_operarios: nuevaFila.prodOperarios,
        otra_produccion: nuevaFila.otraProduccion,
        coste_horas: nuevaFila.costeHoras,
        gasto_gasoil: nuevaFila.gastoGasoil,
        gasto_gasoil_b: nuevaFila.gastoGasoilB,
        otros_gastos: nuevaFila.otrosGastos,
        facturacion_final: nuevaFila.facturacionFinal,
        facturacion_simulada: nuevaFila.facturacionSimulada,
      };

      const esIdSupabase =
        Boolean(editandoId) &&
        !editandoId!.startsWith("manual-") &&
        !editandoId!.startsWith("obras-");

      if (esIdSupabase && editandoId) {
        const { error } = await supabase
          .from("viabilidad")
          .update(payloadDb)
          .eq("id", editandoId);
        if (error) {
          setAvisoAccion({
            tipo: "error",
            texto: `Error al actualizar en Supabase: ${error.message}`,
          });
          setGuardando(false);
          return;
        }
        setDatosPorCategoria((prev) => ({
          ...prev,
          OBRAS: prev.OBRAS.map((item) =>
            item.id === editandoId ? nuevaFila : item
          ),
        }));
        setAvisoAccion({
          tipo: "exito",
          texto: `${nuevaFila.codigo} actualizado correctamente.`,
        });
        setGuardando(false);
        setModalAbierto(false);
        setEditandoId(null);
        return;
      }

      const { data, error } = await supabase
        .from("viabilidad")
        .insert(payloadDb)
        .select("*")
        .single();

      if (error || !data) {
        setAvisoAccion({
          tipo: "error",
          texto: `Error al guardar en Supabase: ${
            error?.message || "respuesta vacía"
          }`,
        });
        setGuardando(false);
        return;
      }

      const normalizada = normalizarObraDb(data as ViabilidadDbRaw, 0);
      setDatosPorCategoria((prev) => ({
        ...prev,
        OBRAS: [normalizada, ...prev.OBRAS],
      }));
      setAvisoAccion({
        tipo: "exito",
        texto: `${normalizada.codigo} guardado correctamente.`,
      });
      setGuardando(false);
      setModalAbierto(false);
      setEditandoId(null);
      return;
    }

    setGuardando(false);
    setModalAbierto(false);
    setEditandoId(null);
  };

  const eliminarRegistro = async (fila: FilaViabilidad) => {
    if (!supabase) return;
    if (!window.confirm(`¿Eliminar ${fila.titulo}?`)) return;
    setAvisoAccion(null);

    const esIdSupabase =
      categoriaActiva === "OBRAS" &&
      !fila.id.startsWith("manual-") &&
      !fila.id.startsWith("obras-");

    if (esIdSupabase) {
      const { error } = await supabase
        .from("viabilidad")
        .delete()
        .eq("id", fila.id);
      if (error) {
        setAvisoAccion({
          tipo: "error",
          texto: `No se pudo borrar en Supabase: ${error.message}`,
        });
        return;
      }
    }

    setDatosPorCategoria((prev) => ({
      ...prev,
      [categoriaActiva]: prev[categoriaActiva].filter(
        (item) => item.id !== fila.id
      ),
    }));
    if (seleccionadaId === fila.id) setSeleccionadaId(null);
    if (pantallaGrandeId === fila.id) setPantallaGrandeId(null);
    setAvisoAccion({
      tipo: "exito",
      texto: `${fila.titulo} eliminado correctamente.`,
    });
  };

  const actualizarSimulacion = (id: string, valor: number) => {
    const limpio = Number.isNaN(valor) ? 0 : valor;
    setDatosPorCategoria((prev) => ({
      ...prev,
      [categoriaActiva]: prev[categoriaActiva].map((f) =>
        f.id === id ? { ...f, facturacionSimulada: limpio } : f
      ),
    }));
  };

  const filasCalculadas = useMemo<FilaCalculada[]>(() => {
    const texto = busqueda.trim().toLowerCase();

    return filasActuales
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
          f.prodOperarios +
          f.otraProduccion;
        const gastoGasoilTotal = f.gastoGasoil + f.gastoGasoilB;
        const costeTotal = f.costeHoras + gastoGasoilTotal + f.otrosGastos;
        const facturacionTotalReal = f.facturacionFinal;
        const beneficio = facturacionTotalReal - costeTotal;
        const beneficioSimulado = f.facturacionSimulada - costeTotal;
        const margenRealRatio =
          facturacionTotalReal !== 0 ? beneficio / facturacionTotalReal : 0;
        const margenSimuladoRatio =
          f.facturacionSimulada !== 0
            ? beneficioSimulado / f.facturacionSimulada
            : 0;
        const costePorHora = f.totalHoras > 0 ? costeTotal / f.totalHoras : 0;
        const ingresoPorHora =
          f.totalHoras > 0 ? facturacionTotalReal / f.totalHoras : 0;
        const facturacionObjetivo15 = costeTotal > 0 ? costeTotal / 0.85 : 0;

        let diagnostico = "Margen equilibrado (0%–15%).";
        if (costeTotal === 0 && facturacionTotalReal === 0) {
          diagnostico = "Sin costes ni facturación registrados en el periodo.";
        } else if (facturacionTotalReal === 0 && costeTotal > 0) {
          diagnostico = `Hay ${formatearEuros(
            costeTotal
          )} de coste sin facturación vinculada aún.`;
        } else if (beneficio < 0) {
          diagnostico = `En pérdida (${formatearEuros(
            beneficio
          )}). Para un 15% de margen se necesitan ${formatearEuros(
            facturacionObjetivo15
          )}.`;
        } else if (margenRealRatio * 100 >= 15) {
          diagnostico = "Rentabilidad sólida (margen igual o superior al 15%).";
        }

        return {
          ...f,
          facturacionTotalReal,
          produccionTotal,
          gastoGasoilTotal,
          costeTotal,
          beneficio,
          beneficioSimulado,
          margenRealRatio,
          margenRealPct: margenRealRatio * 100,
          margenSimuladoRatio,
          margenSimuladoPct: margenSimuladoRatio * 100,
          costePorHora,
          ingresoPorHora,
          facturacionObjetivo15,
          diagnostico,
        };
      })
      .filter((f) => {
        if (fechaDesde && f.fecha && f.fecha < fechaDesde) return false;
        if (fechaHasta && f.fecha && f.fecha > fechaHasta) return false;

        if (filtroMargen === "RENTABLES" && f.margenRealPct < 15) return false;
        if (
          filtroMargen === "AJUSTADOS" &&
          (f.margenRealPct < 0 || f.margenRealPct >= 15)
        ) {
          return false;
        }
        if (filtroMargen === "PERDIDA" && f.margenRealPct >= 0) return false;

        if (!texto) return true;

        return (
          f.codigo.toLowerCase().includes(texto) ||
          f.titulo.toLowerCase().includes(texto) ||
          f.subtitulo.toLowerCase().includes(texto)
        );
      });
  }, [filasActuales, busqueda, fechaDesde, fechaHasta, filtroMargen]);

  const resumen = useMemo(() => {
    const albaranes = filasCalculadas.reduce(
      (acc, f) => acc + f.numAlbaranes,
      0
    );
    const horas = filasCalculadas.reduce((acc, f) => acc + f.totalHoras, 0);
    const litrosGasoil = filasCalculadas.reduce(
      (acc, f) => acc + f.litrosGasoil,
      0
    );
    const produccion = filasCalculadas.reduce(
      (acc, f) => acc + f.produccionTotal,
      0
    );
    const coste = filasCalculadas.reduce((acc, f) => acc + f.costeTotal, 0);
    const facturacion = filasCalculadas.reduce(
      (acc, f) => acc + f.facturacionTotalReal,
      0
    );
    const beneficio = filasCalculadas.reduce((acc, f) => acc + f.beneficio, 0);
    const margenRatio = facturacion !== 0 ? beneficio / facturacion : 0;

    return {
      albaranes,
      horas,
      litrosGasoil,
      produccion,
      coste,
      facturacion,
      beneficio,
      margenRatio,
    };
  }, [filasCalculadas]);

  const filaSeleccionada = useMemo(
    () => filasCalculadas.find((f) => f.id === seleccionadaId) || null,
    [filasCalculadas, seleccionadaId]
  );

  const filaPantallaGrande = useMemo(
    () => filasCalculadas.find((f) => f.id === pantallaGrandeId) || null,
    [filasCalculadas, pantallaGrandeId]
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setFechaDesde("");
    setFechaHasta("");
    setFiltroMargen("TODOS");
  };

  const pestanas: {
    id: CategoriaRentabilidad;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "OBRAS", label: "Obras", icon: Building2 },
    { id: "CAMIONES", label: "Camiones", icon: Truck },
    { id: "MAQUINAS", label: "Máquinas", icon: Wrench },
    { id: "OPERARIOS", label: "Operarios", icon: Users },
  ];

  const columnasTabla = [
    { key: "codigo", label: "Código", align: "left" as const },
    { key: "nombre", label: "Nombre", align: "left" as const },
    { key: "cliente", label: "Cliente", align: "left" as const },
    { key: "horas", label: "Horas", align: "right" as const },
    { key: "trailers", label: "Tráilers", align: "right" as const },
    { key: "ejes3", label: "3 Ejes", align: "right" as const },
    { key: "mixta", label: "Mixta/JCB", align: "right" as const },
    { key: "bobcat", label: "Bobcat", align: "right" as const },
    { key: "multilift", label: "Multilift", align: "right" as const },
    { key: "mini", label: "Mini", align: "right" as const },
    { key: "takeuchi", label: "Takeuchi", align: "right" as const },
    { key: "gondola", label: "Góndola", align: "right" as const },
    { key: "operarios", label: "Operarios", align: "right" as const },
    { key: "prodTotal", label: "Prod. total", align: "right" as const },
    { key: "costeHoras", label: "Coste horas", align: "right" as const },
    { key: "gasoil", label: "Gasoil", align: "right" as const },
    { key: "gasoilB", label: "Gasoil B", align: "right" as const },
    { key: "otrosGastos", label: "Otros gastos", align: "right" as const },
    { key: "costeTotal", label: "Coste total", align: "right" as const },
    { key: "factFinal", label: "Fact. final", align: "right" as const },
    { key: "beneficio", label: "Beneficio", align: "right" as const },
    { key: "margen", label: "Margen", align: "right" as const },
  ];

  return (
    <ModuloShell
      titulo="Viabilidad y rentabilidad"
      descripcion="Control financiero por obras, camiones, máquinas y operarios: horas imputadas, costes operativos, producción y facturación."
      soloOperarioPermitido={false}
    >
      <div
        className={`${inter.className} space-y-5 tabular-nums bg-slate-50/70 -m-2 sm:-m-4 p-2 sm:p-4 rounded-xl`}
      >
        <div className="border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-6">
            {pestanas.map((p) => {
              const Icono = p.icon;
              const activa = categoriaActiva === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setCategoriaActiva(p.id);
                    setSeleccionadaId(null);
                    setPantallaGrandeId(null);
                  }}
                  className={`inline-flex items-center gap-2 pb-3 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                    activa
                      ? "border-indigo-700 text-indigo-700"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icono className="w-3.5 h-3.5" />
                  {p.label}
                  <span
                    className={`text-[11px] font-normal px-1.5 py-0.5 rounded ${
                      activa
                        ? "bg-indigo-50/90 text-indigo-700"
                        : "bg-slate-100/90 text-slate-500"
                    }`}
                  >
                    {(datosPorCategoria[p.id] || []).length}
                  </span>
                </button>
              );
            })}
          </div>

          {categoriaActiva === "OBRAS" && (
            <button
              type="button"
              onClick={abrirNuevo}
              className="mb-2 inline-flex items-center gap-1.5 bg-indigo-700 hover:bg-indigo-800 text-white px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva obra
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-indigo-200/60 rounded-lg p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-normal text-indigo-700">
              Horas imputadas
            </p>
            <p className="text-xl font-semibold text-slate-900 mt-1.5">
              {resumen.horas}h
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {resumen.albaranes} partes registrados
            </p>
          </div>

          <div className="bg-white border border-sky-200/70 rounded-lg p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-normal text-sky-700">
              Coste total
            </p>
            <p className="text-xl font-semibold text-sky-800 mt-1.5">
              {formatearEuros(resumen.coste)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {resumen.litrosGasoil.toFixed(1)} L gasoil
            </p>
          </div>

          <div className="bg-white border border-emerald-200/70 rounded-lg p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-normal text-emerald-700">
              Beneficio neto
            </p>
            <p
              className={`text-xl font-semibold mt-1.5 ${
                resumen.beneficio >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatearEuros(resumen.beneficio)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Facturación: {formatearEuros(resumen.facturacion)}
            </p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-lg p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-[11px] font-normal text-slate-500">
              Margen medio
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium ${estiloBadgeMargen(
                  resumen.margenRatio * 100
                )}`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                {formatearPorcentaje(resumen.margenRatio)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-lg p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-slate-500">
              Mostrando{" "}
              <span className="font-medium text-slate-800">
                {filasCalculadas.length}
              </span>{" "}
              registros
            </div>

            <div className="inline-flex rounded-md border border-slate-200/80 bg-slate-50/70 p-0.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setVista("resumen")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-normal transition-colors cursor-pointer ${
                  vista === "resumen"
                    ? "bg-white text-indigo-800 border border-indigo-200/70 shadow-[0_1px_1px_rgba(15,23,42,0.04)]"
                    : "text-slate-500 hover:text-slate-800 border border-transparent"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Tarjetas
              </button>
              <button
                type="button"
                onClick={() => setVista("tabla")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-normal transition-colors cursor-pointer ${
                  vista === "tabla"
                    ? "bg-white text-indigo-800 border border-indigo-200/70 shadow-[0_1px_1px_rgba(15,23,42,0.04)]"
                    : "text-slate-500 hover:text-slate-800 border border-transparent"
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                Tabla completa
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="text-[11px] font-normal text-slate-500">
              Desde
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="mt-1 w-full text-xs px-3 py-2 rounded-md bg-white border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
              />
            </label>

            <label className="text-[11px] font-normal text-slate-500">
              Hasta
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="mt-1 w-full text-xs px-3 py-2 rounded-md bg-white border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
              />
            </label>

            <div className="sm:col-span-2 relative flex flex-col justify-end">
              <Search className="w-3.5 h-3.5 text-slate-400 left-3 bottom-2.5 absolute" />
              <input
                type="text"
                placeholder="Buscar por código, obra, matrícula o cliente..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 rounded-md bg-white border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["TODOS", "Todos"],
                  ["RENTABLES", "Margen ≥ 15%"],
                  ["AJUSTADOS", "Margen 0–15%"],
                  ["PERDIDA", "En pérdida (< 0%)"],
                ] as const
              ).map(([clave, etiqueta]) => (
                <button
                  key={clave}
                  type="button"
                  onClick={() => setFiltroMargen(clave)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-normal border transition-colors cursor-pointer ${
                    filtroMargen === clave
                      ? "bg-indigo-50/90 border-indigo-200 text-indigo-800 font-medium"
                      : "bg-white border-slate-200/80 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {etiqueta}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={limpiarFiltros}
              className="text-[11px] font-normal text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {avisoTabla && (
          <div className="bg-amber-50/80 border border-amber-200/80 text-amber-900 rounded-lg px-4 py-3 text-xs">
            {avisoTabla}
          </div>
        )}

        {avisoAccion && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-lg text-xs border ${
              avisoAccion.tipo === "exito"
                ? "bg-emerald-50/80 text-emerald-800 border-emerald-200/80"
                : "bg-rose-50/80 text-rose-800 border-rose-200/80"
            }`}
          >
            {avisoAccion.tipo === "exito" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{avisoAccion.texto}</span>
          </div>
        )}

        {filaSeleccionada && !filaPantallaGrande && (
          <EsquemaRentabilidad
            fila={filaSeleccionada}
            onSimular={actualizarSimulacion}
            onCerrar={() => setSeleccionadaId(null)}
            onAbrirPantallaGrande={() =>
              setPantallaGrandeId(filaSeleccionada.id)
            }
          />
        )}

        {cargando ? (
          <div className="bg-white border border-slate-200/80 rounded-lg p-12 text-center text-xs text-slate-500">
            Cargando datos desde Supabase...
          </div>
        ) : filasCalculadas.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-lg p-12 text-center space-y-1">
            <p className="text-sm font-medium text-slate-800">
              No hay registros en esta vista
            </p>
            <p className="text-xs text-slate-500">
              Ajusta el rango de fechas o limpia los filtros de búsqueda.
            </p>
          </div>
        ) : vista === "resumen" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 tabular-nums">
            {filasCalculadas.map((f) => {
              const activa = seleccionadaId === f.id;
              return (
                <div
                  key={f.id}
                  onClick={() => setSeleccionadaId(activa ? null : f.id)}
                  className={`bg-white border rounded-lg p-4 transition-colors cursor-pointer flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                    activa
                      ? "border-indigo-500/80 ring-1 ring-indigo-500/15"
                      : "border-slate-200/80 hover:border-slate-300"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-slate-400">
                          {f.codigo}
                        </p>
                        <p className="text-sm font-medium text-slate-900">
                          {f.titulo}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {f.subtitulo} · {f.totalHoras}h ({f.numAlbaranes}{" "}
                          partes)
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${estiloBadgeMargen(
                          f.margenRealPct
                        )}`}
                      >
                        {formatearPorcentaje(f.margenRealRatio)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                      <div>
                        <span className="text-[11px] text-sky-700/80 block">
                          Coste total
                        </span>
                        <span className="font-medium text-sky-800">
                          {formatearEuros(f.costeTotal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">
                          Facturación final
                        </span>
                        <span className="font-medium text-slate-800">
                          {formatearEuros(f.facturacionTotalReal)}
                        </span>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">
                          Beneficio neto
                        </span>
                        <span
                          className={`font-medium ${
                            f.beneficio >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {formatearEuros(f.beneficio)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPantallaGrandeId(f.id)}
                        className="text-[11px] font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
                      >
                        Pantalla grande
                      </button>
                      <a
                        href={`/viabilidad?seleccion=${encodeURIComponent(
                          f.codigo
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-normal text-slate-500 hover:text-slate-800"
                      >
                        Nueva pestaña
                      </a>
                    </div>

                    {categoriaActiva === "OBRAS" && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEditar(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-200/80 bg-sky-50/50 hover:bg-sky-100/60 text-sky-800 text-[11px] font-normal cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarRegistro(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200/80 bg-rose-50/50 hover:bg-rose-100/60 text-rose-700 text-[11px] font-normal cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Borrar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200/80 text-slate-500 text-[11px] font-normal tracking-[0.02em] whitespace-nowrap">
                    {columnasTabla.map((col) => (
                      <th
                        key={col.key}
                        className={`py-2.5 px-3 font-normal ${
                          col.align === "right" ? "text-right" : "text-left"
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-normal">
                  {filasCalculadas.map((f) => (
                    <tr
                      key={f.id}
                      onClick={() =>
                        setSeleccionadaId(seleccionadaId === f.id ? null : f.id)
                      }
                      className={`hover:bg-slate-50/80 whitespace-nowrap cursor-pointer ${
                        seleccionadaId === f.id ? "bg-indigo-50/30" : ""
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                        {f.codigo}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{f.titulo}</td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {f.subtitulo}
                      </td>
                      <td className="py-2.5 px-3 text-right">{f.totalHoras}</td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodTrailers)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prod3Ejes)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodMixtaJcb)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodBobcat)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodMultilift)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodMini)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodTakeuchi)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodGondola)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.prodOperarios)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-indigo-900">
                        {formatearEuros(f.produccionTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.costeHoras)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.gastoGasoil)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.gastoGasoilB)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatearEuros(f.otrosGastos)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-sky-800">
                        {formatearEuros(f.costeTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-800">
                        {formatearEuros(f.facturacionTotalReal)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-medium ${
                          f.beneficio >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {formatearEuros(f.beneficio)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${estiloBadgeMargen(
                            f.margenRealPct
                          )}`}
                        >
                          {formatearPorcentaje(f.margenRealRatio)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {filaPantallaGrande && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setPantallaGrandeId(null)}
        >
          <div
            className="w-full max-w-6xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <EsquemaRentabilidad
              fila={filaPantallaGrande}
              onSimular={actualizarSimulacion}
              onCerrar={() => setPantallaGrandeId(null)}
              esPantallaGrande={true}
            />
          </div>
        </div>
      )}

      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200/90 rounded-xl w-full max-w-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80">
              <h3 className="text-sm font-semibold text-slate-900">
                {editandoId ? "Editar obra" : "Nueva obra"}
              </h3>
              <button
                type="button"
                onClick={cerrarModal}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={guardarRegistro}
              className="p-6 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-normal text-slate-600 mb-1">
                    Código
                  </label>
                  <input
                    type="text"
                    required
                    value={codigoForm}
                    onChange={(e) => setCodigoForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block font-normal text-slate-600 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={fechaForm}
                    onChange={(e) => setFechaForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block font-normal text-slate-600 mb-1">
                    Total horas
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={totalHorasForm}
                    onChange={(e) => setTotalHorasForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-normal text-slate-600 mb-1">
                    Obra
                  </label>
                  <input
                    type="text"
                    value={obraForm}
                    onChange={(e) => setObraForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block font-normal text-slate-600 mb-1">
                    Cliente
                  </label>
                  <input
                    type="text"
                    value={clienteForm}
                    onChange={(e) => setClienteForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
              </div>

              <p className="text-[11px] font-medium text-indigo-700 pt-2 border-t border-slate-100">
                Producción por equipo
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  ["Tráilers", prodTrailersForm, setProdTrailersForm],
                  ["3 Ejes", prod3EjesForm, setProd3EjesForm],
                  ["Mixta / JCB", prodMixtaForm, setProdMixtaForm],
                  ["Bobcat", prodBobcatForm, setProdBobcatForm],
                  ["Multilift", prodMultiliftForm, setProdMultiliftForm],
                  ["Mini", prodMiniForm, setProdMiniForm],
                  ["Takeuchi", prodTakeuchiForm, setProdTakeuchiForm],
                  ["Góndola", prodGondolaForm, setProdGondolaForm],
                  ["Operarios", prodOperariosForm, setProdOperariosForm],
                ].map(([label, val, setter]) => (
                  <div key={String(label)}>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {label as string} (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={val as string}
                      onChange={(e) =>
                        (setter as React.Dispatch<React.SetStateAction<string>>)(
                          e.target.value
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                    />
                  </div>
                ))}
              </div>

              <p className="text-[11px] font-medium text-sky-700 pt-2 border-t border-slate-100">
                Costes y facturación
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Coste horas (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={costeHorasForm}
                    onChange={(e) => setCosteHorasForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Gasoil (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={gasoilForm}
                    onChange={(e) => setGasoilForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Gasoil B (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={gasoilBForm}
                    onChange={(e) => setGasoilBForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Otros gastos (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={otrosGastosForm}
                    onChange={(e) => setOtrosGastosForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Otra producción (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={otraProduccionForm}
                    onChange={(e) => setOtraProduccionForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Facturación final (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={facturacionForm}
                    onChange={(e) => setFacturacionForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Facturación simulada (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={simulacionForm}
                    onChange={(e) => setSimulacionForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="px-4 py-2 rounded-md bg-white border border-slate-200 text-slate-700 font-normal hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2 rounded-md bg-indigo-700 hover:bg-indigo-800 text-white font-medium cursor-pointer disabled:opacity-60"
                >
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModuloShell>
  );
}