"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Euro,
  Plus,
  Search,
  Calendar,
  Tag,
  BellRing,
  FileUp,
  FileCheck2,
  Share2,
  Download,
  CheckCircle2,
  RefreshCw,
  Copy,
  Eye,
  ScanText,
  Sparkles,
  X,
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

export type EstadoGasto = "PENDIENTE" | "PARCIAL" | "PAGADA" | "APLAZADA";

type FiltroRapido =
  | "TODOS"
  | "PENDIENTES"
  | "PARCIALES"
  | "AVISOS"
  | "SIN_ESCANEO"
  | "PAGADAS";

export interface Gasto {
  id: string;
  concepto?: string | null;
  descripcion?: string | null;
  categoria?: string | null;
  importe?: number | string | null;
  total?: number | string | null;
  importe_pagado?: number | string | null;
  fecha?: string | null;
  fecha_vencimiento?: string | null;
  tercero?: string | null;
  nif_cif?: string | null;
  num_factura?: string | null;
  cod_obra?: string | null;
  iva_pct?: number | null;
  estado?: string | null;
  escaneada_nombre?: string | null;
  escaneada_url?: string | null;
  notas?: string | null;
  created_at?: string | null;
}

interface DatosExtraidosFactura {
  tercero?: string;
  nifCif?: string;
  numFactura?: string;
  concepto?: string;
  categoria?: string;
  fecha?: string;
  baseImponible?: number;
  ivaPct?: number;
  total?: number;
}

const INPUT_PILL =
  "w-full text-xs px-3.5 py-2.5 rounded-full bg-slate-50 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-600 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05),0_10px_20px_-10px_rgba(79,70,229,0.20)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all";

export const STORAGE_EXTRAS_KEY = "erp_gastos_extras_v1";
export const STORAGE_CONTROL_FINANCIERO_KEY = "erp_control_financiero_v1";
const STORAGE_SALDO_BANCO_KEY = "erp_saldo_banco_actual_v1";

function estiloCategoriaGasto(categoria: string | null | undefined) {
  const texto = (categoria || "").toLowerCase();
  if (
    texto.includes("mantenimiento") ||
    texto.includes("taller") ||
    texto.includes("reparación") ||
    texto.includes("reparacion")
  ) {
    return "bg-indigo-100 text-indigo-800";
  }
  if (
    texto.includes("neumático") ||
    texto.includes("neumatico") ||
    texto.includes("recambio") ||
    texto.includes("pieza")
  ) {
    return "bg-sky-100 text-sky-800";
  }
  if (texto.includes("gasoil") || texto.includes("combustible")) {
    return "bg-emerald-100 text-emerald-800";
  }
  return "bg-amber-100 text-amber-900";
}

function parsearNumero(valor: number | string | null | undefined): number {
  if (valor === null || valor === undefined || valor === "") return 0;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const limpio = String(valor)
    .replace(/€/g, "")
    .replace(/\s+/g, "")
    .replace(",", ".");
  const num = Number(limpio);
  return Number.isFinite(num) ? num : 0;
}

function parsearImporteEuropeo(raw: string): number | null {
  const limpio = raw
    .replace(/€/g, "")
    .replace(/\s+/g, "")
    .replace(/\.(?=\d{3}(?:[.,]|$))/g, "")
    .replace(",", ".");
  const num = Number(limpio);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function normalizarFechaISO(raw: string): string | null {
  const matchSlash = raw.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (matchSlash) {
    const dd = matchSlash[1].padStart(2, "0");
    const mm = matchSlash[2].padStart(2, "0");
    let yyyy = matchSlash[3];
    if (yyyy.length === 2) yyyy = `20${yyyy}`;
    return `${yyyy}-${mm}-${dd}`;
  }
  const matchIso = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (matchIso) return `${matchIso[1]}-${matchIso[2]}-${matchIso[3]}`;
  return null;
}

function extraerDatosDeTextoFactura(
  textoCrudo: string,
  nombreArchivo: string
): DatosExtraidosFactura {
  const lineas = textoCrudo
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const textoUnido = lineas.join(" | ");

  const nifMatch = textoUnido.match(
    /\b([ABCDEFGHJKLMNPQRSUVW]\d{7}[0-9A-J]|\d{8}[A-Z])\b/i
  );
  const nifCif = nifMatch ? nifMatch[1].toUpperCase() : undefined;

  const numFactMatch = textoUnido.match(
    /(?:n[º°o.\s]*\s*factura|factura\s*(?:n[º°o.]|#)?|ref\.?\s*factura)\s*[:#-]?\s*([A-Z0-9/_-]{3,20})/i
  );
  const numFactura = numFactMatch ? numFactMatch[1].trim() : undefined;

  const fechaMatch = textoUnido.match(
    /(?:fecha(?:\s+emisi[oó]n)?\s*[:\s-]*)?(\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b)/i
  );
  const fecha = fechaMatch
    ? normalizarFechaISO(fechaMatch[1]) || undefined
    : undefined;

  const baseMatch = textoUnido.match(
    /(?:base\s*imponible|subtotal|base)\s*[:\s-]*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,4})|\d+(?:[.,]\d{1,4})?)\s*€?/i
  );
  const baseImponible = baseMatch
    ? parsearImporteEuropeo(baseMatch[1]) || undefined
    : undefined;

  const ivaMatch = textoUnido.match(
    /(?:iva|impuestos)\s*(?:\(\s*)?(\d{1,2}(?:[.,]\d{1,2})?)\s*%/i
  );
  const ivaPct = ivaMatch
    ? Number(ivaMatch[1].replace(",", "."))
    : undefined;

  const totalMatch = textoUnido.match(
    /(?:total\s*(?:factura|a\s*pagar|eur|€)?|importe\s*total)\s*[:\s-]*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,4})|\d+(?:[.,]\d{1,4})?)\s*€?/i
  );
  let total = totalMatch
    ? parsearImporteEuropeo(totalMatch[1]) || undefined
    : undefined;

  if (!total) {
    const importesEncontrados = Array.from(
      textoUnido.matchAll(/(\d{1,3}(?:[.\s]\d{3})*,\d{2})\s*€?/g)
    )
      .map((m) => parsearImporteEuropeo(m[1]))
      .filter((n): n is number => n !== null);
    if (importesEncontrados.length > 0) {
      total = Math.max(...importesEncontrados);
    }
  }

  let baseFinal = baseImponible;
  if (!baseFinal && total && ivaPct && ivaPct > 0) {
    baseFinal = Number((total / (1 + ivaPct / 100)).toFixed(2));
  }

  const proveedorLinea = lineas.find(
    (l) =>
      /(s\.?l\.?|s\.?a\.?|sl|sa|oil|energia|energía|taller|repuestos|construcciones|excavaciones)/i.test(
        l
      ) && l.length <= 60
  );

  const esGasoil = /gasoil|gas[oó]leo|combustible|carburante|diesel/i.test(
    `${textoUnido} ${nombreArchivo}`
  );

  const baseNombre = nombreArchivo
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ");
  const concepto = numFactura
    ? `Factura ${numFactura}${esGasoil ? " · Gasoil" : ""}`
    : baseNombre || "Factura escaneada";

  return {
    tercero: proveedorLinea,
    nifCif,
    numFactura,
    concepto,
    categoria: esGasoil ? "Gasoil / Combustible" : undefined,
    fecha,
    baseImponible: baseFinal,
    ivaPct,
    total,
  };
}

