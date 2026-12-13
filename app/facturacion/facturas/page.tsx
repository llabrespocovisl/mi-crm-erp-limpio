"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import ModuloShell from "../../components/ModuloShell";
import {
  FileSpreadsheet,
  Plus,
  Search,
  Download,
  Copy,
  FileWarning,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  ArrowLeft,
  Save,
  Pencil,
  Wallet,
  Euro,
  Clock,
  CheckCheck,
  Layers,
  RotateCcw,
  FileText,
  Calculator,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Square,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

type EstadoFactura =
  | "Pendiente"
  | "Cobrada"
  | "Vencida"
  | "Impago"
  | "Parcial";

type CampoOrdenFactura =
  | "numero"
  | "fecha"
  | "cliente"
  | "total"
  | "pendiente";

interface LineaFactura {
  id: string;
  descripcion: string;
  cantidad: number;
  unidad: string;
  precio: number;
  descuentoPct: number;
  impuestoPct: number;
}

interface InformePendienteRef {
  id: string;
  numero: string;
  obra: string;
  cliente: string;
  operario: string;
  fecha: string;
  horas: number;
  trabajo_realizado: string;
}

interface TarifaBD {
  concepto: string;
  unidad: string;
  precio: number;
}

interface FacturaRegistro {
  id: string;
  numero: string;
  serie: string;
  codigo_cliente: string;
  cliente: string;
  direccion_facturacion: string;
  direccion_entrega: string;
  obra: string;
  categoria: string;
  tipo_factura: "NORMAL" | "PROFORMA";
  terminos_pago: string;
  forma_pago: string;
  fecha: string;
  fecha_vencimiento: string;
  estado: EstadoFactura;
  iva_porcentaje: number;
  retencion_irpf: number;
  recargo_equivalencia: boolean;
  base_imponible: number;
  impuestos_total: number;
  retencion_total: number;
  total: number;
  total_cobrado: number;
  pendiente: number;
  etiquetas: string;
  notas_internas: string;
  notas_cliente: string;
  numeros_informes: string[];
  lineas: LineaFactura[];
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const STORAGE_FACTURAS_KEY = "llabres_facturas_locales_v2";
const IBAN_LLABRES = "Transferencia IBAN: ES03 0049 3182 7222 14092101";

const TRANSICION_VIVA =
  "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]";

const SOMBRA_TARJETA =
  "0 14px 32px -12px rgba(79, 70, 229, 0.14), 0 4px 14px -4px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 1)";

const SOMBRA_TARJETA_HOVER =
  "0 22px 44px -12px rgba(79, 70, 229, 0.24), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)";

const SOMBRA_BOTON =
  "0 6px 14px -6px rgba(79, 70, 229, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.92)";

const INPUT_REDONDEADO = `w-full text-[13px] font-normal px-4 py-2.5 rounded-full bg-slate-100/85 border border-slate-200/90 hover:bg-white hover:border-indigo-200 focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-500 shadow-[inset_0_1px_3px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-200 hover:-translate-y-0.5 ${TRANSICION_VIVA}`;

const INPUT_LINEA = `w-full text-[12.5px] font-normal px-3.5 py-2 rounded-full bg-white border border-slate-200/80 text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_3px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA}`;

const TEMAS_FILA = [
  {
    brillo: "from-indigo-50/80 via-white to-white",
    reposo: SOMBRA_TARJETA,
    hover: SOMBRA_TARJETA_HOVER,
  },
  {
    brillo: "from-sky-50/80 via-white to-white",
    reposo: SOMBRA_TARJETA,
    hover: SOMBRA_TARJETA_HOVER,
  },
  {
    brillo: "from-emerald-50/80 via-white to-white",
    reposo: SOMBRA_TARJETA,
    hover: SOMBRA_TARJETA_HOVER,
  },
];

function obtenerTemaFila(id: string) {
  let suma = 0;
  for (let i = 0; i < id.length; i++) {
    suma += id.charCodeAt(i);
  }
  return TEMAS_FILA[suma % TEMAS_FILA.length];
}

function fechaActualClienteISO(): string {
  if (typeof window === "undefined") return "";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
}

function fmtEuro(n: number): string {
  return `${Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}€`;
}

function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function normalizarEstadoFactura(val: unknown): EstadoFactura {
  const s = String(val || "")
    .trim()
    .toLowerCase();
  if (s.includes("cobrad")) return "Cobrada";
  if (s.includes("vencid")) return "Vencida";
  if (s.includes("impag")) return "Impago";
  if (s.includes("parcial")) return "Parcial";
  return "Pendiente";
}

function calcularImportesLineas(
  lineas: LineaFactura[],
  retencionIrpfPct: number,
  recargoEq: boolean
) {
  let base = 0;
  let impuestos = 0;

  for (const l of lineas) {
    const cant = Number(l.cantidad) || 0;
    const precio = Number(l.precio) || 0;
    const dto = Number(l.descuentoPct) || 0;
    const iva = Number(l.impuestoPct) || 0;

    const brutoLinea = cant * precio;
    const netoLinea = brutoLinea * (1 - dto / 100);
    const ivaExtra = recargoEq ? 5.2 : 0;
    const cuotaLinea = netoLinea * ((iva + ivaExtra) / 100);

    base += netoLinea;
    impuestos += cuotaLinea;
  }

  const retencion = base * ((Number(retencionIrpfPct) || 0) / 100);
  const total = base + impuestos - retencion;

  return {
    base: Number(base.toFixed(2)),
    impuestos: Number(impuestos.toFixed(2)),
    retencion: Number(retencion.toFixed(2)),
    total: Number(total.toFixed(2)),
  };
}

async function cargarLogoDataUrl(ruta: string): Promise<string | null> {
  try {
    const res = await fetch(ruta);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function generarPdfFactura(fac: FacturaRegistro) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await cargarLogoDataUrl("/LOGO.png");

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 16, 12, 26, 26);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(35, 35, 40);
  doc.text("FACTURA", 194, 18, { align: "right" });

  doc.setFillColor(252, 244, 150);
  doc.rect(112, 22, 82, 11, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(35, 35, 40);
  doc.text(`Fecha: ${fac.fecha || "—"}`, 115, 29);
  doc.text(`Número de factura: ${fac.numero}`, 191, 29, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Transportes y excavaciones", 16, 45);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 88);
  doc.text("B16551996", 16, 50);
  doc.text("CALLE BARTOMEU OLIVER DE CAN TUNIS (SON FERRIO), 32", 16, 55);
  doc.text("07198 PALMA (Baleares) España", 16, 60);

  doc.setDrawColor(190, 190, 196);
  doc.rect(112, 37, 82, 28);
  doc.setFillColor(252, 244, 150);
  doc.rect(112, 37, 82, 5.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(35, 35, 40);
  doc.text("CLIENTE", 114, 40.8);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(fac.cliente || "—", 114, 47.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  const dirLines = doc.splitTextToSize(
    fac.direccion_facturacion || "07198 PALMA (Baleares) - España",
    78
  );
  doc.text(dirLines, 114, 52.5);

  let y = 76;
  doc.setFillColor(252, 244, 150);
  doc.rect(16, y - 4.5, 178, 6.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(35, 35, 40);
  doc.text("Cant.", 18, y);
  doc.text("Línea", 42, y);
  doc.text("Precio", 142, y, { align: "right" });
  doc.text("Impuesto", 166, y, { align: "right" });
  doc.text("Total", 192, y, { align: "right" });

  y += 7;
  doc.setFont("helvetica", "normal");
  for (const l of fac.lineas) {
    const cant = Number(l.cantidad) || 0;
    const precio = Number(l.precio) || 0;
    const dto = Number(l.descuentoPct) || 0;
    const iva = Number(l.impuestoPct) || 0;
    const neto = cant * precio * (1 - dto / 100);
    const totalLinea = neto * (1 + iva / 100);

    const descWrapped = doc.splitTextToSize(
      l.descripcion || "Concepto de facturación",
      95
    );
    doc.text(`${fmtNum(cant)} ${l.unidad || ""}`.trim(), 18, y);
    doc.text(descWrapped, 42, y);
    doc.text(fmtEuro(precio), 142, y, { align: "right" });
    doc.text(`${fmtNum(iva)}%`, 166, y, { align: "right" });
    doc.text(fmtEuro(totalLinea), 192, y, { align: "right" });

    y += Math.max(8, descWrapped.length * 4.5 + 3);
    if (y > 220) {
      doc.addPage();
      y = 24;
    }
  }

  y = Math.max(y + 10, 170);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Observaciones", 16, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const obsText = [
    fac.obra ? `OBRA: ${fac.obra}` : "",
    fac.numeros_informes.length > 0
      ? `INFORMES DIARIOS: ${fac.numeros_informes.join(", ")}`
      : "",
    fac.notas_cliente || "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (obsText) {
    doc.text(doc.splitTextToSize(obsText, 95), 16, y + 5);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Base imponible IVA ${fmtNum(fac.iva_porcentaje)} %`, 155, y, {
    align: "right",
  });
  doc.text(fmtEuro(fac.base_imponible), 192, y, { align: "right" });

  doc.text(`Cuota IVA ${fmtNum(fac.iva_porcentaje)} %`, 155, y + 5.5, {
    align: "right",
  });
  doc.text(fmtEuro(fac.impuestos_total), 192, y + 5.5, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Total (Euro)", 155, y + 13, { align: "right" });
  doc.text(fmtEuro(fac.total), 192, y + 13, { align: "right" });

  y += 24;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Vencimientos", 16, y);
  y += 4;
  doc.setFillColor(252, 244, 150);
  doc.rect(16, y, 178, 6, "F");
  doc.setFontSize(8);
  doc.text("Fecha", 18, y + 4);
  doc.text("Importe", 55, y + 4);
  doc.text("Forma de pago", 85, y + 4);

  y += 10;
  doc.setFont("helvetica", "normal");
  doc.text(fac.fecha_vencimiento || fac.fecha || "—", 18, y);
  doc.text(fmtEuro(fac.total), 55, y);
  doc.text(fac.forma_pago || IBAN_LLABRES, 85, y);

  doc.setFontSize(7.5);
  doc.setTextColor(115, 115, 122);
  doc.text(
    "871004580 · administracion@llabrespocovi.com · Transports i Excavacions Llabrés Pocoví S.L.",
    105,
    286,
    { align: "center" }
  );

  doc.save(`${fac.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

function exportarFacturasCsv(lista: FacturaRegistro[]) {
  const encabezados = [
    "Numero",
    "Fecha",
    "Vencimiento",
    "Cliente",
    "Obra",
    "Categoria",
    "Tipo",
    "Estado",
    "Base",
    "IVA",
    "Total",
    "Cobrado",
    "Pendiente",
  ];
  const filas = lista.map((f) =>
    [
      f.numero,
      f.fecha,
      f.fecha_vencimiento,
      f.cliente,
      f.obra,
      f.categoria,
      f.tipo_factura,
      f.estado,
      fmtNum(f.base_imponible),
      fmtNum(f.impuestos_total),
      fmtNum(f.total),
      fmtNum(f.total_cobrado),
      fmtNum(f.pendiente),
    ]
      .map((val) => `"${String(val ?? "").replace(/"/g, '""')}"`)
      .join(";")
  );

  const csv = [encabezados.join(";"), ...filas].join("\n");
  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `facturas_llabres_${fechaActualClienteISO() || "export"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function TarjetaKpiFactura({
  etiqueta,
  valor,
  icono: Icono,
  tonalidad,
  activa,
  onClick,
}: {
  etiqueta: string;
  valor: string | number;
  icono: React.ComponentType<{ className?: string }>;
  tonalidad: "indigo" | "amber" | "emerald" | "sky";
  activa?: boolean;
  onClick?: () => void;
}) {
  const estilo = {
    indigo: {
      badge: "bg-indigo-50 text-indigo-700",
      valor: "text-slate-900",
    },
    amber: {
      badge: "bg-amber-50 text-amber-800",
      valor: "text-amber-900",
    },
    emerald: {
      badge: "bg-emerald-50 text-emerald-700",
      valor: "text-emerald-800",
    },
    sky: {
      badge: "bg-sky-50 text-sky-700",
      valor: "text-sky-800",
    },
  }[tonalidad];

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        borderRadius: "28px",
        boxShadow: activa ? SOMBRA_TARJETA_HOVER : SOMBRA_TARJETA,
      }}
      className={`bg-white px-5 py-4 flex items-center justify-between gap-3 hover:-translate-y-0.5 ${TRANSICION_VIVA} ${
        activa ? "ring-2 ring-indigo-300" : ""
      } ${onClick ? "cursor-pointer" : ""}`}
    >
      <div className="min-w-0">
        <span className="text-[11px] uppercase tracking-[0.04em] text-slate-400 block">
          {etiqueta}
        </span>
        <span
          className={`text-base font-medium tabular-nums truncate block mt-0.5 ${estilo.valor}`}
        >
          {valor}
        </span>
      </div>

      <span
        className={`w-10 h-10 rounded-full ${estilo.badge} inline-flex items-center justify-center shrink-0`}
      >
        <Icono className="w-4 h-4" />
      </span>
    </div>
  );
}

function FilaFacturaFlotante({
  fac,
  seleccionada,
  onToggleSeleccion,
  menuAbierto,
  onToggleMenu,
  onVerDetalle,
  onAbrirCobro,
  onEditar,
  onPdf,
  onClonar,
  onRectificativa,
  onCopiarResumen,
  onEliminar,
}: {
  fac: FacturaRegistro;
  seleccionada: boolean;
  onToggleSeleccion: () => void;
  menuAbierto: boolean;
  onToggleMenu: () => void;
  onVerDetalle: () => void;
  onAbrirCobro: () => void;
  onEditar: () => void;
  onPdf: () => void;
  onClonar: () => void;
  onRectificativa: () => void;
  onCopiarResumen: () => void;
  onEliminar: () => void;
}) {
  const [flotando, setFlotando] = useState(false);
  const tema = obtenerTemaFila(fac.id);
  const elevado = flotando || menuAbierto || seleccionada;

  const estadoClass =
    fac.estado === "Cobrada"
      ? "bg-emerald-100 text-emerald-700"
      : fac.estado === "Parcial"
      ? "bg-sky-100 text-sky-700"
      : fac.estado === "Vencida" || fac.estado === "Impago"
      ? "bg-rose-100 text-rose-700"
      : "bg-amber-100 text-amber-800";

  return (
    <tr
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: elevado ? tema.hover : tema.reposo,
      }}
      className={`bg-gradient-to-r ${tema.brillo} ${TRANSICION_VIVA} ${
        elevado ? "-translate-y-0.5 scale-[1.003]" : "translate-y-0 scale-100"
      } ${seleccionada ? "ring-1 ring-indigo-300" : ""}`}
    >
      <td className="py-3 pl-4 pr-1 rounded-l-full whitespace-nowrap">
        <button
          type="button"
          onClick={onToggleSeleccion}
          title="Seleccionar factura"
          className="text-indigo-700 hover:scale-110 transition-transform cursor-pointer inline-flex items-center"
        >
          {seleccionada ? (
            <CheckSquare className="w-4 h-4 text-indigo-700" />
          ) : (
            <Square className="w-4 h-4 text-slate-300 hover:text-indigo-500" />
          )}
        </button>
      </td>
      <td
        onClick={onVerDetalle}
        className="py-3 px-3 font-medium text-slate-800 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
      >
        {fac.numero}
      </td>
      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
        {fac.fecha}
      </td>
      <td className="py-3 px-3 font-medium text-slate-800">
        {fac.cliente}
      </td>
      <td className="py-3 px-3 text-slate-600">
        <span className="inline-block px-3 py-0.5 rounded-full bg-indigo-100/80 text-[10px] font-medium text-indigo-700">
          {fac.categoria || "TRANSPORTES"}
        </span>
        {fac.obra ? ` · ${fac.obra}` : ""}
      </td>
      <td className="py-3 px-3 whitespace-nowrap">
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-medium ${estadoClass}`}
        >
          {fac.estado}
        </span>
      </td>
      <td className="py-3 px-3 text-right text-slate-600 whitespace-nowrap">
        {fmtEuro(fac.base_imponible)}
      </td>
      <td className="py-3 px-3 text-right font-medium text-slate-800 whitespace-nowrap">
        {fmtEuro(fac.total)}
      </td>
      <td className="py-3 px-3 text-right text-slate-600 whitespace-nowrap">
        {fmtEuro(fac.pendiente)}
      </td>
      <td className="py-3 pl-2 pr-4 rounded-r-full text-right relative whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCopiarResumen}
            title="Copiar resumen de factura"
            className={`w-7 h-7 rounded-full bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 ${TRANSICION_VIVA} cursor-pointer inline-flex items-center justify-center`}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onAbrirCobro}
            style={{ boxShadow: SOMBRA_BOTON }}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-200/80 hover:-translate-y-0.5 text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
          >
            <Wallet className="w-3 h-3" />
            <span>Cobrar</span>
          </button>
          <button
            type="button"
            onClick={onToggleMenu}
            style={{ boxShadow: SOMBRA_BOTON }}
            className={`px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
          >
            Opciones ▾
          </button>
        </div>

        {menuAbierto && (
          <div
            style={{
              borderRadius: "28px",
              boxShadow: SOMBRA_TARJETA_HOVER,
            }}
            className="absolute right-3 bottom-11 w-56 bg-white border border-slate-100 p-2 z-40 text-left space-y-0.5"
          >
            <button
              type="button"
              onClick={onVerDetalle}
              className="w-full px-3.5 py-2 rounded-full text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Ver detalle</span>
            </button>
            <button
              type="button"
              onClick={onEditar}
              className="w-full px-3.5 py-2 rounded-full text-xs text-slate-700 hover:bg-amber-50 hover:text-amber-800 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar factura</span>
            </button>
            <button
              type="button"
              onClick={onAbrirCobro}
              className="w-full px-3.5 py-2 rounded-full text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Añadir cobro</span>
            </button>
            <button
              type="button"
              onClick={onPdf}
              className="w-full px-3.5 py-2 rounded-full text-xs text-slate-700 hover:bg-sky-50 hover:text-sky-700 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar a PDF</span>
            </button>
            <button
              type="button"
              onClick={onClonar}
              className="w-full px-3.5 py-2 rounded-full text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Clonar</span>
            </button>
            <button
              type="button"
              onClick={onRectificativa}
              className="w-full px-3.5 py-2 rounded-full text-xs text-slate-700 hover:bg-amber-50 hover:text-amber-800 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <FileWarning className="w-3.5 h-3.5" />
              <span>Crear rectificativa</span>
            </button>
            <button
              type="button"
              onClick={onEliminar}
              className="w-full px-3.5 py-2 rounded-full text-xs text-rose-700 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Eliminar</span>
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

export default function FacturacionPage() {
  const [facturas, setFacturas] = useState<FacturaRegistro[]>([]);
  const [informesPendientes, setInformesPendientes] = useState<
    InformePendienteRef[]
  >([]);
  const [tarifasBD, setTarifasBD] = useState<TarifaBD[]>([]);
  const [clientesBD, setClientesBD] = useState<string[]>([]);

  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("todas");
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");
  const [filtroMes, setFiltroMes] = useState<string>("todos");

  const [campoOrden, setCampoOrden] = useState<CampoOrdenFactura>("fecha");
  const [ordenAsc, setOrdenAsc] = useState<boolean>(false);
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const [tamPagina, setTamPagina] = useState<number>(20);
  const [seleccionadas, setSeleccionadas] = useState<string[]>([]);

  const [menuAbiertoId, setMenuAbiertoId] = useState<string | null>(null);
  const [facturaDetalleId, setFacturaDetalleId] = useState<string | null>(null);

  const [vistaActiva, setVistaActiva] = useState<"listado" | "formulario">(
    "listado"
  );
  const [facturaEditandoId, setFacturaEditandoId] = useState<string | null>(
    null
  );

  const [facturaCobro, setFacturaCobro] = useState<FacturaRegistro | null>(
    null
  );
  const [importeCobroInput, setImporteCobroInput] = useState<string>("0");

  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [clienteInput, setClienteInput] = useState<string>("");
  const [codigoCliente, setCodigoCliente] = useState<string>("");
  const [direccionFacturacion, setDireccionFacturacion] = useState<string>(
    "07198 PALMA (Baleares) - España"
  );
  const [direccionEntrega, setDireccionEntrega] = useState<string>("");
  const [obraInput, setObraInput] = useState<string>("");
  const [numeroFactura, setNumeroFactura] = useState<string>("188-26");
  const [serieInput, setSerieInput] = useState<string>("-26");
  const [fechaEmision, setFechaEmision] = useState<string>("");
  const [fechaVencimiento, setFechaVencimiento] = useState<string>("");
  const [terminosPago, setTerminosPago] = useState<string>("Contado");
  const [categoriaIngreso, setCategoriaIngreso] =
    useState<string>("TRANSPORTES");
  const [tipoFactura, setTipoFactura] = useState<"NORMAL" | "PROFORMA">(
    "NORMAL"
  );
  const [etiquetasInput, setEtiquetasInput] = useState<string>("");
  const [notasInternas, setNotasInternas] = useState<string>("");
  const [notasCliente, setNotasCliente] = useState<string>("");
  const [formaPago, setFormaPago] = useState<string>(IBAN_LLABRES);
  const [estadoVenta, setEstadoVenta] = useState<EstadoFactura>("Pendiente");
  const [retencionIrpf, setRetencionIrpf] = useState<number>(0);
  const [recargoEquivalencia, setRecargoEquivalencia] =
    useState<boolean>(false);
  const [informesVinculados, setInformesVinculados] = useState<string[]>([]);
  const [lineas, setLineas] = useState<LineaFactura[]>([
    {
      id: "l-1",
      descripcion: "",
      cantidad: 1,
      unidad: "Horas",
      precio: 0,
      descuentoPct: 0,
      impuestoPct: 21,
    },
  ]);

  useEffect(() => {
    const hoy = fechaActualClienteISO();
    if (!hoy) return;
    setFechaEmision((prev) => prev || hoy);
    setFechaVencimiento((prev) => prev || hoy);
  }, []);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setAviso(null);
    const hoy = fechaActualClienteISO();

    const locales: FacturaRegistro[] = [];
    try {
      const raw =
        typeof window !== "undefined"
          ? localStorage.getItem(STORAGE_FACTURAS_KEY)
          : null;
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach((item: Record<string, unknown>, idx: number) => {
            const numsInf = Array.isArray(item.numeros_informes)
              ? item.numeros_informes.map(String)
              : [];
            const lineasRaw = Array.isArray(item.lineas)
              ? (item.lineas as LineaFactura[])
              : [
                  {
                    id: `loc-l-${idx}`,
                    descripcion: numsInf.length
                      ? `Trabajos de informes: ${numsInf.join(", ")}`
                      : `Factura ${String(item.numero || "")}`,
                    cantidad: 1,
                    unidad: "Unidades",
                    precio: Number(item.base_imponible || 0),
                    descuentoPct: 0,
                    impuestoPct: 21,
                  },
                ];
            const calc = calcularImportesLineas(lineasRaw, 0, false);
            const totalVal = Number(item.total ?? calc.total);
            const cobradoVal = Number(item.total_cobrado ?? 0);
            locales.push({
              id: String(item.id || `loc-${idx}`),
              numero: String(item.numero || `FAC-${188 + idx}-26`),
              serie: String(item.serie || "-26"),
              codigo_cliente: String(item.codigo_cliente || ""),
              cliente: String(item.cliente || "Cliente"),
              direccion_facturacion: String(
                item.direccion_facturacion || "07198 PALMA (Baleares) - España"
              ),
              direccion_entrega: String(item.direccion_entrega || ""),
              obra: String(item.obra || ""),
              categoria: String(item.categoria || "TRANSPORTES"),
              tipo_factura:
                item.tipo_factura === "PROFORMA" ? "PROFORMA" : "NORMAL",
              terminos_pago: String(item.terminos_pago || "Contado"),
              forma_pago: String(item.forma_pago || IBAN_LLABRES),
              fecha: String(item.fecha || hoy),
              fecha_vencimiento: String(
                item.fecha_vencimiento || item.fecha || hoy
              ),
              estado: normalizarEstadoFactura(item.estado),
              iva_porcentaje: Number(item.iva_porcentaje ?? 21),
              retencion_irpf: Number(item.retencion_irpf ?? 0),
              recargo_equivalencia: Boolean(item.recargo_equivalencia),
              base_imponible: Number(item.base_imponible ?? calc.base),
              impuestos_total: Number(item.impuestos_total ?? calc.impuestos),
              retencion_total: Number(item.retencion_total ?? calc.retencion),
              total: totalVal,
              total_cobrado: cobradoVal,
              pendiente: Number(
                item.pendiente ?? Math.max(0, totalVal - cobradoVal)
              ),
              etiquetas: String(item.etiquetas || ""),
              notas_internas: String(item.notas_internas || ""),
              notas_cliente: String(item.notas_cliente || ""),
              numeros_informes: numsInf,
              lineas: lineasRaw,
            });
          });
        }
      }
    } catch {
      // ignorar error localStorage
    }

    if (!supabase) {
      setFacturas(locales);
      setCargando(false);
      return;
    }

    const resClientes = await supabase.from("clientes").select("nombre");
    if (!resClientes.error && Array.isArray(resClientes.data)) {
      setClientesBD(
        Array.from(
          new Set(
            resClientes.data
              .map((r) =>
                String((r as Record<string, unknown>).nombre || "").trim()
              )
              .filter(Boolean)
          )
        )
      );
    }

    const resPrecios = await supabase.from("precios").select("*");
    if (!resPrecios.error && Array.isArray(resPrecios.data)) {
      setTarifasBD(
        resPrecios.data.map((r) => {
          const obj = r as Record<string, unknown>;
          return {
            concepto: String(
              obj.concepto || obj.nombre || obj.servicio || ""
            ),
            unidad: String(obj.unidad || "Horas"),
            precio: Number(obj.precio ?? obj.tarifa ?? obj.importe ?? 0) || 0,
          };
        })
      );
    }

    const resInformes = await supabase.from("informes_diarios").select("*");
    if (!resInformes.error && Array.isArray(resInformes.data)) {
      setInformesPendientes(
        resInformes.data.map((r, idx) => {
          const obj = r as Record<string, unknown>;
          return {
            id: String(obj.id || `inf-${idx}`),
            numero: String(obj.numero || `ID-${idx + 1}`),
            obra: String(obj.obra || ""),
            cliente: String(obj.cliente || ""),
            operario: String(obj.operario || ""),
            fecha: String(obj.fecha || ""),
            horas: Number(obj.horas ?? 0) || 0,
            trabajo_realizado: String(obj.trabajo_realizado || ""),
          };
        })
      );
    }

    const resFac = await supabase
      .from("facturas")
      .select("*")
      .order("created_at", { ascending: false });

    const combinadas: FacturaRegistro[] = [...locales];
    if (!resFac.error && Array.isArray(resFac.data)) {
      for (const row of resFac.data) {
        const obj = row as Record<string, unknown>;
        const num = String(obj.numero || "");
        if (combinadas.some((f) => f.numero === num && num)) continue;
        const numsInf = Array.isArray(obj.numeros_informes)
          ? obj.numeros_informes.map(String)
          : [];
        const lineasRaw: LineaFactura[] =
          Array.isArray(obj.lineas) && obj.lineas.length > 0
            ? (obj.lineas as LineaFactura[])
            : [
                {
                  id: `db-l-${String(obj.id || Math.random())}`,
                  descripcion: numsInf.length
                    ? `Informes diarios: ${numsInf.join(", ")}`
                    : String(obj.obra || obj.cliente || "Factura"),
                  cantidad: 1,
                  unidad: "Unidades",
                  precio: Number(obj.base_imponible ?? obj.total ?? 0),
                  descuentoPct: 0,
                  impuestoPct: Number(obj.iva_porcentaje ?? 21),
                },
              ];
        const calc = calcularImportesLineas(
          lineasRaw,
          Number(obj.retencion_irpf ?? 0),
          Boolean(obj.recargo_equivalencia)
        );
        const totalVal = Number(obj.total ?? calc.total);
        const cobradoVal = Number(obj.total_cobrado ?? 0);
        combinadas.push({
          id: String(obj.id || `db-${Math.random()}`),
          numero: num || "FAC-001-26",
          serie: String(obj.serie || "-26"),
          codigo_cliente: String(obj.codigo_cliente || ""),
          cliente: String(obj.cliente || "Cliente"),
          direccion_facturacion: String(
            obj.direccion_facturacion || "07198 PALMA (Baleares) - España"
          ),
          direccion_entrega: String(obj.direccion_entrega || ""),
          obra: String(obj.obra || ""),
          categoria: String(obj.categoria || "TRANSPORTES"),
          tipo_factura:
            obj.tipo_factura === "PROFORMA" ? "PROFORMA" : "NORMAL",
          terminos_pago: String(obj.terminos_pago || "Contado"),
          forma_pago: String(obj.forma_pago || IBAN_LLABRES),
          fecha: String(obj.fecha || hoy),
          fecha_vencimiento: String(
            obj.fecha_vencimiento || obj.fecha || hoy
          ),
          estado: normalizarEstadoFactura(obj.estado),
          iva_porcentaje: Number(obj.iva_porcentaje ?? 21),
          retencion_irpf: Number(obj.retencion_irpf ?? 0),
          recargo_equivalencia: Boolean(obj.recargo_equivalencia),
          base_imponible: Number(obj.base_imponible ?? calc.base),
          impuestos_total: Number(obj.impuestos_total ?? calc.impuestos),
          retencion_total: Number(obj.retencion_total ?? calc.retencion),
          total: totalVal,
          total_cobrado: cobradoVal,
          pendiente: Number(
            obj.pendiente ?? Math.max(0, totalVal - cobradoVal)
          ),
          etiquetas: String(obj.etiquetas || ""),
          notas_internas: String(obj.notas_internas || ""),
          notas_cliente: String(obj.notas_cliente || ""),
          numeros_informes: numsInf,
          lineas: lineasRaw,
        });
      }
    }

    setFacturas(combinadas);
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  const categoriasDisponibles = useMemo(() => {
    const setCats = new Set<string>(["TRANSPORTES"]);
    facturas.forEach((f) => {
      if (f.categoria?.trim()) setCats.add(f.categoria.trim());
    });
    return Array.from(setCats).sort((a, b) => a.localeCompare(b, "es"));
  }, [facturas]);

  const mesesDisponibles = useMemo(() => {
    const setMeses = new Set<string>();
    facturas.forEach((f) => {
      if (f.fecha && f.fecha.length >= 7) {
        setMeses.add(f.fecha.slice(0, 7));
      }
    });
    return Array.from(setMeses).sort((a, b) => b.localeCompare(a));
  }, [facturas]);

  const calculosFormulario = useMemo(
    () => calcularImportesLineas(lineas, retencionIrpf, recargoEquivalencia),
    [lineas, retencionIrpf, recargoEquivalencia]
  );

  const facturasFiltradas = useMemo(() => {
    const baseLista = facturas.filter((f) => {
      const okEstado =
        filtroEstado === "todos" ||
        f.estado.toLowerCase() === filtroEstado.toLowerCase();
      const okCat =
        filtroCategoria === "todas" || f.categoria === filtroCategoria;
      const okTipo = filtroTipo === "todos" || f.tipo_factura === filtroTipo;
      const okMes = filtroMes === "todos" || f.fecha.startsWith(filtroMes);
      const q = busqueda.trim().toLowerCase();
      const okQ =
        !q ||
        f.numero.toLowerCase().includes(q) ||
        f.cliente.toLowerCase().includes(q) ||
        f.obra.toLowerCase().includes(q) ||
        f.categoria.toLowerCase().includes(q) ||
        f.etiquetas.toLowerCase().includes(q) ||
        f.notas_cliente.toLowerCase().includes(q);
      return okEstado && okCat && okTipo && okMes && okQ;
    });

    return [...baseLista].sort((a, b) => {
      let cmp = 0;
      if (campoOrden === "numero") {
        cmp = a.numero.localeCompare(b.numero, "es", { numeric: true });
      } else if (campoOrden === "fecha") {
        cmp = a.fecha.localeCompare(b.fecha);
      } else if (campoOrden === "cliente") {
        cmp = a.cliente.localeCompare(b.cliente, "es");
      } else if (campoOrden === "total") {
        cmp = (a.total || 0) - (b.total || 0);
      } else if (campoOrden === "pendiente") {
        cmp = (a.pendiente || 0) - (b.pendiente || 0);
      }
      return ordenAsc ? cmp : -cmp;
    });
  }, [
    facturas,
    filtroEstado,
    filtroCategoria,
    filtroTipo,
    filtroMes,
    busqueda,
    campoOrden,
    ordenAsc,
  ]);

  useEffect(() => {
    setPaginaActual(1);
  }, [filtroEstado, filtroCategoria, filtroTipo, filtroMes, busqueda, tamPagina]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(facturasFiltradas.length / tamPagina)
  );
  const paginaSegura = Math.min(paginaActual, totalPaginas);

  const facturasPaginadas = useMemo(() => {
    const inicio = (paginaSegura - 1) * tamPagina;
    return facturasFiltradas.slice(inicio, inicio + tamPagina);
  }, [facturasFiltradas, paginaSegura, tamPagina]);

  const resumenTotales = useMemo(() => {
    const base = facturasFiltradas.reduce(
      (acc, f) => acc + (f.base_imponible || 0),
      0
    );
    const total = facturasFiltradas.reduce((acc, f) => acc + (f.total || 0), 0);
    const pendiente = facturasFiltradas.reduce(
      (acc, f) => acc + (f.pendiente || 0),
      0
    );
    const cobrado = facturasFiltradas.reduce(
      (acc, f) => acc + (f.total_cobrado || 0),
      0
    );
    return {
      base: Number(base.toFixed(2)),
      total: Number(total.toFixed(2)),
      pendiente: Number(pendiente.toFixed(2)),
      cobrado: Number(cobrado.toFixed(2)),
    };
  }, [facturasFiltradas]);

  const hayFiltrosActivos =
    filtroEstado !== "todos" ||
    filtroCategoria !== "todas" ||
    filtroTipo !== "todos" ||
    filtroMes !== "todos" ||
    busqueda.trim() !== "";

  const limpiarFiltros = () => {
    setFiltroEstado("todos");
    setFiltroCategoria("todas");
    setFiltroTipo("todos");
    setFiltroMes("todos");
    setBusqueda("");
  };

  const alternarOrden = (campo: CampoOrdenFactura) => {
    if (campoOrden === campo) {
      setOrdenAsc((prev) => !prev);
    } else {
      setCampoOrden(campo);
      setOrdenAsc(campo === "cliente" || campo === "numero");
    }
  };

  const todosPaginaMarcados =
    facturasPaginadas.length > 0 &&
    facturasPaginadas.every((f) => seleccionadas.includes(f.id));

  const toggleSeleccionPagina = () => {
    if (todosPaginaMarcados) {
      const idsPagina = new Set(facturasPaginadas.map((f) => f.id));
      setSeleccionadas((prev) => prev.filter((id) => !idsPagina.has(id)));
    } else {
      const union = new Set([
        ...seleccionadas,
        ...facturasPaginadas.map((f) => f.id),
      ]);
      setSeleccionadas(Array.from(union));
    }
  };

  const handleMarcarSeleccionadasCobradas = async () => {
    if (seleccionadas.length === 0 || guardando) return;
    setGuardando(true);
    setAviso(null);
    try {
      const objetivos = facturas.filter((f) => seleccionadas.includes(f.id));
      if (supabase) {
        for (const f of objetivos) {
          await supabase
            .from("facturas")
            .update({
              estado: "Cobrada",
              total_cobrado: f.total,
              pendiente: 0,
            })
            .eq("id", f.id);
        }
      }
      setFacturas((prev) =>
        prev.map((f) =>
          seleccionadas.includes(f.id)
            ? {
                ...f,
                estado: "Cobrada",
                total_cobrado: f.total,
                pendiente: 0,
              }
            : f
        )
      );
      setAviso({
        tipo: "ok",
        texto: `Se marcaron ${objetivos.length} factura(s) como Cobrada.`,
      });
      setSeleccionadas([]);
    } finally {
      setGuardando(false);
    }
  };

  const facturaDetalle = useMemo(
    () => facturas.find((f) => f.id === facturaDetalleId) || null,
    [facturas, facturaDetalleId]
  );

  const cargarEnFormulario = (
    fac?: FacturaRegistro,
    modoEdicion = false,
    prefijoNumero = ""
  ) => {
    const hoy = fechaActualClienteISO();
    setMenuAbiertoId(null);
    setFacturaDetalleId(null);

    if (fac) {
      setFacturaEditandoId(modoEdicion ? fac.id : null);
      setClienteInput(fac.cliente);
      setCodigoCliente(fac.codigo_cliente);
      setDireccionFacturacion(fac.direccion_facturacion);
      setDireccionEntrega(fac.direccion_entrega);
      setObraInput(fac.obra);
      setNumeroFactura(
        modoEdicion
          ? fac.numero
          : `${prefijoNumero}${188 + facturas.length}-26`
      );
      setSerieInput(fac.serie || "-26");
      setFechaEmision(modoEdicion ? fac.fecha : hoy);
      setFechaVencimiento(modoEdicion ? fac.fecha_vencimiento : hoy);
      setTerminosPago(fac.terminos_pago || "Contado");
      setCategoriaIngreso(fac.categoria || "TRANSPORTES");
      setTipoFactura(fac.tipo_factura || "NORMAL");
      setEtiquetasInput(fac.etiquetas || "");
      setNotasInternas(fac.notas_internas || "");
      setNotasCliente(fac.notas_cliente || "");
      setFormaPago(fac.forma_pago || IBAN_LLABRES);
      setEstadoVenta(modoEdicion ? fac.estado : "Pendiente");
      setRetencionIrpf(fac.retencion_irpf || 0);
      setRecargoEquivalencia(Boolean(fac.recargo_equivalencia));
      setInformesVinculados(fac.numeros_informes || []);
      setLineas(
        fac.lineas.length > 0
          ? fac.lineas.map((l, idx) => ({
              ...l,
              id: l.id || `l-${idx}-${Date.now()}`,
            }))
          : [
              {
                id: "l-1",
                descripcion: "",
                cantidad: 1,
                unidad: "Horas",
                precio: 0,
                descuentoPct: 0,
                impuestoPct: 21,
              },
            ]
      );
    } else {
      setFacturaEditandoId(null);
      setClienteInput("");
      setCodigoCliente("");
      setDireccionFacturacion("07198 PALMA (Baleares) - España");
      setDireccionEntrega("");
      setObraInput("");
      setNumeroFactura(`${prefijoNumero}${188 + facturas.length}-26`);
      setSerieInput("-26");
      setFechaEmision(hoy);
      setFechaVencimiento(hoy);
      setTerminosPago("Contado");
      setCategoriaIngreso("TRANSPORTES");
      setTipoFactura("NORMAL");
      setEtiquetasInput("");
      setNotasInternas("");
      setNotasCliente("");
      setFormaPago(IBAN_LLABRES);
      setEstadoVenta("Pendiente");
      setRetencionIrpf(0);
      setRecargoEquivalencia(false);
      setInformesVinculados([]);
      setLineas([
        {
          id: "l-1",
          descripcion: "",
          cantidad: 1,
          unidad: "Horas",
          precio: 0,
          descuentoPct: 0,
          impuestoPct: 21,
        },
      ]);
    }

    setVistaActiva("formulario");
  };

  const importarInformeEnLineas = (inf: InformePendienteRef) => {
    if (!clienteInput.trim() && inf.cliente) setClienteInput(inf.cliente);
    if (!obraInput.trim() && inf.obra) {
      setObraInput(inf.obra);
      setDireccionEntrega(inf.obra);
    }
    setInformesVinculados((prev) =>
      prev.includes(inf.numero) ? prev : [...prev, inf.numero]
    );
    const tarifaMatch = tarifasBD.find((t) =>
      inf.trabajo_realizado.toLowerCase().includes(t.concepto.toLowerCase())
    );
    setLineas((prev) => {
      const limpias = prev.filter(
        (l) => l.descripcion.trim() !== "" || Number(l.precio) > 0
      );
      return [
        ...limpias,
        {
          id: `inf-l-${inf.id}-${Date.now()}`,
          descripcion: `${
            inf.trabajo_realizado || "Trabajo en obra"
          } · ${inf.fecha} INFORME Nº ${inf.numero}`,
          cantidad: inf.horas > 0 ? inf.horas : 1,
          unidad: tarifaMatch?.unidad || "Horas",
          precio: tarifaMatch?.precio ?? 0,
          descuentoPct: 0,
          impuestoPct: 21,
        },
      ];
    });
  };

  const handleGuardarFactura = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteInput.trim() || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const calc = calculosFormulario;
    const previa = facturaEditandoId
      ? facturas.find((f) => f.id === facturaEditandoId)
      : null;

    let cobradoVal = previa?.total_cobrado ?? 0;
    if (estadoVenta === "Cobrada") {
      cobradoVal = calc.total;
    } else if (cobradoVal > calc.total) {
      cobradoVal = calc.total;
    }

    const pendienteVal = Math.max(
      0,
      Number((calc.total - cobradoVal).toFixed(2))
    );

    const payload: FacturaRegistro = {
      id:
        facturaEditandoId ||
        `fac-${numeroFactura.trim() || facturas.length + 1}`,
      numero: numeroFactura.trim() || `${188 + facturas.length}-26`,
      serie: serieInput.trim() || "-26",
      codigo_cliente: codigoCliente.trim(),
      cliente: clienteInput.trim(),
      direccion_facturacion: direccionFacturacion.trim(),
      direccion_entrega: direccionEntrega.trim(),
      obra: obraInput.trim(),
      categoria: categoriaIngreso.trim() || "TRANSPORTES",
      tipo_factura: tipoFactura,
      terminos_pago: terminosPago,
      forma_pago: formaPago,
      fecha: fechaEmision || hoy,
      fecha_vencimiento: fechaVencimiento || fechaEmision || hoy,
      estado: estadoVenta,
      iva_porcentaje: lineas[0]?.impuestoPct ?? 21,
      retencion_irpf: retencionIrpf,
      recargo_equivalencia: recargoEquivalencia,
      base_imponible: calc.base,
      impuestos_total: calc.impuestos,
      retencion_total: calc.retencion,
      total: calc.total,
      total_cobrado: Number(cobradoVal.toFixed(2)),
      pendiente: pendienteVal,
      etiquetas: etiquetasInput.trim(),
      notas_internas: notasInternas.trim(),
      notas_cliente: notasCliente.trim(),
      numeros_informes: informesVinculados,
      lineas,
    };

    try {
      if (supabase) {
        if (facturaEditandoId) {
          const { error } = await supabase
            .from("facturas")
            .update({
              numero: payload.numero,
              serie: payload.serie,
              codigo_cliente: payload.codigo_cliente,
              cliente: payload.cliente,
              direccion_facturacion: payload.direccion_facturacion,
              direccion_entrega: payload.direccion_entrega,
              obra: payload.obra,
              categoria: payload.categoria,
              tipo_factura: payload.tipo_factura,
              terminos_pago: payload.terminos_pago,
              forma_pago: payload.forma_pago,
              fecha: payload.fecha,
              fecha_vencimiento: payload.fecha_vencimiento,
              estado: payload.estado,
              iva_porcentaje: payload.iva_porcentaje,
              retencion_irpf: payload.retencion_irpf,
              recargo_equivalencia: payload.recargo_equivalencia,
              base_imponible: payload.base_imponible,
              impuestos_total: payload.impuestos_total,
              retencion_total: payload.retencion_total,
              total: payload.total,
              total_cobrado: payload.total_cobrado,
              pendiente: payload.pendiente,
              etiquetas: payload.etiquetas,
              notas_internas: payload.notas_internas,
              notas_cliente: payload.notas_cliente,
              numeros_informes: payload.numeros_informes,
              lineas: payload.lineas,
            })
            .eq("id", facturaEditandoId);
          if (error) {
            setAviso({
              tipo: "error",
              texto: `No se pudo actualizar en Supabase: ${error.message}`,
            });
            return;
          }
        } else {
          const { error } = await supabase.from("facturas").insert({
            numero: payload.numero,
            serie: payload.serie,
            codigo_cliente: payload.codigo_cliente,
            cliente: payload.cliente,
            direccion_facturacion: payload.direccion_facturacion,
            direccion_entrega: payload.direccion_entrega,
            obra: payload.obra,
            categoria: payload.categoria,
            tipo_factura: payload.tipo_factura,
            terminos_pago: payload.terminos_pago,
            forma_pago: payload.forma_pago,
            fecha: payload.fecha,
            fecha_vencimiento: payload.fecha_vencimiento,
            estado: payload.estado,
            iva_porcentaje: payload.iva_porcentaje,
            retencion_irpf: payload.retencion_irpf,
            recargo_equivalencia: payload.recargo_equivalencia,
            base_imponible: payload.base_imponible,
            impuestos_total: payload.impuestos_total,
            retencion_total: payload.retencion_total,
            total: payload.total,
            total_cobrado: payload.total_cobrado,
            pendiente: payload.pendiente,
            etiquetas: payload.etiquetas,
            notas_internas: payload.notas_internas,
            notas_cliente: payload.notas_cliente,
            numeros_informes: payload.numeros_informes,
            lineas: payload.lineas,
          });
          if (error) {
            setAviso({
              tipo: "error",
              texto: `No se pudo guardar en Supabase: ${error.message}`,
            });
            return;
          }
        }
      }

      setFacturas((prev) => {
        if (facturaEditandoId) {
          return prev.map((f) => (f.id === facturaEditandoId ? payload : f));
        }
        return [payload, ...prev];
      });
      setVistaActiva("listado");
      setFacturaEditandoId(null);
      setAviso({
        tipo: "ok",
        texto: facturaEditandoId
          ? `Factura ${payload.numero} actualizada correctamente.`
          : `Factura ${payload.numero} guardada correctamente.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleConfirmarCobro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facturaCobro || guardando) return;
    const monto = Number(importeCobroInput) || 0;
    if (monto <= 0) return;

    setGuardando(true);
    setAviso(null);
    try {
      const nuevoCobrado = Number(
        Math.min(
          facturaCobro.total,
          (facturaCobro.total_cobrado || 0) + monto
        ).toFixed(2)
      );
      const nuevoPendiente = Math.max(
        0,
        Number((facturaCobro.total - nuevoCobrado).toFixed(2))
      );
      const nuevoEstado: EstadoFactura =
        nuevoPendiente === 0 ? "Cobrada" : "Parcial";

      if (supabase) {
        const { error } = await supabase
          .from("facturas")
          .update({
            total_cobrado: nuevoCobrado,
            pendiente: nuevoPendiente,
            estado: nuevoEstado,
          })
          .eq("id", facturaCobro.id);
        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo registrar el cobro: ${error.message}`,
          });
          return;
        }
      }

      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaCobro.id
            ? {
                ...f,
                total_cobrado: nuevoCobrado,
                pendiente: nuevoPendiente,
                estado: nuevoEstado,
              }
            : f
        )
      );
      setFacturaCobro(null);
      setAviso({
        tipo: "ok",
        texto: `Cobro de ${fmtEuro(monto)} registrado en factura ${
          facturaCobro.numero
        }.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarFactura = async (id: string) => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (supabase) {
        await supabase.from("facturas").delete().eq("id", id);
      }
      setFacturas((prev) => prev.filter((f) => f.id !== id));
      setSeleccionadas((prev) => prev.filter((x) => x !== id));
      if (facturaDetalleId === id) setFacturaDetalleId(null);
      setMenuAbiertoId(null);
      setAviso({ tipo: "ok", texto: "Factura eliminada." });
    } finally {
      setGuardando(false);
    }
  };

  const handleCopiarResumen = async (fac: FacturaRegistro) => {
    const texto = `Factura ${fac.numero} · ${fac.cliente}${
      fac.obra ? ` · ${fac.obra}` : ""
    } · Fecha ${fac.fecha} · Estado ${fac.estado} · Total ${fmtEuro(
      fac.total
    )} · Pendiente ${fmtEuro(fac.pendiente)}`;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(texto);
        setAviso({
          tipo: "ok",
          texto: `Resumen de factura ${fac.numero} copiado al portapapeles.`,
        });
      }
    } catch {
      setAviso({
        tipo: "error",
        texto: "No se pudo copiar el resumen al portapapeles.",
      });
    }
  };

  const listaParaExportar = useMemo(() => {
    if (seleccionadas.length > 0) {
      return facturasFiltradas.filter((f) => seleccionadas.includes(f.id));
    }
    return facturasFiltradas;
  }, [facturasFiltradas, seleccionadas]);

  return (
    <ModuloShell
      titulo="Facturación"
      descripcion="Gestión de facturas estilo Billage, edición completa, cobros parciales/totales, informes diarios y PDF con LOGO.png."
    >
      <div className={`${plusJakarta.className} font-normal space-y-5`}>
        {aviso && (
          <div
            style={{
              borderRadius: "24px",
              boxShadow: SOMBRA_TARJETA,
            }}
            className={`flex items-center gap-2 px-5 py-3.5 text-xs font-medium ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800"
                : aviso.tipo === "info"
                ? "bg-indigo-50 text-indigo-800"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            {aviso.tipo === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{aviso.texto}</span>
          </div>
        )}

        {vistaActiva === "formulario" ? (
          <div className="space-y-5">
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-wrap items-center justify-between gap-3 bg-white p-4"
            >
              <button
                type="button"
                onClick={() => {
                  setVistaActiva("listado");
                  setFacturaEditandoId(null);
                }}
                style={{ boxShadow: SOMBRA_BOTON }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 border border-slate-200/80 hover:bg-indigo-50 hover:text-indigo-800 hover:-translate-y-0.5 text-xs font-medium text-slate-800 ${TRANSICION_VIVA} cursor-pointer`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado de facturas</span>
              </button>

              <div className="flex items-center gap-2.5 pr-2">
                <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </span>
                <span className="text-xs font-medium text-slate-800">
                  {facturaEditandoId
                    ? `Editando factura ${numeroFactura}`
                    : "Nueva factura (estilo Billage)"}
                </span>
              </div>
            </div>

            {informesPendientes.length > 0 && (
              <div
                style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
                className="bg-white p-5 space-y-2.5"
              >
                <p className="text-[11px] font-medium uppercase text-sky-800 pl-1">
                  Importar líneas desde Informes diarios
                </p>
                <div className="flex flex-wrap gap-2">
                  {informesPendientes.slice(0, 10).map((inf) => (
                    <button
                      key={inf.id}
                      type="button"
                      onClick={() => importarInformeEnLineas(inf)}
                      style={{ boxShadow: SOMBRA_BOTON }}
                      className={`px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200/70 text-xs font-medium text-slate-700 hover:bg-sky-100 hover:-translate-y-0.5 ${TRANSICION_VIVA} cursor-pointer`}
                    >
                      + {inf.numero} · {inf.cliente || "Sin cliente"} (
                      {inf.horas}h)
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                void handleGuardarFactura(e);
              }}
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="bg-white p-6 sm:p-7 space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    list="lista-clientes-fac"
                    placeholder="Escribe o selecciona el cliente"
                    value={clienteInput}
                    onChange={(e) => setClienteInput(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-indigo-700 pl-2">
                    Nº Factura *
                  </label>
                  <input
                    type="text"
                    required
                    value={numeroFactura}
                    onChange={(e) => setNumeroFactura(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-sky-700 pl-2">
                    Serie
                  </label>
                  <input
                    type="text"
                    value={serieInput}
                    onChange={(e) => setSerieInput(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaEmision}
                    onChange={(e) => setFechaEmision(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Fecha vencimiento
                  </label>
                  <input
                    type="date"
                    value={fechaVencimiento}
                    onChange={(e) => setFechaVencimiento(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-emerald-700 pl-2">
                    Términos de pago *
                  </label>
                  <select
                    value={terminosPago}
                    onChange={(e) => setTerminosPago(e.target.value)}
                    className={`${INPUT_REDONDEADO} cursor-pointer`}
                  >
                    <option value="Contado">Contado</option>
                    <option value="30 días">30 días</option>
                    <option value="60 días">60 días</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-indigo-700 pl-2">
                    Cat. de ingresos
                  </label>
                  <input
                    type="text"
                    value={categoriaIngreso}
                    onChange={(e) => setCategoriaIngreso(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Dirección de facturación
                  </label>
                  <input
                    type="text"
                    value={direccionFacturacion}
                    onChange={(e) => setDireccionFacturacion(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Dirección de entrega / Obra
                  </label>
                  <input
                    type="text"
                    placeholder="Obra o dirección de entrega"
                    value={obraInput || direccionEntrega}
                    onChange={(e) => {
                      setObraInput(e.target.value);
                      setDireccionEntrega(e.target.value);
                    }}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Tipo de factura
                  </label>
                  <div className="flex gap-1.5 bg-slate-100 p-1 rounded-full border border-slate-200/80">
                    {(["NORMAL", "PROFORMA"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTipoFactura(t)}
                        style={
                          tipoFactura === t
                            ? { boxShadow: SOMBRA_BOTON }
                            : undefined
                        }
                        className={`flex-1 py-2 rounded-full text-xs font-medium ${TRANSICION_VIVA} cursor-pointer ${
                          tipoFactura === t
                            ? "bg-indigo-100 text-indigo-700"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-rose-700 pl-2">
                    Etiquetas
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Obra, Camión..."
                    value={etiquetasInput}
                    onChange={(e) => setEtiquetasInput(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-xs font-medium uppercase text-slate-500">
                    Detalles de la factura
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setLineas((prev) => [
                        ...prev,
                        {
                          id: `l-${prev.length + 1}-${Date.now()}`,
                          descripcion: "",
                          cantidad: 1,
                          unidad: "Horas",
                          precio: 0,
                          descuentoPct: 0,
                          impuestoPct: 21,
                        },
                      ])
                    }
                    style={{ boxShadow: SOMBRA_BOTON }}
                    className={`px-3.5 py-1.5 rounded-full bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-xs font-medium text-indigo-700 ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    + Añadir otra línea
                  </button>
                </div>

                {lineas.map((l) => {
                  const neto =
                    (Number(l.cantidad) || 0) *
                    (Number(l.precio) || 0) *
                    (1 - (Number(l.descuentoPct) || 0) / 100);
                  const impLinea =
                    neto * (1 + (Number(l.impuestoPct) || 0) / 100);
                  return (
                    <div
                      key={l.id}
                      style={{ borderRadius: "24px", boxShadow: SOMBRA_TARJETA }}
                      className="grid grid-cols-12 gap-2 items-center bg-slate-50/90 border border-slate-200/70 p-3"
                    >
                      <input
                        type="text"
                        placeholder="Descripción del concepto o trabajo"
                        value={l.descripcion}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? { ...item, descripcion: e.target.value }
                                : item
                            )
                          )
                        }
                        className={`col-span-12 sm:col-span-4 ${INPUT_LINEA}`}
                      />
                      <input
                        type="number"
                        step="0.5"
                        placeholder="Cant."
                        value={l.cantidad}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? {
                                    ...item,
                                    cantidad: Number(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className={`col-span-3 sm:col-span-1 ${INPUT_LINEA}`}
                      />
                      <input
                        type="text"
                        placeholder="Unidad"
                        value={l.unidad}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? { ...item, unidad: e.target.value }
                                : item
                            )
                          )
                        }
                        className={`col-span-4 sm:col-span-2 ${INPUT_LINEA}`}
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Precio"
                        value={l.precio}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? {
                                    ...item,
                                    precio: Number(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className={`col-span-5 sm:col-span-2 ${INPUT_LINEA}`}
                      />
                      <input
                        type="number"
                        step="1"
                        placeholder="IVA %"
                        value={l.impuestoPct}
                        onChange={(e) =>
                          setLineas((prev) =>
                            prev.map((item) =>
                              item.id === l.id
                                ? {
                                    ...item,
                                    impuestoPct: Number(e.target.value) || 0,
                                  }
                                : item
                            )
                          )
                        }
                        className={`col-span-4 sm:col-span-1 ${INPUT_LINEA}`}
                      />
                      <div className="col-span-6 sm:col-span-1 text-right text-xs font-medium text-slate-800 tabular-nums">
                        {fmtEuro(impLinea)}
                      </div>
                      <div className="col-span-2 sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setLineas((prev) =>
                              prev.length > 1
                                ? prev.filter((item) => item.id !== l.id)
                                : prev
                            )
                          }
                          title="Borrar línea"
                          className={`w-8 h-8 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200/80 hover:-translate-y-0.5 ${TRANSICION_VIVA} cursor-pointer inline-flex items-center justify-center`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 tabular-nums">
                  <div
                    style={{ borderRadius: "24px", boxShadow: SOMBRA_TARJETA }}
                    className="bg-white p-4"
                  >
                    <p className="text-[11px] text-slate-500">Base imponible</p>
                    <p className="text-sm font-medium text-slate-800 mt-0.5">
                      {fmtNum(calculosFormulario.base)}
                    </p>
                  </div>
                  <div
                    style={{ borderRadius: "24px", boxShadow: SOMBRA_TARJETA }}
                    className="bg-white p-4"
                  >
                    <p className="text-[11px] text-slate-500">Impuestos</p>
                    <p className="text-sm font-medium text-slate-800 mt-0.5">
                      {fmtNum(calculosFormulario.impuestos)}
                    </p>
                  </div>
                  <div
                    style={{ borderRadius: "24px", boxShadow: SOMBRA_TARJETA }}
                    className="bg-white p-4"
                  >
                    <p className="text-[11px] text-slate-500">Retención</p>
                    <p className="text-sm font-medium text-slate-800 mt-0.5">
                      {fmtNum(calculosFormulario.retencion)}
                    </p>
                  </div>
                  <div
                    style={{ borderRadius: "24px", boxShadow: SOMBRA_TARJETA }}
                    className="bg-emerald-50/90 p-4 text-emerald-950"
                  >
                    <p className="text-[11px] text-emerald-700 font-medium">
                      Total
                    </p>
                    <p className="text-sm font-medium mt-0.5">
                      {fmtNum(calculosFormulario.total)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Notas internas
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Observaciones internas (no salen en el PDF)"
                    value={notasInternas}
                    onChange={(e) => setNotasInternas(e.target.value)}
                    style={{ borderRadius: "24px" }}
                    className={`w-full text-[13px] font-normal px-4 py-3 bg-slate-100/85 border border-slate-200/90 hover:bg-white focus:bg-white text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA}`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Notas para el cliente / Observaciones
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ej. OBRA: C/ FALGUERA 16"
                    value={notasCliente}
                    onChange={(e) => setNotasCliente(e.target.value)}
                    style={{ borderRadius: "24px" }}
                    className={`w-full text-[13px] font-normal px-4 py-3 bg-slate-100/85 border border-slate-200/90 hover:bg-white focus:bg-white text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Forma de pago *
                  </label>
                  <input
                    type="text"
                    value={formaPago}
                    onChange={(e) => setFormaPago(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-indigo-700 pl-2">
                    Estado *
                  </label>
                  <select
                    value={estadoVenta}
                    onChange={(e) =>
                      setEstadoVenta(e.target.value as EstadoFactura)
                    }
                    className={`${INPUT_REDONDEADO} cursor-pointer`}
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Cobrada">Cobrada</option>
                    <option value="Parcial">Parcial</option>
                    <option value="Vencida">Vencida</option>
                    <option value="Impago">Impago</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-rose-700 pl-2">
                    Retención IRPF (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={retencionIrpf}
                    onChange={(e) =>
                      setRetencionIrpf(Number(e.target.value) || 0)
                    }
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="flex items-end pb-2 pl-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recargoEquivalencia}
                      onChange={(e) => setRecargoEquivalencia(e.target.checked)}
                      className="rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>Recargo equivalencia</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setVistaActiva("listado");
                    setFacturaEditandoId(null);
                  }}
                  className={`px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-200/80 hover:bg-slate-200 hover:-translate-y-0.5 rounded-full ${TRANSICION_VIVA} cursor-pointer`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-2 px-6 py-2.5 text-xs font-medium text-indigo-900 bg-indigo-100 border border-indigo-200/80 hover:bg-indigo-200/90 hover:-translate-y-0.5 disabled:opacity-60 rounded-full ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Save className="w-4 h-4" />
                  <span>{guardando ? "Guardando..." : "Guardar datos"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : facturaDetalle ? (
          <div className="space-y-5">
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-wrap items-center justify-between gap-3 bg-white p-4"
            >
              <button
                type="button"
                onClick={() => setFacturaDetalleId(null)}
                style={{ boxShadow: SOMBRA_BOTON }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 border border-slate-200/80 hover:bg-indigo-50 hover:text-indigo-800 hover:-translate-y-0.5 text-xs font-medium text-slate-800 ${TRANSICION_VIVA} cursor-pointer`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a facturas</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => cargarEnFormulario(facturaDetalle, true)}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-100 hover:bg-amber-200/80 hover:-translate-y-0.5 text-xs font-medium text-amber-800 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Pencil className="w-4 h-4" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void generarPdfFactura(facturaDetalle);
                  }}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-indigo-700 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar a PDF</span>
                </button>
              </div>
            </div>

            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="bg-white p-6 sm:p-7 space-y-6 tabular-nums"
            >
              <div className="flex flex-col sm:flex-row justify-between gap-4 pb-5">
                <div className="flex items-start gap-3.5">
                  <img
                    src="/LOGO.png"
                    alt="Llabrés Pocoví"
                    style={{ boxShadow: SOMBRA_BOTON }}
                    className="w-12 h-12 rounded-full object-contain bg-indigo-50/70 p-1.5"
                  />
                  <div>
                    <h2 className="text-base font-medium text-slate-800 tracking-[-0.01em]">
                      Factura {facturaDetalle.numero} (
                      {facturaDetalle.tipo_factura})
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Cliente: <strong>{facturaDetalle.cliente}</strong> · Fecha:{" "}
                      {facturaDetalle.fecha} · Vto:{" "}
                      {facturaDetalle.fecha_vencimiento}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Categoría: {facturaDetalle.categoria} · Forma de pago:{" "}
                      {facturaDetalle.forma_pago}
                    </p>
                  </div>
                </div>

                <div
                  style={{ borderRadius: "22px", boxShadow: SOMBRA_TARJETA }}
                  className="px-5 py-3 bg-slate-50/80 text-right shrink-0"
                >
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                    Total factura
                  </p>
                  <p className="text-xl font-medium text-slate-800">
                    {fmtEuro(facturaDetalle.total)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Base: {fmtEuro(facturaDetalle.base_imponible)} · IVA:{" "}
                    {fmtEuro(facturaDetalle.impuestos_total)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-separate border-spacing-y-2">
                  <thead>
                    <tr className="text-slate-500 uppercase text-[10px]">
                      <th className="py-2 pl-4 pr-3 font-medium">Cant.</th>
                      <th className="py-2 px-3 font-medium">Unidad</th>
                      <th className="py-2 px-3 font-medium">Descripción</th>
                      <th className="py-2 px-3 text-right font-medium">
                        Precio
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Dto %
                      </th>
                      <th className="py-2 px-3 text-right font-medium">
                        Impuesto
                      </th>
                      <th className="py-2 pl-2 pr-4 text-right font-medium">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {facturaDetalle.lineas.map((l, idx) => {
                      const neto =
                        (Number(l.cantidad) || 0) *
                        (Number(l.precio) || 0) *
                        (1 - (Number(l.descuentoPct) || 0) / 100);
                      const tot =
                        neto * (1 + (Number(l.impuestoPct) || 0) / 100);
                      return (
                        <tr
                          key={l.id || idx}
                          style={{ boxShadow: SOMBRA_TARJETA }}
                          className="bg-slate-50/90"
                        >
                          <td className="py-3 pl-4 pr-3 rounded-l-full">
                            {l.cantidad}
                          </td>
                          <td className="py-3 px-3">{l.unidad}</td>
                          <td className="py-3 px-3 font-medium text-slate-800">
                            {l.descripcion || "—"}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {fmtEuro(l.precio)}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {fmtNum(l.descuentoPct)}%
                          </td>
                          <td className="py-3 px-3 text-right">
                            {fmtNum(l.impuestoPct)}%
                          </td>
                          <td className="py-3 pl-2 pr-4 rounded-r-full text-right font-medium text-slate-800">
                            {fmtEuro(tot)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Barra superior de accesos rápidos y exportación */}
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3"
            >
              <div className="flex flex-wrap items-center gap-2 pl-1">
                <span className="text-xs font-medium text-slate-600">
                  Documentos vinculados y exportación
                </span>
                {seleccionadas.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-2">
                    <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-medium">
                      {seleccionadas.length} seleccionada(s)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void handleMarcarSeleccionadasCobradas();
                      }}
                      className={`px-3 py-1 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                    >
                      Marcar cobradas
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeleccionadas([])}
                      className={`px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs ${TRANSICION_VIVA} cursor-pointer`}
                    >
                      Quitar selección
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/facturacion/albaranes"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-50/90 border border-indigo-200/80 text-indigo-800 hover:bg-indigo-100 text-xs font-medium ${TRANSICION_VIVA}`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Albaranes</span>
                </Link>
                <Link
                  href="/presupuestos"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 text-xs font-medium ${TRANSICION_VIVA}`}
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Presupuestos</span>
                </Link>
                <button
                  type="button"
                  onClick={() => exportarFacturasCsv(listaParaExportar)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 hover:bg-emerald-100 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar CSV ({listaParaExportar.length})</span>
                </button>
              </div>
            </div>

            {/* 4 Tarjetas KPI interactivas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
              <TarjetaKpiFactura
                etiqueta="Total facturado"
                valor={fmtEuro(resumenTotales.total)}
                icono={Euro}
                tonalidad="indigo"
                activa={filtroEstado === "todos"}
                onClick={() => setFiltroEstado("todos")}
              />
              <TarjetaKpiFactura
                etiqueta="Pendiente de cobro"
                valor={fmtEuro(resumenTotales.pendiente)}
                icono={Clock}
                tonalidad="amber"
                activa={filtroEstado === "Pendiente"}
                onClick={() => setFiltroEstado("Pendiente")}
              />
              <TarjetaKpiFactura
                etiqueta="Cobrado"
                valor={fmtEuro(resumenTotales.cobrado)}
                icono={CheckCheck}
                tonalidad="emerald"
                activa={filtroEstado === "Cobrada"}
                onClick={() => setFiltroEstado("Cobrada")}
              />
              <TarjetaKpiFactura
                etiqueta="Base / Resultados"
                valor={`${fmtEuro(resumenTotales.base)} · ${facturasFiltradas.length}`}
                icono={Layers}
                tonalidad="sky"
              />
            </div>

            {/* Cabecera principal y acciones */}
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5"
            >
              <div className="flex flex-wrap items-center gap-6 tabular-nums pl-1">
                <div>
                  <p className="text-[10px] font-medium uppercase text-slate-400">
                    Base imponible ({facturasFiltradas.length})
                  </p>
                  <p className="text-lg font-medium text-slate-800">
                    {fmtEuro(resumenTotales.base)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase text-slate-400">
                    Total facturado
                  </p>
                  <p className="text-lg font-medium text-slate-800">
                    {fmtEuro(resumenTotales.total)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void cargarTodo();
                  }}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-sky-100 hover:bg-sky-200/80 hover:-translate-y-0.5 text-xs font-medium text-sky-700 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => cargarEnFormulario()}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-100 hover:bg-rose-200/80 hover:-translate-y-0.5 text-rose-700 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear factura</span>
                </button>
              </div>
            </div>

            {/* Filtros por estado, mes, categoría, tipo y buscador */}
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    "todos",
                    "Pendiente",
                    "Cobrada",
                    "Vencida",
                    "Impago",
                    "Parcial",
                  ] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFiltroEstado(st)}
                    style={
                      filtroEstado === st
                        ? { boxShadow: SOMBRA_BOTON }
                        : undefined
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium ${TRANSICION_VIVA} cursor-pointer ${
                      filtroEstado === st
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    {st}
                  </button>
                ))}

                <select
                  value={filtroMes}
                  onChange={(e) => setFiltroMes(e.target.value)}
                  className={`text-xs font-normal px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/70 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <option value="todos">Todos los meses</option>
                  {mesesDisponibles.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                  className={`text-xs font-normal px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/70 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <option value="todas">Todas las categorías</option>
                  {categoriasDisponibles.map((cat, idx) => (
                    <option key={`${cat}-${idx}`} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                  className={`text-xs font-normal px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/70 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <option value="todos">Todos los tipos</option>
                  <option value="NORMAL">NORMAL</option>
                  <option value="PROFORMA">PROFORMA</option>
                </select>

                {hayFiltrosActivos && (
                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Limpiar</span>
                  </button>
                )}
              </div>

              <div className="relative w-full lg:w-80 shrink-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-500" />
                <input
                  type="text"
                  placeholder="Buscar número, cliente, obra, etiqueta..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className={`w-full pl-9 pr-4 py-2.5 text-xs bg-slate-100/85 border border-slate-200/90 hover:bg-white focus:bg-white rounded-full text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA}`}
                />
              </div>
            </div>

            {/* Tabla con ordenación por columna y paginación */}
            <div className="overflow-x-auto px-1 pb-2 min-h-[260px]">
              <table className="w-full text-xs text-left border-separate border-spacing-y-2.5 tabular-nums font-normal">
                <thead>
                  <tr className="text-slate-500 uppercase text-[10px]">
                    <th className="py-2 pl-4 pr-1 font-medium w-8">
                      <button
                        type="button"
                        onClick={toggleSeleccionPagina}
                        title="Seleccionar visibles"
                        className="text-indigo-700 hover:scale-110 transition-transform cursor-pointer inline-flex items-center"
                      >
                        {todosPaginaMarcados ? (
                          <CheckSquare className="w-4 h-4 text-indigo-700" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 hover:text-indigo-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2 px-3 font-medium">
                      <button
                        type="button"
                        onClick={() => alternarOrden("numero")}
                        className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase"
                      >
                        <span>Número</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 px-3 font-medium">
                      <button
                        type="button"
                        onClick={() => alternarOrden("fecha")}
                        className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase"
                      >
                        <span>Fecha</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 px-3 font-medium">
                      <button
                        type="button"
                        onClick={() => alternarOrden("cliente")}
                        className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer uppercase"
                      >
                        <span>Cliente</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 px-3 font-medium">Categoría / Obra</th>
                    <th className="py-2 px-3 font-medium">Estado</th>
                    <th className="py-2 px-3 text-right font-medium">Base</th>
                    <th className="py-2 px-3 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => alternarOrden("total")}
                        className="inline-flex items-center justify-end gap-1 ml-auto hover:text-slate-800 cursor-pointer uppercase"
                      >
                        <span>Total</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 px-3 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => alternarOrden("pendiente")}
                        className="inline-flex items-center justify-end gap-1 ml-auto hover:text-slate-800 cursor-pointer uppercase"
                      >
                        <span>Pendiente</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2 pl-2 pr-4 text-right font-medium">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {facturasPaginadas.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
                        className="py-10 px-4 text-center text-slate-400 bg-white"
                      >
                        No hay facturas que coincidan con los filtros actuales.
                        Pulsa <strong>Crear factura</strong> o{" "}
                        <strong>Limpiar</strong>.
                      </td>
                    </tr>
                  ) : (
                    facturasPaginadas.map((fac) => (
                      <FilaFacturaFlotante
                        key={fac.id}
                        fac={fac}
                        seleccionada={seleccionadas.includes(fac.id)}
                        onToggleSeleccion={() =>
                          setSeleccionadas((prev) =>
                            prev.includes(fac.id)
                              ? prev.filter((x) => x !== fac.id)
                              : [...prev, fac.id]
                          )
                        }
                        menuAbierto={menuAbiertoId === fac.id}
                        onToggleMenu={() =>
                          setMenuAbiertoId((prev) =>
                            prev === fac.id ? null : fac.id
                          )
                        }
                        onVerDetalle={() => {
                          setMenuAbiertoId(null);
                          setFacturaDetalleId(fac.id);
                        }}
                        onAbrirCobro={() => {
                          setMenuAbiertoId(null);
                          setFacturaCobro(fac);
                          setImporteCobroInput(
                            String(
                              fac.pendiente > 0 ? fac.pendiente : fac.total
                            )
                          );
                        }}
                        onEditar={() => cargarEnFormulario(fac, true)}
                        onPdf={() => {
                          setMenuAbiertoId(null);
                          void generarPdfFactura(fac);
                        }}
                        onClonar={() => cargarEnFormulario(fac, false)}
                        onRectificativa={() =>
                          cargarEnFormulario(
                            {
                              ...fac,
                              notas_cliente: `Factura rectificativa de ${fac.numero}`,
                            },
                            false,
                            "R-"
                          )
                        }
                        onCopiarResumen={() => {
                          void handleCopiarResumen(fac);
                        }}
                        onEliminar={() => {
                          void handleEliminarFactura(fac.id);
                        }}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Barra de paginación */}
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3 text-xs text-slate-600 tabular-nums"
            >
              <div className="flex items-center gap-2">
                <span>Mostrando</span>
                <select
                  value={tamPagina}
                  onChange={(e) => setTamPagina(Number(e.target.value) || 20)}
                  className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-200 cursor-pointer"
                >
                  {[15, 20, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span>
                  de <strong>{facturasFiltradas.length}</strong> factura(s)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                  className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-800 disabled:opacity-40 font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>

                <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 font-medium">
                  Página {paginaSegura} / {totalPaginas}
                </span>

                <button
                  type="button"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() =>
                    setPaginaActual((p) => Math.min(totalPaginas, p + 1))
                  }
                  className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-800 disabled:opacity-40 font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}

        {/* Cobro rápido */}
        {facturaCobro && (
          <div
            className={`${plusJakarta.className} font-normal fixed inset-0 bg-slate-900/45 flex items-center justify-center p-4 z-50`}
          >
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA_HOVER }}
              className="bg-white max-w-md w-full p-7 space-y-5"
            >
              <div className="space-y-1">
                <h3 className="text-base font-medium text-slate-800">
                  Añadir cobro · {facturaCobro.numero}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  Total:{" "}
                  <strong className="text-slate-800 font-medium">
                    {fmtEuro(facturaCobro.total)}
                  </strong>{" "}
                  · Pendiente:{" "}
                  <strong className="text-slate-800 font-medium">
                    {fmtEuro(facturaCobro.pendiente)}
                  </strong>
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  void handleConfirmarCobro(e);
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <label className="text-xs font-medium text-emerald-700">
                      Importe a cobrar (€)
                    </label>
                    {facturaCobro.pendiente > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setImporteCobroInput(String(facturaCobro.pendiente))
                        }
                        className="text-[11px] font-medium text-emerald-700 hover:underline cursor-pointer"
                      >
                        Cobrar total ({fmtEuro(facturaCobro.pendiente)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={importeCobroInput}
                    onChange={(e) => setImporteCobroInput(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setFacturaCobro(null)}
                    className={`px-4 py-2.5 text-xs font-medium bg-slate-100 border border-slate-200/80 hover:bg-slate-200 hover:-translate-y-0.5 text-slate-800 rounded-full ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    style={{ boxShadow: SOMBRA_BOTON }}
                    className={`px-5 py-2.5 text-xs font-medium bg-emerald-100 border border-emerald-200/80 hover:bg-emerald-200/90 hover:-translate-y-0.5 disabled:opacity-60 text-emerald-900 rounded-full ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    {guardando ? "Guardando..." : "Registrar cobro"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <datalist id="lista-clientes-fac">
          {clientesBD.map((c, idx) => (
            <option key={`${c}-${idx}`} value={c} />
          ))}
        </datalist>
      </div>
    </ModuloShell>
  );
}