async function leerArchivoConOCR(file: File): Promise<DatosExtraidosFactura> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/ocr-factura", {
      method: "POST",
      body: formData,
    });
    if (res.ok) {
      const json = (await res.json()) as DatosExtraidosFactura;
      if (json && Object.keys(json).length > 0) {
        return json;
      }
    }
  } catch {
    // Continúa con extracción local
  }

  if (file.type === "application/pdf" || file.type.startsWith("text/")) {
    const rawText = await file.text();
    const legible = rawText.replace(/[^\x20-\x7EÁÉÍÓÚÜÑáéíóúüñ€.,:/-]/g, " ");
    const parsed = extraerDatosDeTextoFactura(legible, file.name);
    if (parsed.total || parsed.baseImponible || parsed.numFactura) {
      return parsed;
    }
  }

  if (file.type.startsWith("image/")) {
    const w = window as unknown as {
      Tesseract?: {
        recognize: (
          img: File,
          lang?: string
        ) => Promise<{ data?: { text?: string } }>;
      };
    };
    if (w.Tesseract?.recognize) {
      const out = await w.Tesseract.recognize(file, "spa");
      if (out?.data?.text) {
        return extraerDatosDeTextoFactura(out.data.text, file.name);
      }
    }
  }

  const fechaEnNombre = file.name.match(/(\d{4})(\d{2})(\d{2})/);
  const fechaNombre = fechaEnNombre
    ? `${fechaEnNombre[1]}-${fechaEnNombre[2]}-${fechaEnNombre[3]}`
    : undefined;
  const refEnNombre = file.name.match(/([A-Z]{1,4}[_-]?\d{4,10})/i);

  return {
    numFactura: refEnNombre ? refEnNombre[1] : undefined,
    fecha: fechaNombre,
    concepto: refEnNombre
      ? `Factura ${refEnNombre[1]}`
      : file.name.replace(/\.[^.]+$/, ""),
  };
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

function formatearFechaCorta(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearImporteGasto(
  valor: number | string | null | undefined
): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const num = parsearNumero(valor);
  if (num !== 0 || String(valor).trim() === "0") {
    return `-${Math.abs(num).toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} €`;
  }
  const limpio = String(valor).trim().replace(/^-\s*/, "");
  return limpio.includes("€") ? `-${limpio}` : `-${limpio}`;
}

function formatearMonedaPositiva(valor: number): string {
  return `${Number(valor || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function diasHastaVencimiento(
  fechaVenc: string | null | undefined
): number | null {
  if (!fechaVenc) return null;
  const str = String(fechaVenc).slice(0, 10);
  const target = new Date(`${str}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round(
    (target.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function normalizarEstado(gasto: Gasto): EstadoGasto {
  const rawEst = (gasto.estado || "").trim().toUpperCase();
  if (rawEst === "PAGADA" || rawEst === "PAGADO") return "PAGADA";
  if (rawEst === "PARCIAL") return "PARCIAL";
  if (rawEst === "APLAZADA" || rawEst === "APLAZADO") return "APLAZADA";
  return "PENDIENTE";
}

function importePendienteItem(gasto: Gasto): number {
  const total = Math.abs(parsearNumero(gasto.importe ?? gasto.total));
  const est = normalizarEstado(gasto);
  if (est === "PAGADA") return 0;
  if (est === "PARCIAL") {
    const pagado = Math.max(0, parsearNumero(gasto.importe_pagado));
    return Math.max(0, Number((total - pagado).toFixed(2)));
  }
  return total;
}

function archivoADataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

function FilaGastoFlotante({
  gasto,
  idx,
  seleccionado,
  onToggleSeleccion,
  onCambiarEstado,
  onVerEscaneo,
}: {
  gasto: Gasto;
  idx: number;
  seleccionado: boolean;
  onToggleSeleccion: (id: string) => void;
  onCambiarEstado: (gasto: Gasto, nuevoEstado: EstadoGasto) => void;
  onVerEscaneo: (gasto: Gasto) => void;
}) {
  const [flotando, setFlotando] = useState(false);

  const conceptoTexto =
    gasto.concepto || gasto.descripcion || `Gasto #${gasto.id}`;
  const importeTexto = formatearImporteGasto(gasto.importe ?? gasto.total);
  const fechaTexto = formatearFechaGasto(gasto);
  const est = normalizarEstado(gasto);
  const dias = diasHastaVencimiento(gasto.fecha_vencimiento);
  const pendiente = importePendienteItem(gasto);

  const gradientes = [
    "from-indigo-50/75 via-white to-white",
    "from-sky-50/75 via-white to-white",
    "from-emerald-50/75 via-white to-white",
  ];
  const gradienteFila =
    est === "APLAZADA"
      ? "from-amber-50/90 via-white to-white"
      : gradientes[idx % gradientes.length];

  const badgeEstado =
    est === "PAGADA"
      ? "bg-emerald-100 text-emerald-800"
      : est === "PARCIAL"
      ? "bg-sky-100 text-sky-800"
      : "bg-amber-100 text-amber-900";

  return (
    <tr
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: flotando
          ? "0 26px 48px -12px rgba(79, 70, 229, 0.28), 0 12px 24px -6px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1)"
          : "0 16px 34px -12px rgba(15, 23, 42, 0.09), 0 6px 14px -6px rgba(79, 70, 229, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)",
      }}
      className={`bg-gradient-to-r ${gradienteFila} transition-all duration-200 ${
        flotando ? "-translate-y-0.5 scale-[1.003]" : "translate-y-0 scale-100"
      }`}
    >
      <td className="py-3.5 pl-4 pr-2 rounded-l-full whitespace-nowrap">
        <input
          type="checkbox"
          checked={seleccionado}
          onChange={() => onToggleSeleccion(gasto.id)}
          aria-label={`Seleccionar ${conceptoTexto}`}
          className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
        />
      </td>

      <td className="py-3.5 px-3">
        <p className="font-medium text-slate-800 text-xs">{conceptoTexto}</p>
        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
          {gasto.categoria && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium ${estiloCategoriaGasto(
                gasto.categoria
              )}`}
            >
              <Tag className="w-3 h-3" />
              {gasto.categoria}
            </span>
          )}
          {gasto.num_factura && (
            <span className="text-slate-600">Fact: {gasto.num_factura}</span>
          )}
          {gasto.tercero && (
            <span className="text-slate-600">
              {gasto.tercero}
              {gasto.nif_cif ? ` (${gasto.nif_cif})` : ""}
            </span>
          )}
          {gasto.cod_obra && (
            <span className="text-slate-600">Obra: {gasto.cod_obra}</span>
          )}
          {fechaTexto && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Calendar className="w-3 h-3 text-indigo-500" />
              {fechaTexto}
            </span>
          )}
        </div>
      </td>

      <td className="py-3.5 px-3 whitespace-nowrap text-[11px]">
        {gasto.fecha_vencimiento ? (
          <div>
            <span className="text-slate-700">
              {formatearFechaCorta(gasto.fecha_vencimiento)}
            </span>
            {est !== "PAGADA" && dias !== null && (
              <div
                className={`text-[10px] ${
                  dias < 0
                    ? "text-rose-700 font-medium"
                    : dias <= 7
                    ? "text-amber-800 font-medium"
                    : "text-slate-600"
                }`}
              >
                {dias < 0
                  ? `Vencido (${Math.abs(dias)}d)`
                  : dias === 0
                  ? "Vence hoy"
                  : `En ${dias}d`}
              </div>
            )}
          </div>
        ) : (
          <span className="text-slate-600">—</span>
        )}
      </td>

      <td className="py-3.5 px-3 whitespace-nowrap">
        {gasto.escaneada_url || gasto.escaneada_nombre ? (
          <button
            type="button"
            onClick={() => onVerEscaneo(gasto)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 hover:bg-emerald-200/80 text-emerald-800 text-[10px] font-medium transition-all cursor-pointer"
          >
            <FileCheck2 className="w-3 h-3" />
            <span>{gasto.escaneada_nombre ? "Ver escaneo" : "Escaneada"}</span>
          </button>
        ) : (
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[10px]">
            Sin escaneo
          </span>
        )}
      </td>

      <td className="py-3.5 px-3 whitespace-nowrap">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-medium ${badgeEstado}`}
            >
              {est}
            </span>
            {est !== "PAGADA" && (
              <button
                type="button"
                onClick={() => onCambiarEstado(gasto, "PAGADA")}
                style={{
                  boxShadow:
                    "0 6px 14px -4px rgba(5, 150, 105, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-medium transition-all cursor-pointer"
              >
                Pagada
              </button>
            )}
          </div>
          {est === "PARCIAL" && (
            <span className="text-[10px] text-sky-800">
              Restan {formatearMonedaPositiva(pendiente)}
            </span>
          )}
        </div>
      </td>

      <td className="py-3.5 pl-3 pr-4 rounded-r-full text-right whitespace-nowrap">
        {importeTexto ? (
          <span className="px-3 py-1 rounded-full font-medium text-xs bg-rose-100 text-rose-800">
            {importeTexto}
          </span>
        ) : (
          <span className="text-slate-600">—</span>
        )}
      </td>
    </tr>
  );
}

export default function GastosPage() {
  const escaneoInputRef = useRef<HTMLInputElement | null>(null);

  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [saldoBanco, setSaldoBanco] = useState<number>(26156.66);
  const [busqueda, setBusqueda] = useState("");
  const [filtroRapido, setFiltroRapido] = useState<FiltroRapido>("TODOS");
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [facturaModal, setFacturaModal] = useState<Gasto | null>(null);

  const [flotandoAvisos, setFlotandoAvisos] = useState(false);
  const [flotandoBarra, setFlotandoBarra] = useState(false);

  // Formulario nuevo gasto / factura
  const [concepto, setConcepto] = useState("");
  const [categoria, setCategoria] = useState("Mantenimiento / Taller");
  const [tercero, setTercero] = useState("");
  const [nifCif, setNifCif] = useState("");
  const [numFactura, setNumFactura] = useState("");
  const [codObra, setCodObra] = useState("");
  const [fecha, setFecha] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState("");
  const [baseImporte, setBaseImporte] = useState("");
  const [ivaPct, setIvaPct] = useState("21");
  const [totalManual, setTotalManual] = useState("");
  const [estadoInicial, setEstadoInicial] = useState<EstadoGasto>("PENDIENTE");
  const [importeParcial, setImporteParcial] = useState("");
  const [notas, setNotas] = useState("");
  const [archivoFactura, setArchivoFactura] = useState<File | null>(null);

  const leerExtrasLocales = useCallback((): Record<string, Partial<Gasto>> => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(STORAGE_EXTRAS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, []);

  const sincronizarControlFinanciero = useCallback(
    (lista: Gasto[], saldoActualBanco: number) => {
      if (typeof window === "undefined") return;
      try {
        const gastosComprometidos = lista.map((g) => ({
          id: g.id,
          fechaPlazo: g.fecha_vencimiento || g.fecha || "",
          conceptoProveedor: g.tercero
            ? `${g.tercero} — ${g.concepto || g.descripcion || ""}`
            : g.concepto || g.descripcion || "",
          categoria: g.categoria || "General",
          importePago: Math.abs(parsearNumero(g.importe ?? g.total)),
          pendiente: importePendienteItem(g),
          estado: normalizarEstado(g),
        }));

        window.localStorage.setItem(
          STORAGE_CONTROL_FINANCIERO_KEY,
          JSON.stringify({
            actualizadoEn: new Date().toISOString(),
            saldoBanco: saldoActualBanco,
            gastosComprometidos,
          })
        );
      } catch {
        // Ignorar si excede cuota
      }
    },
    []
  );

  const guardarExtrasLocales = useCallback(
    (mapa: Record<string, Partial<Gasto>>, saldoActualBanco: number) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(STORAGE_EXTRAS_KEY, JSON.stringify(mapa));
        const lista = Object.entries(mapa).map(([id, item]) => ({
          id,
          ...item,
        })) as Gasto[];
        sincronizarControlFinanciero(lista, saldoActualBanco);
      } catch {
        // Ignorar si excede cuota
      }
    },
    [sincronizarControlFinanciero]
  );

  const cargarGastos = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    let saldoGuardado = 26156.66;
    if (typeof window !== "undefined") {
      const rawSaldo = window.localStorage.getItem(STORAGE_SALDO_BANCO_KEY);
      if (rawSaldo !== null && rawSaldo !== "") {
        const num = Number(rawSaldo);
        if (Number.isFinite(num)) {
          saldoGuardado = num;
          setSaldoBanco(num);
        }
      }
    }

    const extras = leerExtrasLocales();

    if (!supabase) {
      const listaLocal = Object.entries(extras).map(([id, item]) => ({
        id,
        ...item,
      })) as Gasto[];
      setGastos(listaLocal);
      sincronizarControlFinanciero(listaLocal, saldoGuardado);
      setCargando(false);
      return;
    }

    const { data, error } = await supabase
      .from("gastos")
      .select("*")
      .order("fecha", { ascending: false });

    let listaBase: Gasto[] = [];
    if (!error) {
      listaBase = (data ?? []) as Gasto[];
    } else {
      const fallback = await supabase.from("gastos").select("*");
      if (!fallback.error) {
        listaBase = (fallback.data ?? []) as Gasto[];
      } else {
        const listaLocal = Object.entries(extras).map(([id, item]) => ({
          id,
          ...item,
        })) as Gasto[];
        if (listaLocal.length > 0) {
          setGastos(listaLocal);
          sincronizarControlFinanciero(listaLocal, saldoGuardado);
        } else {
          setErrorCarga(null);
          setGastos([]);
        }
        setCargando(false);
        return;
      }
    }

    const idsBd = new Set(listaBase.map((g) => String(g.id)));
    const combinada: Gasto[] = listaBase.map((g) => {
      const extra = extras[String(g.id)] || {};
      return {
        ...g,
        fecha_vencimiento:
          g.fecha_vencimiento ?? extra.fecha_vencimiento ?? null,
        tercero: g.tercero ?? extra.tercero ?? null,
        nif_cif: g.nif_cif ?? extra.nif_cif ?? null,
        num_factura: g.num_factura ?? extra.num_factura ?? null,
        cod_obra: g.cod_obra ?? extra.cod_obra ?? null,
        importe_pagado: g.importe_pagado ?? extra.importe_pagado ?? null,
        estado: g.estado ?? extra.estado ?? "PENDIENTE",
        escaneada_nombre:
          g.escaneada_nombre ?? extra.escaneada_nombre ?? null,
        escaneada_url: g.escaneada_url ?? extra.escaneada_url ?? null,
        notas: g.notas ?? extra.notas ?? null,
      };
    });

    Object.entries(extras).forEach(([id, extra]) => {
      if (!idsBd.has(id) && (extra.concepto || extra.descripcion)) {
        combinada.unshift({ id, ...extra } as Gasto);
      }
    });

    setGastos(combinada);
    sincronizarControlFinanciero(combinada, saldoGuardado);
    setCargando(false);
  }, [leerExtrasLocales, sincronizarControlFinanciero]);

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    const fechaHoy = `${yyyy}-${mm}-${dd}`;

    const venc = new Date(hoy);
    venc.setDate(venc.getDate() + 15);
    const vYyyy = venc.getFullYear();
    const vMm = String(venc.getMonth() + 1).padStart(2, "0");
    const vDd = String(venc.getDate()).padStart(2, "0");

    setFecha((prev) => prev || fechaHoy);
    setFechaVencimiento((prev) => prev || `${vYyyy}-${vMm}-${vDd}`);

    void cargarGastos();
  }, [cargarGastos]);

  const importeTotalCalculado = useMemo(() => {
    const manual = parsearNumero(totalManual);
    if (manual > 0) return Number(manual.toFixed(2));
    const base = parsearNumero(baseImporte);
    const iva = parsearNumero(ivaPct);
    if (base <= 0) return 0;
    return Number((base * (1 + Math.max(0, iva) / 100)).toFixed(2));
  }, [totalManual, baseImporte, ivaPct]);

  async function manejarEscaneoYPegado(file: File) {
    setEscaneando(true);
    setErrorCarga(null);
    setAviso(null);
    setPanelAbierto(true);
    setArchivoFactura(file);

    try {
      const extraido = await leerArchivoConOCR(file);
      const camposPegados: string[] = [];

      if (extraido.tercero) {
        setTercero(extraido.tercero);
        camposPegados.push("proveedor");
      }
      if (extraido.nifCif) {
        setNifCif(extraido.nifCif);
        camposPegados.push("NIF/CIF");
      }
      if (extraido.numFactura) {
        setNumFactura(extraido.numFactura);
        camposPegados.push("n.º factura");
      }
      if (extraido.concepto) {
        setConcepto(extraido.concepto);
        camposPegados.push("concepto");
      }
      if (extraido.categoria) {
        setCategoria(extraido.categoria);
      }
      if (extraido.fecha) {
        setFecha(extraido.fecha);
        camposPegados.push("fecha");
      }
      if (extraido.baseImponible && extraido.baseImponible > 0) {
        setBaseImporte(String(extraido.baseImponible));
        camposPegados.push("base imponible");
      }
      if (typeof extraido.ivaPct === "number" && extraido.ivaPct >= 0) {
        setIvaPct(String(extraido.ivaPct));
      }
      if (extraido.total && extraido.total > 0) {
        setTotalManual(String(extraido.total));
        camposPegados.push("total");
      }

      setAviso(
        camposPegados.length > 0
          ? `Escaneada «${file.name}» y pegados: ${camposPegados.join(
              ", "
            )}. Elige estado y fecha y guarda.`
          : `Adjuntada «${file.name}». Indica estado, fecha e importe y guarda.`
      );
    } catch {
      setErrorCarga(
        "No se pudo leer automáticamente el archivo; puedes rellenar los datos y el estado manualmente."
      );
    } finally {
      setEscaneando(false);
    }
  }

  async function subirFacturaEscaneada(
    file: File
  ): Promise<{ nombre: string; url: string | null }> {
    const nombreLimpio = file.name;
    if (supabase) {
      const ext = nombreLimpio.split(".").pop() || "pdf";
      const ruta = `facturas/${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("facturas")
        .upload(ruta, file, { upsert: false });

      if (!error) {
        const { data: pub } = supabase.storage
          .from("facturas")
          .getPublicUrl(ruta);
        return { nombre: nombreLimpio, url: pub?.publicUrl || null };
      }
    }

    if (file.size <= 1_500_000) {
      const dataUrl = await archivoADataUrl(file);
      return { nombre: nombreLimpio, url: dataUrl };
    }
    return { nombre: nombreLimpio, url: null };
  }

  async function handleCrearGasto(e: React.FormEvent) {
    e.preventDefault();
    const totalFinal = importeTotalCalculado;
    if (!concepto.trim() || totalFinal <= 0) {
      setErrorCarga("Indica un concepto y un importe/total mayor que 0.");
      return;
    }

    setGuardando(true);
    setErrorCarga(null);
    setAviso(null);

    try {
      let escaneadaNombre: string | null = null;
      let escaneadaUrl: string | null = null;

      if (archivoFactura) {
        const subido = await subirFacturaEscaneada(archivoFactura);
        escaneadaNombre = subido.nombre;
        escaneadaUrl = subido.url;
      }

      const pagadoNum =
        estadoInicial === "PAGADA"
          ? totalFinal
          : estadoInicial === "PARCIAL"
          ? Math.min(totalFinal, Math.max(0, parsearNumero(importeParcial)))
          : 0;

      const payloadBasico: Record<string, unknown> = {
        concepto: concepto.trim(),
        categoria: categoria.trim() || "General",
        importe: totalFinal,
        fecha: fecha || new Date().toISOString().slice(0, 10),
      };

      const extrasPayload: Partial<Gasto> = {
        concepto: concepto.trim(),
        categoria: categoria.trim() || "General",
        importe: totalFinal,
        importe_pagado: pagadoNum,
        fecha: fecha || new Date().toISOString().slice(0, 10),
        fecha_vencimiento: fechaVencimiento || fecha || null,
        tercero: tercero.trim() || null,
        nif_cif: nifCif.trim().toUpperCase() || null,
        num_factura: numFactura.trim() || null,
        cod_obra: codObra.trim().toUpperCase() || null,
        iva_pct: parsearNumero(ivaPct),
        estado: estadoInicial,
        escaneada_nombre: escaneadaNombre,
        escaneada_url: escaneadaUrl,
        notas: notas.trim() || null,
        created_at: new Date().toISOString(),
      };

      let idFinal =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `gasto-${Date.now()}`;

      if (supabase) {
        const { data, error } = await supabase
          .from("gastos")
          .insert(payloadBasico)
          .select("*")
          .single();

        if (!error && data?.id) {
          idFinal = String(data.id);
        }
      }

      const mapaExtras = leerExtrasLocales();
      mapaExtras[idFinal] = extrasPayload;
      guardarExtrasLocales(mapaExtras, saldoBanco);

      setConcepto("");
      setTercero("");
      setNifCif("");
      setNumFactura("");
      setCodObra("");
      setBaseImporte("");
      setTotalManual("");
      setImporteParcial("");
      setNotas("");
      setArchivoFactura(null);
      setPanelAbierto(false);
      setAviso(
        `Gasto guardado con estado ${estadoInicial} y fecha ${formatearFechaCorta(
          fechaVencimiento || fecha
        )}. Sincronizado con Control Financiero.`
      );
      await cargarGastos();
    } catch {
      setErrorCarga(null);
    } finally {
      setGuardando(false);
    }
  }

  function handleCambiarEstado(gasto: Gasto, nuevoEstado: EstadoGasto) {
    const totalItem = Math.abs(parsearNumero(gasto.importe ?? gasto.total));
    const nuevoPagado =
      nuevoEstado === "PAGADA"
        ? totalItem
        : nuevoEstado === "PARCIAL"
        ? parsearNumero(gasto.importe_pagado) || Number((totalItem / 2).toFixed(2))
        : 0;

    const actualizada = gastos.map((item) =>
      String(item.id) === String(gasto.id)
        ? { ...item, estado: nuevoEstado, importe_pagado: nuevoPagado }
        : item
    );
    setGastos(actualizada);

    const mapaExtras = leerExtrasLocales();
    mapaExtras[String(gasto.id)] = {
      ...(mapaExtras[String(gasto.id)] || gasto),
      estado: nuevoEstado,
      importe_pagado: nuevoPagado,
    };
    guardarExtrasLocales(mapaExtras, saldoBanco);
    setAviso(
      `Actualizado a ${nuevoEstado} en Gastos y Control Financiero: ${
        gasto.concepto || gasto.descripcion || gasto.id
      }.`
    );
  }

  function handleToggleSeleccion(id: string) {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const resumenGastos = useMemo(() => {
    let totalGastos = 0;
    let pendientePago = 0;
    let totalPagado = 0;
    let escaneadas = 0;
    const avisos: Gasto[] = [];

    gastos.forEach((g) => {
      const monto = Math.abs(parsearNumero(g.importe ?? g.total));
      const pend = importePendienteItem(g);
      const est = normalizarEstado(g);
      const dias = diasHastaVencimiento(g.fecha_vencimiento);

      totalGastos += monto;
      if (est === "PAGADA") {
        totalPagado += monto;
      } else {
        pendientePago += pend;
        if (est === "PARCIAL") {
          totalPagado += Math.max(0, Number((monto - pend).toFixed(2)));
        }
      }

      if (g.escaneada_nombre || g.escaneada_url) {
        escaneadas += 1;
      }

      if (
        est !== "PAGADA" &&
        (est === "APLAZADA" || (dias !== null && dias <= 7))
      ) {
        avisos.push(g);
      }
    });

    return {
      totalGastos,
      pendientePago,
      totalPagado,
      escaneadas,
      totalRegistros: gastos.length,
      avisos,
    };
  }, [gastos]);

  const gastosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return gastos.filter((g) => {
      const est = normalizarEstado(g);
      const dias = diasHastaVencimiento(g.fecha_vencimiento);

      if (
        filtroRapido === "PENDIENTES" &&
        est !== "PENDIENTE" &&
        est !== "APLAZADA"
      ) {
        return false;
      }
      if (filtroRapido === "PARCIALES" && est !== "PARCIAL") {
        return false;
      }
      if (
        filtroRapido === "AVISOS" &&
        !(
          est !== "PAGADA" &&
          (est === "APLAZADA" || (dias !== null && dias <= 7))
        )
      ) {
        return false;
      }
      if (
        filtroRapido === "SIN_ESCANEO" &&
        Boolean(g.escaneada_nombre || g.escaneada_url)
      ) {
        return false;
      }
      if (filtroRapido === "PAGADAS" && est !== "PAGADA") {
        return false;
      }

      if (!texto) return true;
      const concepto = (g.concepto || g.descripcion || "").toLowerCase();
      const categoria = (g.categoria || "").toLowerCase();
      const terceroTxt = (g.tercero || "").toLowerCase();
      const nifTxt = (g.nif_cif || "").toLowerCase();
      const factTxt = (g.num_factura || "").toLowerCase();
      const obraTxt = (g.cod_obra || "").toLowerCase();
      const importe = String(g.importe ?? g.total ?? "").toLowerCase();

      return (
        concepto.includes(texto) ||
        categoria.includes(texto) ||
        terceroTxt.includes(texto) ||
        nifTxt.includes(texto) ||
        factTxt.includes(texto) ||
        obraTxt.includes(texto) ||
        importe.includes(texto)
      );
    });
  }, [gastos, busqueda, filtroRapido]);

  const loteGestor = useMemo(() => {
    if (seleccionados.length > 0) {
      return gastos.filter((g) => seleccionados.includes(g.id));
    }
    return gastosFiltrados;
  }, [seleccionados, gastos, gastosFiltrados]);

  function exportarCSVGestor() {
    if (loteGestor.length === 0) {
      setErrorCarga("No hay gastos para exportar al gestor.");
      return;
    }

    const cabecera =
      "Fecha,Fecha Vencimiento/Prevista,Concepto,Categoria,Proveedor,NIF/CIF,N Factura,Cod Obra,Importe,Pagado,Pendiente,Estado,Factura Escaneada\n";
    const filas = loteGestor
      .map((g) => {
        const conc = (g.concepto || g.descripcion || "").replace(/"/g, '""');
        const cat = (g.categoria || "").replace(/"/g, '""');
        const terc = (g.tercero || "").replace(/"/g, '""');
        const imp = Math.abs(parsearNumero(g.importe ?? g.total));
        const est = normalizarEstado(g);
        const pag =
          est === "PAGADA"
            ? imp
            : est === "PARCIAL"
            ? Math.max(0, parsearNumero(g.importe_pagado))
            : 0;
        const pend = importePendienteItem(g);
        return `"${formatearFechaGasto(g) || ""}","${
          formatearFechaCorta(g.fecha_vencimiento) || ""
        }","${conc}","${cat}","${terc}","${g.nif_cif || ""}","${
          g.num_factura || ""
        }","${g.cod_obra || ""}",${imp},${pag},${pend},"${est}","${
          g.escaneada_nombre || "Sin escaneo"
        }"`;
      })
      .join("\n");

    const blob = new Blob(["\uFEFF" + cabecera + filas], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const fechaArchivo = new Date().toISOString().slice(0, 10);
    link.setAttribute("download", `Gastos_Gestor_${fechaArchivo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setAviso(`Exportados ${loteGestor.length} gastos en CSV para el gestor.`);
  }

  async function copiarResumenGestor() {
    if (loteGestor.length === 0) {
      setErrorCarga("No hay gastos para copiar al gestor.");
      return;
    }
    const lineas = loteGestor.map((g) => {
      const conc = g.concepto || g.descripcion || `Gasto #${g.id}`;
      const imp = Math.abs(parsearNumero(g.importe ?? g.total));
      const est = normalizarEstado(g);
      const fechaPrev =
        formatearFechaCorta(g.fecha_vencimiento || g.fecha) || "—";
      const esc = g.escaneada_nombre ? ` [Escaneo: ${g.escaneada_nombre}]` : "";
      return `• Fecha: ${fechaPrev} | ${conc} (${
        g.categoria || "General"
      }) | ${formatearMonedaPositiva(imp)} | ${est}${esc}`;
    });
    try {
      await navigator.clipboard.writeText(
        `Relación de gastos para gestor (${loteGestor.length}):\n${lineas.join(
          "\n"
        )}`
      );
      setAviso(
        `Copiado resumen de ${loteGestor.length} gastos listo para enviar.`
      );
    } catch {
      setErrorCarga("No se pudo copiar al portapapeles.");
    }
  }

  return (
    <ModuloShell
      titulo="Control de gastos operativos"
      descripcion="Facturas de gastos escaneadas, estados (pagada, pendiente, parcial, aplazada), fechas previstas y conexión automática con Control financiero."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-6 overflow-x-hidden`}
      >
        <input
          ref={escaneoInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void manejarEscaneoYPegado(f);
            e.target.value = "";
          }}
          className="hidden"
        />

        {aviso && (
          <div
            style={{
              boxShadow: "0 14px 28px -10px rgba(5, 150, 105, 0.26)",
            }}
            className="flex items-center justify-between gap-2 rounded-full bg-emerald-50 px-5 py-3 text-xs font-medium text-emerald-800"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{aviso}</span>
            </div>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="w-6 h-6 rounded-full hover:bg-emerald-200/50 flex items-center justify-center cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPIs de gastos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div
            style={{
              boxShadow:
                "0 20px 42px -12px rgba(79, 70, 229, 0.20), 0 8px 18px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255,255,255,1)",
            }}
            className="bg-gradient-to-br from-indigo-50/80 via-white to-white rounded-[32px] p-5 space-y-1"
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Total gastos
            </p>
            <p className="text-lg font-medium text-slate-800">
              {formatearMonedaPositiva(resumenGastos.totalGastos)}
            </p>
            <p className="text-[11px] text-slate-600">
              {resumenGastos.totalRegistros} gastos registrados
            </p>
          </div>

          <div
            style={{
              boxShadow:
                "0 20px 42px -12px rgba(217, 119, 6, 0.22), 0 8px 18px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255,255,255,1)",
            }}
            className="bg-gradient-to-br from-amber-50/80 via-white to-white rounded-[32px] p-5 space-y-1"
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Pendiente de pago
            </p>
            <p className="text-lg font-medium text-amber-900">
              {formatearMonedaPositiva(resumenGastos.pendientePago)}
            </p>
            <p className="text-[11px] text-slate-600">
              Incluye parciales y pendientes
            </p>
          </div>

          <div
            style={{
              boxShadow:
                "0 20px 42px -12px rgba(2, 132, 199, 0.22), 0 8px 18px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255,255,255,1)",
            }}
            className="bg-gradient-to-br from-sky-50/80 via-white to-white rounded-[32px] p-5 space-y-1"
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Total pagado
            </p>
            <p className="text-lg font-medium text-sky-800">
              {formatearMonedaPositiva(resumenGastos.totalPagado)}
            </p>
            <p className="text-[11px] text-slate-600">
              Gastos pagados y abonos parciales
            </p>
          </div>

          <div
            style={{
              boxShadow:
                "0 20px 42px -12px rgba(5, 150, 105, 0.22), 0 8px 18px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255,255,255,1)",
            }}
            className="bg-gradient-to-br from-emerald-50/80 via-white to-white rounded-[32px] p-5 space-y-1"
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-500">
              Facturas escaneadas
            </p>
            <p className="text-lg font-medium text-emerald-800">
              {resumenGastos.escaneadas} / {resumenGastos.totalRegistros}
            </p>
            <p className="text-[11px] text-slate-600">
              Adjuntos listos para el gestor
            </p>
          </div>
        </div>

        {/* Avisos de vencimientos o gastos aplazados */}
        {resumenGastos.avisos.length > 0 && (
          <div
            onMouseEnter={() => setFlotandoAvisos(true)}
            onMouseLeave={() => setFlotandoAvisos(false)}
            style={{
              boxShadow: flotandoAvisos
                ? "0 30px 58px -12px rgba(225, 29, 72, 0.26), 0 14px 28px -8px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255,255,255,1)"
                : "0 20px 44px -12px rgba(217, 119, 6, 0.22), 0 10px 20px -6px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255,255,255,1)",
            }}
            className="bg-gradient-to-br from-amber-50/90 via-white to-rose-50/60 rounded-[36px] p-5 sm:p-6 space-y-3 transition-all duration-200"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center">
                  <BellRing className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-xs font-medium text-slate-800">
                    Avisos de gastos ({resumenGastos.avisos.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Vencidos, aplazados o con fecha prevista en los próximos 7
                    días.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFiltroRapido("AVISOS")}
                className="px-3.5 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200/80 text-amber-900 text-[11px] font-medium transition-all cursor-pointer"
              >
                Filtrar avisos
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {resumenGastos.avisos.slice(0, 6).map((av) => {
                const est = normalizarEstado(av);
                const tituloAv = av.concepto || av.descripcion || av.id;
                return (
                  <div
                    key={av.id}
                    className="bg-white/95 rounded-[24px] px-4 py-2.5 flex items-center justify-between gap-2 shadow-[0_10px_20px_-12px_rgba(15,23,42,0.14)]"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate">
                        {tituloAv}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        Fecha{" "}
                        {formatearFechaCorta(av.fecha_vencimiento || av.fecha) ||
                          "—"}{" "}
                        · {est}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 tabular-nums bg-amber-100 text-amber-900">
                      {formatearMonedaPositiva(importePendienteItem(av))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Barra superior de acciones, escaneo/pegado, formulario y envío al gestor */}
        <div
          onMouseEnter={() => setFlotandoBarra(true)}
          onMouseLeave={() => setFlotandoBarra(false)}
          style={{
            boxShadow: flotandoBarra
              ? "0 32px 60px -12px rgba(79, 70, 229, 0.28), 0 16px 30px -8px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1)"
              : "0 22px 46px -12px rgba(79, 70, 229, 0.20), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className="bg-gradient-to-br from-indigo-50/75 via-white to-sky-50/60 rounded-[36px] p-5 sm:p-6 space-y-4 transition-all duration-200"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-600">
              <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Euro className="w-4 h-4" />
              </span>
              <span>
                Gastos y facturas · Estados y fechas conectados con Control
                Financiero ({loteGestor.length})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={cargando}
                onClick={() => {
                  void cargarGastos();
                }}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200/80 disabled:opacity-50 text-slate-700 px-3.5 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                />
                <span>Actualizar</span>
              </button>

              <button
                type="button"
                disabled={escaneando}
                onClick={() => escaneoInputRef.current?.click()}
                style={{
                  boxShadow:
                    "0 8px 18px -6px rgba(5, 150, 105, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center gap-1.5 bg-emerald-100 hover:bg-emerald-200/80 hover:-translate-y-0.5 disabled:opacity-50 text-emerald-900 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
              >
                <ScanText className="w-3.5 h-3.5" />
                <span>
                  {escaneando ? "Leyendo y pegando..." : "Escanear y pegar"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void copiarResumenGestor();
                }}
                style={{
                  boxShadow:
                    "0 8px 18px -6px rgba(79, 70, 229, 0.26), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center gap-1.5 bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-indigo-800 px-3.5 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar gestor</span>
              </button>

              <button
                type="button"
                onClick={exportarCSVGestor}
                style={{
                  boxShadow:
                    "0 8px 18px -6px rgba(217, 119, 6, 0.28), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200/80 hover:-translate-y-0.5 text-amber-900 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>CSV gestor</span>
              </button>

              <button
                type="button"
                onClick={() => setPanelAbierto((prev) => !prev)}
                style={{
                  boxShadow:
                    "0 12px 24px -8px rgba(79, 70, 229, 0.40), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 hover:-translate-y-0.5 text-white px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{panelAbierto ? "Cerrar" : "Subir factura / gasto"}</span>
              </button>
            </div>
          </div>

          {panelAbierto && (
            <form
              onSubmit={(e) => {
                void handleCrearGasto(e);
              }}
              className="border-t border-slate-100 pt-4 space-y-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-indigo-700 font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  Elige estado (Pagada, Pendiente, Parcial, Aplazada) y fecha
                  prevista: conectado con Control Financiero
                </span>
                <button
                  type="button"
                  disabled={escaneando}
                  onClick={() => escaneoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 hover:bg-emerald-200/80 text-emerald-900 text-[11px] font-medium transition-all cursor-pointer"
                >
                  <ScanText className="w-3.5 h-3.5" />
                  <span>
                    {escaneando ? "Leyendo..." : "Escanear y pegar factura"}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Estado al registrar *
                  </label>
                  <select
                    value={estadoInicial}
                    onChange={(e) =>
                      setEstadoInicial(e.target.value as EstadoGasto)
                    }
                    className={`${INPUT_PILL} cursor-pointer font-medium`}
                  >
                    <option value="PENDIENTE">PENDIENTE</option>
                    <option value="PARCIAL">PARCIAL</option>
                    <option value="PAGADA">PAGADA</option>
                    <option value="APLAZADA">APLAZADA</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Fecha emisión
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className={INPUT_PILL}
                    required
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Fecha prevista / vencimiento *
                  </label>
                  <input
                    type="date"
                    value={fechaVencimiento}
                    onChange={(e) => setFechaVencimiento(e.target.value)}
                    className={INPUT_PILL}
                    required
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Categoría de gasto
                  </label>
                  <input
                    list="categorias-gasto"
                    type="text"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className={INPUT_PILL}
                  />
                  <datalist id="categorias-gasto">
                    <option value="Mantenimiento / Taller" />
                    <option value="Gasoil / Combustible" />
                    <option value="Neumáticos / Recambios" />
                    <option value="Préstamos / Confirming" />
                    <option value="Nóminas / Hacienda" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Proveedor
                  </label>
                  <input
                    type="text"
                    value={tercero}
                    onChange={(e) => setTercero(e.target.value)}
                    placeholder="Ej. Taller / Suministrador"
                    className={INPUT_PILL}
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Nº factura
                  </label>
                  <input
                    type="text"
                    value={numFactura}
                    onChange={(e) => setNumFactura(e.target.value)}
                    placeholder="2026-001"
                    className={INPUT_PILL}
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Concepto *
                  </label>
                  <input
                    type="text"
                    value={concepto}
                    onChange={(e) => setConcepto(e.target.value)}
                    placeholder="Ej. Factura taller / Gasóleo"
                    className={INPUT_PILL}
                    required
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    NIF / CIF
                  </label>
                  <input
                    type="text"
                    value={nifCif}
                    onChange={(e) => setNifCif(e.target.value)}
                    placeholder="B12345678"
                    className={`${INPUT_PILL} uppercase`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Base imponible (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={baseImporte}
                    onChange={(e) => {
                      setBaseImporte(e.target.value);
                      setTotalManual("");
                    }}
                    placeholder="1000.00"
                    className={INPUT_PILL}
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    IVA %
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={ivaPct}
                    onChange={(e) => {
                      setIvaPct(e.target.value);
                      setTotalManual("");
                    }}
                    className={INPUT_PILL}
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-3">
                    Total (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={
                      totalManual ||
                      (importeTotalCalculado > 0
                        ? String(importeTotalCalculado)
                        : "")
                    }
                    onChange={(e) => setTotalManual(e.target.value)}
                    placeholder="1210.00"
                    className={INPUT_PILL}
                    required
                  />
                </div>

                {estadoInicial === "PARCIAL" ? (
                  <div>
                    <label className="block font-medium text-sky-800 mb-1 pl-3">
                      Importe ya pagado (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={importeParcial}
                      onChange={(e) => setImporteParcial(e.target.value)}
                      placeholder="500.00"
                      className={INPUT_PILL}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Cód. Obra
                    </label>
                    <input
                      type="text"
                      value={codObra}
                      onChange={(e) => setCodObra(e.target.value)}
                      placeholder="COD.33"
                      className={`${INPUT_PILL} uppercase`}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-center pt-1">
                <label className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-slate-700 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05)] cursor-pointer hover:bg-indigo-50/40 transition-all">
                  <FileUp className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate">
                    {archivoFactura
                      ? `Factura: ${archivoFactura.name}`
                      : "Subir factura escaneada (PDF, JPG, PNG)"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={(e) =>
                      setArchivoFactura(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />
                </label>

                <input
                  type="text"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Notas o plazo (opcional)"
                  className={INPUT_PILL}
                />

                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600 tabular-nums px-2">
                    Total:{" "}
                    <strong className="font-medium text-slate-800">
                      {formatearMonedaPositiva(importeTotalCalculado)}
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={guardando}
                    style={{
                      boxShadow:
                        "0 10px 22px -8px rgba(79, 70, 229, 0.38), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="rounded-full bg-indigo-600 hover:bg-indigo-700 hover:-translate-y-0.5 text-white font-medium px-5 py-2.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {guardando ? "Guardando..." : "Guardar factura"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar concepto, factura, obra o importe..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full bg-white text-slate-800 placeholder:text-slate-600 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all"
              />
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 bg-white/85 p-1 rounded-full text-[11px]">
              {(
                [
                  ["TODOS", "Todos"],
                  ["PENDIENTES", "Pendientes"],
                  ["PARCIALES", "Parciales"],
                  ["AVISOS", "Avisos"],
                  ["SIN_ESCANEO", "Sin escaneo"],
                  ["PAGADAS", "Pagadas"],
                ] as const
              ).map(([clave, etiqueta]) => (
                <button
                  key={clave}
                  type="button"
                  onClick={() => setFiltroRapido(clave)}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    filtroRapido === clave
                      ? "bg-indigo-100 text-indigo-800 font-medium"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tabla flotante de gastos */}
        <div className="overflow-x-auto px-1 pb-2 min-h-[200px]">
          <table className="w-full text-xs text-left border-separate border-spacing-y-2 tabular-nums font-normal">
            <thead>
              <tr className="text-slate-500 uppercase text-[10px]">
                <th className="py-2 pl-4 pr-2 font-medium w-8">
                  <input
                    type="checkbox"
                    checked={
                      gastosFiltrados.length > 0 &&
                      gastosFiltrados.every((g) => seleccionados.includes(g.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSeleccionados(gastosFiltrados.map((g) => g.id));
                      } else {
                        setSeleccionados([]);
                      }
                    }}
                    aria-label="Seleccionar todos"
                    className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                  />
                </th>
                <th className="py-2 px-3 font-medium">Concepto / Detalles</th>
                <th className="py-2 px-3 font-medium">Fecha prevista</th>
                <th className="py-2 px-3 font-medium">Factura</th>
                <th className="py-2 px-3 font-medium">Estado / Pago</th>
                <th className="py-2 pl-3 pr-4 text-right font-medium">
                  Importe
                </th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      boxShadow:
                        "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
                    }}
                    className="py-10 px-4 text-center text-slate-600 bg-white rounded-[36px]"
                  >
                    Cargando gastos...
                  </td>
                </tr>
              ) : errorCarga && gastosFiltrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      boxShadow:
                        "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
                    }}
                    className="py-10 px-4 text-center text-rose-700 bg-rose-50/60 rounded-[36px]"
                  >
                    No se pudieron cargar los gastos: {errorCarga}
                  </td>
                </tr>
              ) : gastosFiltrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      boxShadow:
                        "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
                    }}
                    className="py-10 px-4 text-center text-slate-600 bg-white rounded-[36px]"
                  >
                    No hay gastos que coincidan con el filtro actual.
                  </td>
                </tr>
              ) : (
                gastosFiltrados.map((gasto, idx) => (
                  <FilaGastoFlotante
                    key={gasto.id}
                    gasto={gasto}
                    idx={idx}
                    seleccionado={seleccionados.includes(gasto.id)}
                    onToggleSeleccion={handleToggleSeleccion}
                    onCambiarEstado={handleCambiarEstado}
                    onVerEscaneo={(g) => setFacturaModal(g)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Visor de factura escaneada */}
        {facturaModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div
              style={{
                boxShadow:
                  "0 36px 70px -14px rgba(15, 23, 42, 0.35), inset 0 1px 0 rgba(255,255,255,1)",
              }}
              className="bg-white rounded-[36px] max-w-2xl w-full p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium text-slate-800">
                    {facturaModal.escaneada_nombre || "Factura escaneada"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {facturaModal.concepto || facturaModal.descripcion} ·{" "}
                    {formatearImporteGasto(
                      facturaModal.importe ?? facturaModal.total
                    ) || ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {facturaModal.escaneada_url && (
                    <a
                      href={facturaModal.escaneada_url}
                      target="_blank"
                      rel="noreferrer"
                      download={facturaModal.escaneada_nombre || "factura"}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-100 hover:bg-indigo-200/80 text-indigo-800 font-medium transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Abrir / Descargar</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setFacturaModal(null)}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Cerrar visor"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-[24px] bg-slate-50 p-4 min-h-[240px] flex items-center justify-center overflow-hidden">
                {facturaModal.escaneada_url?.startsWith("data:image/") ||
                /\.(jpg|jpeg|png|webp)$/i.test(
                  facturaModal.escaneada_nombre || ""
                ) ? (
                  <img
                    src={facturaModal.escaneada_url || ""}
                    alt={facturaModal.escaneada_nombre || "Factura"}
                    className="max-h-[380px] rounded-2xl object-contain"
                  />
                ) : facturaModal.escaneada_url ? (
                  <iframe
                    src={facturaModal.escaneada_url}
                    title="Vista previa de factura"
                    className="w-full h-[360px] rounded-2xl border-0 bg-white"
                  />
                ) : (
                  <div className="text-center space-y-1 text-slate-500">
                    <Eye className="w-6 h-6 mx-auto text-slate-600" />
                    <p className="font-medium text-slate-700">
                      Archivo registrado: {facturaModal.escaneada_nombre}
                    </p>
                    <p className="text-[11px]">
                      Crea el bucket «facturas» en Supabase Storage para ver
                      archivos grandes directamente.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}
