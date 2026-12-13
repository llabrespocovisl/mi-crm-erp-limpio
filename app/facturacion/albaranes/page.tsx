"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import ModuloShell from "../../components/ModuloShell";
import {
  Plus,
  Search,
  RefreshCw,
  Download,
  CheckSquare,
  Square,
  ReceiptText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Eye,
  ArrowLeft,
  Pencil,
  Save,
  CopyPlus,
  Copy,
  Clock,
  FileText,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RotateCcw,
  Calculator,
  Euro,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

type EstadoAlbaran = "pendiente" | "facturado";

interface LineaAlbaran {
  id: string;
  concepto: string;
  cantidad: number;
}

interface ObraRef {
  nombre: string;
  cliente: string;
}

interface AlbaranRegistro {
  id: string;
  numero: string;
  obra: string;
  cliente: string;
  operario: string;
  fecha: string;
  horas: number;
  notas: string;
  estado: EstadoAlbaran;
  lineas: LineaAlbaran[];
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const STORAGE_SELECCION_ALB_KEY = "llabres_albaranes_seleccionados_v1";
const STORAGE_FACTURAS_KEY = "llabres_facturas_locales_v2";

const TRANSICION_VIVA =
  "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]";

const SOMBRA_TARJETA =
  "0 14px 32px -12px rgba(79, 70, 229, 0.14), 0 4px 14px -4px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 1)";

const SOMBRA_TARJETA_HOVER =
  "0 22px 44px -12px rgba(79, 70, 229, 0.24), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)";

const SOMBRA_BOTON =
  "0 6px 14px -6px rgba(79, 70, 229, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.92)";

const INPUT_LEGIBLE = `w-full text-[13px] font-normal px-4 py-2.5 rounded-full bg-slate-100/85 border border-slate-200/90 hover:bg-white hover:border-indigo-200 focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-500 shadow-[inset_0_1px_3px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-200 hover:-translate-y-0.5 ${TRANSICION_VIVA}`;

function fechaActualClienteISO(): string {
  if (typeof window === "undefined") return "";
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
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

async function generarPdfAlbaranSinPrecios(alb: AlbaranRegistro) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await cargarLogoDataUrl("/LOGO.png");

  doc.setFillColor(247, 241, 220);
  doc.rect(0, 0, 210, 44, "F");
  doc.setDrawColor(229, 214, 163);
  doc.line(14, 44, 196, 44);

  let xTexto = 14;
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 14, 9, 24, 24);
    xTexto = 42;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(39, 39, 42);
  doc.text("TRANSPORTS I EXCAVACIONS LLABRÉS POCOVÍ S.L.", xTexto, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 98);
  doc.text("C/ Bartolomé Oliver, 32 - 2º · 07198 PALMA", xTexto, 22);
  doc.text("CIF: B-16551996 · Tel: 649 67 32 12", xTexto, 27);
  doc.text("facturacion@llabrespocovi.com", xTexto, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(92, 77, 30);
  doc.text("ALBARÁN DE TRABAJO", 196, 16, { align: "right" });

  doc.setFontSize(10);
  doc.setTextColor(39, 39, 42);
  doc.text(alb.numero, 196, 22, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 98);
  doc.text(`Fecha: ${alb.fecha || "—"}`, 196, 28, { align: "right" });
  doc.text(`Estado: ${alb.estado.toUpperCase()}`, 196, 33, { align: "right" });

  doc.setDrawColor(232, 228, 218);
  doc.setFillColor(252, 251, 248);
  doc.roundedRect(14, 50, 182, 24, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(39, 39, 42);
  doc.text("Obra:", 18, 58);
  doc.setFont("helvetica", "normal");
  doc.text(alb.obra || "—", 40, 58);

  doc.setFont("helvetica", "bold");
  doc.text("Cliente:", 18, 67);
  doc.setFont("helvetica", "normal");
  doc.text(alb.cliente || "—", 40, 67);

  doc.setFont("helvetica", "bold");
  doc.text("Operario:", 116, 58);
  doc.setFont("helvetica", "normal");
  doc.text(alb.operario || "—", 138, 58);

  doc.setFont("helvetica", "bold");
  doc.text("Horas:", 116, 67);
  doc.setFont("helvetica", "normal");
  doc.text(`${alb.horas || 0} h`, 138, 67);

  let y = 84;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(39, 39, 42);
  doc.text("Conceptos y trabajos realizados", 14, y);
  doc.text("Cantidad", 196, y, { align: "right" });

  doc.setDrawColor(212, 206, 190);
  doc.line(14, y + 2.5, 196, y + 2.5);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  for (const l of alb.lineas) {
    const texto = l.concepto || "Trabajo en obra";
    const wrapped = doc.splitTextToSize(texto, 152);
    doc.text(wrapped, 14, y);
    doc.text(String(l.cantidad || 1), 196, y, { align: "right" });
    y += Math.max(7.5, wrapped.length * 5.2 + 2.5);
    if (y > 258) {
      doc.addPage();
      y = 20;
    }
  }

  if (alb.notas) {
    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Notas:", 14, y);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(alb.notas, 180), 14, y + 5.5);
  }

  doc.setFontSize(8);
  doc.setTextColor(122, 122, 130);
  doc.text(
    "Albarán operativo sin precios — Valoración económica aplicada en Facturación.",
    14,
    285
  );

  doc.save(`${alb.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

function TarjetaKpiRedondeada({
  etiqueta,
  valor,
  icono: Icono,
  retrasoMs,
  tonalidad,
  activa,
  onClick,
}: {
  etiqueta: string;
  valor: string | number;
  icono: React.ComponentType<{ className?: string }>;
  retrasoMs: number;
  tonalidad: "indigo" | "amber" | "emerald" | "sky";
  activa?: boolean;
  onClick?: () => void;
}) {
  const [brillo, setBrillo] = useState<{
    x: number;
    y: number;
    visible: boolean;
  }>({ x: 50, y: 50, visible: false });

  const paletas = {
    indigo: {
      badge: "bg-indigo-50 text-indigo-700",
      valor: "text-slate-800",
      halo: "rgba(99, 102, 241, 0.14)",
    },
    amber: {
      badge: "bg-amber-50 text-amber-700",
      valor: "text-amber-800",
      halo: "rgba(245, 158, 11, 0.14)",
    },
    emerald: {
      badge: "bg-emerald-50 text-emerald-700",
      valor: "text-emerald-700",
      halo: "rgba(16, 185, 129, 0.14)",
    },
    sky: {
      badge: "bg-sky-50 text-sky-700",
      valor: "text-sky-700",
      halo: "rgba(14, 165, 233, 0.14)",
    },
  }[tonalidad];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setBrillo({ x, y, visible: true });
  };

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
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setBrillo((prev) => ({ ...prev, visible: false }))}
      style={{
        borderRadius: "24px",
        boxShadow:
          brillo.visible || activa ? SOMBRA_TARJETA_HOVER : SOMBRA_TARJETA,
        animation: `albaranEntrada 0.45s cubic-bezier(0.22, 1, 0.36, 1) ${retrasoMs}ms both`,
      }}
      className={`relative overflow-hidden bg-white px-5 py-3.5 flex items-center justify-between gap-3 ${TRANSICION_VIVA} ${
        brillo.visible ? "-translate-y-1 scale-[1.012]" : "translate-y-0 scale-100"
      } ${activa ? "ring-2 ring-indigo-200" : ""} ${
        onClick ? "cursor-pointer active:scale-[0.98]" : ""
      }`}
    >
      <div
        aria-hidden="true"
        style={{
          borderRadius: "24px",
          opacity: brillo.visible ? 1 : 0,
          background: `radial-gradient(140px circle at ${brillo.x}% ${brillo.y}%, ${paletas.halo}, transparent 75%)`,
        }}
        className={`pointer-events-none absolute inset-0 ${TRANSICION_VIVA}`}
      />

      <div className="relative z-10">
        <span className="text-[11px] uppercase tracking-[0.04em] text-slate-400 block">
          {etiqueta}
        </span>
        <span className={`text-base font-medium tabular-nums ${paletas.valor}`}>
          {valor}
        </span>
      </div>

      <div
        className={`relative z-10 w-10 h-10 rounded-full ${
          paletas.badge
        } inline-flex items-center justify-center shrink-0 ${TRANSICION_VIVA} ${
          brillo.visible ? "scale-110 rotate-6" : "scale-100 rotate-0"
        }`}
      >
        <Icono className="w-4 h-4" />
      </div>
    </div>
  );
}

function TarjetaAlbaranRedondeada({
  alb,
  indice,
  seleccionado,
  onToggleSeleccion,
  onVer,
  onEditar,
  onDuplicar,
  onMarcarPendiente,
  onCopiarResumen,
  onFacturarRapido,
  onEliminar,
}: {
  alb: AlbaranRegistro;
  indice: number;
  seleccionado: boolean;
  onToggleSeleccion: () => void;
  onVer: () => void;
  onEditar: () => void;
  onDuplicar: () => void;
  onMarcarPendiente: () => void;
  onCopiarResumen: () => void;
  onFacturarRapido: () => void;
  onEliminar: () => void;
}) {
  const [expandida, setExpandida] = useState(false);
  const [puntero, setPuntero] = useState<{
    x: number;
    y: number;
    rx: number;
    ry: number;
    activo: boolean;
  }>({ x: 50, y: 30, rx: 0, ry: 0, activo: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 3.5;
    const ry = (px - 0.5) * 4.5;
    setPuntero({
      x: Math.round(px * 100),
      y: Math.round(py * 100),
      rx,
      ry,
      activo: true,
    });
  };

  const handleMouseLeave = () => {
    setPuntero((prev) => ({ ...prev, rx: 0, ry: 0, activo: false }));
  };

  const inicial = (alb.cliente || alb.obra || "A").trim().charAt(0).toUpperCase();

  const estadoClass =
    alb.estado === "facturado"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-amber-50 text-amber-800";

  return (
    <div style={{ perspective: "1000px", borderRadius: "28px" }} className="w-full">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          borderRadius: "28px",
          boxShadow:
            puntero.activo || seleccionado
              ? SOMBRA_TARJETA_HOVER
              : SOMBRA_TARJETA,
          transform: puntero.activo
            ? `translateY(-4px) scale(1.01) rotateX(${puntero.rx.toFixed(
                2
              )}deg) rotateY(${puntero.ry.toFixed(2)}deg)`
            : "translateY(0px) scale(1) rotateX(0deg) rotateY(0deg)",
          animation: `albaranEntrada 0.48s cubic-bezier(0.22, 1, 0.36, 1) ${Math.min(
            indice * 55,
            340
          )}ms both`,
        }}
        className={`relative overflow-hidden bg-white px-6 py-5 flex flex-col justify-between space-y-3.5 ${TRANSICION_VIVA} ${
          seleccionado ? "ring-2 ring-indigo-300" : ""
        }`}
      >
        <div
          aria-hidden="true"
          style={{
            borderRadius: "28px",
            opacity: puntero.activo ? 1 : 0,
            background: `radial-gradient(200px circle at ${puntero.x}% ${puntero.y}%, rgba(99, 102, 241, 0.10), rgba(14, 165, 233, 0.05) 45%, transparent 75%)`,
          }}
          className={`pointer-events-none absolute inset-0 ${TRANSICION_VIVA}`}
        />

        <div className="relative z-10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {alb.estado === "pendiente" && (
                <button
                  type="button"
                  onClick={onToggleSeleccion}
                  className={`text-indigo-700 hover:scale-110 active:scale-95 ${TRANSICION_VIVA} cursor-pointer shrink-0 rounded-md`}
                  title="Seleccionar para facturar"
                >
                  {seleccionado ? (
                    <CheckSquare className="w-4 h-4 text-indigo-700" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-300 hover:text-indigo-500" />
                  )}
                </button>
              )}

              <span className="w-7 h-7 rounded-full bg-amber-100/90 text-amber-900 text-xs font-medium inline-flex items-center justify-center shrink-0">
                {inicial}
              </span>

              <span className="text-xs font-medium text-indigo-600 truncate">
                {alb.numero}
              </span>
            </div>

            <span
              className={`px-3.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${estadoClass}`}
            >
              {alb.estado === "facturado" ? "Facturado" : "Activo"}
            </span>
          </div>

          <h3 className="text-[15px] font-medium tracking-[-0.015em] text-slate-900 truncate">
            {alb.obra || alb.cliente}
          </h3>

          <div className="grid grid-cols-2 gap-3 pt-0.5">
            <div className="min-w-0">
              <span className="text-[11px] text-slate-400 block">Cliente</span>
              <span className="text-xs font-medium text-slate-800 truncate block">
                {alb.cliente}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-slate-400 block">
                Fecha / Horas
              </span>
              <span className="text-xs font-medium text-slate-800 tabular-nums truncate block">
                {alb.fecha} · {alb.horas || 0} h
              </span>
            </div>
          </div>

          <p className="text-[12px] text-slate-500 line-clamp-1">
            {alb.lineas
              .map((l) => l.concepto)
              .filter(Boolean)
              .join(", ") || "Sin conceptos registrados"}
          </p>

          <div>
            <button
              type="button"
              onClick={() => setExpandida((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100/80 hover:bg-indigo-50 text-[11px] font-medium text-indigo-700 hover:text-indigo-900 ${TRANSICION_VIVA} cursor-pointer`}
            >
              {expandida ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Ocultar detalle rápido</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>
                    Detalle rápido ({alb.lineas.length}{" "}
                    {alb.lineas.length === 1 ? "línea" : "líneas"})
                  </span>
                </>
              )}
            </button>

            {expandida && (
              <div
                style={{
                  borderRadius: "18px",
                  animation:
                    "albaranEntrada 0.25s cubic-bezier(0.22, 1, 0.36, 1) both",
                }}
                className="mt-2 space-y-1.5 bg-slate-50/95 border border-slate-200/70 p-3 text-xs"
              >
                {alb.lineas.map((l, idx) => (
                  <div
                    key={l.id || idx}
                    className="flex items-center justify-between gap-2 text-slate-700"
                  >
                    <span className="truncate">
                      {l.concepto || "Trabajo en obra"}
                    </span>
                    <span className="font-medium text-indigo-700 tabular-nums shrink-0">
                      × {l.cantidad || 1}
                    </span>
                  </div>
                ))}
                {alb.operario && (
                  <p className="pt-1 text-[11px] text-slate-500">
                    Operario: {alb.operario}
                  </p>
                )}
                {alb.notas && (
                  <p className="pt-1.5 text-[11px] text-slate-500 border-t border-slate-200/70">
                    Nota: {alb.notas}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onVer}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 hover:-translate-y-0.5 active:scale-[0.97] text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
            >
              <Eye className="w-3 h-3" />
              <span>Ver / PDF</span>
            </button>

            <button
              type="button"
              onClick={onEditar}
              style={{ boxShadow: SOMBRA_BOTON }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100 hover:-translate-y-0.5 active:scale-[0.97] text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
            >
              <Pencil className="w-3 h-3" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={onDuplicar}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-sky-50 text-sky-700 hover:bg-sky-100 hover:-translate-y-0.5 active:scale-[0.97] text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
              title="Duplicar albarán"
            >
              <CopyPlus className="w-3 h-3" />
              <span>Duplicar</span>
            </button>

            {alb.estado === "pendiente" ? (
              <button
                type="button"
                onClick={onFacturarRapido}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:-translate-y-0.5 active:scale-[0.97] text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
                title="Enviar a Facturación"
              >
                <ReceiptText className="w-3 h-3" />
                <span>Facturar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onMarcarPendiente}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-800 hover:-translate-y-0.5 active:scale-[0.97] text-[11px] font-medium ${TRANSICION_VIVA} cursor-pointer`}
                title="Devolver a pendiente"
              >
                <RotateCcw className="w-3 h-3" />
                <span>A pendiente</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onCopiarResumen}
              className={`w-8 h-8 rounded-full bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 hover:-translate-y-0.5 active:scale-95 ${TRANSICION_VIVA} cursor-pointer inline-flex items-center justify-center`}
              title="Copiar resumen del albarán"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onEliminar}
              className={`w-8 h-8 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 hover:-translate-y-0.5 active:scale-95 ${TRANSICION_VIVA} cursor-pointer inline-flex items-center justify-center`}
              title="Eliminar albarán"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AlbaranesPage() {
  const [albaranes, setAlbaranes] = useState<AlbaranRegistro[]>([]);
  const [obras, setObras] = useState<ObraRef[]>([]);
  const [clientes, setClientes] = useState<string[]>([]);
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroObra, setFiltroObra] = useState<string>("todas");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | EstadoAlbaran>(
    "todos"
  );
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [vistaActiva, setVistaActiva] = useState<"listado" | "formulario">(
    "listado"
  );
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
    irAFacturacion?: boolean;
  } | null>(null);

  const [numero, setNumero] = useState<string>("ALB-2026-013820");
  const [obra, setObra] = useState<string>("");
  const [cliente, setCliente] = useState<string>("");
  const [operario, setOperario] = useState<string>("");
  const [fecha, setFecha] = useState<string>("");
  const [horas, setHoras] = useState<string>("8");
  const [notas, setNotas] = useState<string>("");
  const [lineas, setLineas] = useState<LineaAlbaran[]>([
    { id: "a-1", concepto: "", cantidad: 1 },
  ]);

  useEffect(() => {
    const hoy = fechaActualClienteISO();
    if (hoy) {
      setFecha((prev) => prev || hoy);
    }
    try {
      const raw =
        typeof window !== "undefined"
          ? sessionStorage.getItem(STORAGE_SELECCION_ALB_KEY)
          : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSeleccionados(parsed.map(String));
      }
    } catch {
      // ignorar
    }
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          STORAGE_SELECCION_ALB_KEY,
          JSON.stringify(seleccionados)
        );
      }
    } catch {
      // ignorar
    }
  }, [seleccionados]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAviso(null);
    const hoy = fechaActualClienteISO();

    if (!supabase) {
      setCargando(false);
      return;
    }

    const resObras = await supabase.from("obras").select("nombre, cliente");
    if (!resObras.error && Array.isArray(resObras.data)) {
      setObras(
        resObras.data.map((r) => {
          const o = r as Record<string, unknown>;
          return {
            nombre: String(o.nombre || "").trim(),
            cliente: String(o.cliente || "").trim(),
          };
        })
      );
    }

    const resClientes = await supabase.from("clientes").select("nombre");
    if (!resClientes.error && Array.isArray(resClientes.data)) {
      setClientes(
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

    const resAlb = await supabase
      .from("albaranes")
      .select("*")
      .order("created_at", { ascending: false });

    if (!resAlb.error && Array.isArray(resAlb.data)) {
      setAlbaranes(
        resAlb.data.map((row, idx) => {
          const o = row as Record<string, unknown>;
          const lineasRaw = Array.isArray(o.lineas) ? o.lineas : [];
          const parsedLineas: LineaAlbaran[] =
            lineasRaw.length > 0
              ? lineasRaw.map((l, lIdx) => {
                  const item = (l || {}) as Record<string, unknown>;
                  return {
                    id: String(item.id || `al-${idx}-${lIdx}`),
                    concepto: String(
                      item.concepto ||
                        item.descripcion ||
                        o.trabajo_realizado ||
                        ""
                    ),
                    cantidad: Number(item.cantidad ?? 1) || 1,
                  };
                })
              : [
                  {
                    id: `al-${idx}-0`,
                    concepto: String(o.trabajo_realizado || o.concepto || ""),
                    cantidad: 1,
                  },
                ];

          return {
            id: String(o.id || `alb-${idx}`),
            numero: String(o.numero || `ALB-2026-${13820 + idx}`),
            obra: String(o.obra || ""),
            cliente: String(o.cliente || "Cliente sin asignar"),
            operario: String(o.operario || ""),
            fecha: String(o.fecha || hoy),
            horas: Number(o.horas ?? 0) || 0,
            notas: String(o.notas || ""),
            estado:
              String(o.estado || "").toLowerCase() === "facturado"
                ? "facturado"
                : "pendiente",
            lineas: parsedLineas,
          };
        })
      );
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const albaranDetalle = useMemo(
    () => albaranes.find((a) => a.id === detalleId) || null,
    [albaranes, detalleId]
  );

  const obrasDisponiblesFiltro = useMemo(() => {
    const setNombres = new Set<string>();
    obras.forEach((o) => {
      if (o.nombre) setNombres.add(o.nombre);
    });
    albaranes.forEach((a) => {
      if (a.obra) setNombres.add(a.obra);
    });
    return Array.from(setNombres).sort((a, b) => a.localeCompare(b, "es"));
  }, [obras, albaranes]);

  const filtrados = useMemo(() => {
    return albaranes.filter((a) => {
      const okEst = filtroEstado === "todos" || a.estado === filtroEstado;
      const okObra = filtroObra === "todas" || a.obra === filtroObra;
      const q = busqueda.trim().toLowerCase();
      const okQ =
        !q ||
        a.numero.toLowerCase().includes(q) ||
        a.obra.toLowerCase().includes(q) ||
        a.cliente.toLowerCase().includes(q) ||
        a.operario.toLowerCase().includes(q) ||
        a.lineas.some((l) => l.concepto.toLowerCase().includes(q));
      return okEst && okObra && okQ;
    });
  }, [albaranes, filtroEstado, filtroObra, busqueda]);

  const metricasFiltradas = useMemo(() => {
    const total = filtrados.length;
    const pendientes = filtrados.filter((a) => a.estado === "pendiente").length;
    const facturados = filtrados.filter((a) => a.estado === "facturado").length;
    const horas = filtrados.reduce(
      (acc, a) => acc + (Number(a.horas) || 0),
      0
    );
    return { total, pendientes, facturados, horas };
  }, [filtrados]);

  const handleSeleccionObra = (nombreObra: string) => {
    setObra(nombreObra);
    const match = obras.find((o) => o.nombre === nombreObra);
    if (match?.cliente) setCliente(match.cliente);
  };

  const abrirFormularioAlbaran = (
    alb?: AlbaranRegistro,
    duplicar = false
  ) => {
    const hoy = fechaActualClienteISO();
    setDetalleId(null);
    if (alb) {
      setEditandoId(duplicar ? null : alb.id);
      setNumero(
        duplicar ? `ALB-2026-${13820 + albaranes.length}` : alb.numero
      );
      setObra(alb.obra);
      setCliente(alb.cliente);
      setOperario(alb.operario);
      setFecha(duplicar ? hoy : alb.fecha || hoy);
      setHoras(String(alb.horas ?? 8));
      setNotas(alb.notas || "");
      setLineas(
        alb.lineas.length > 0
          ? alb.lineas.map((l, idx) => ({
              ...l,
              id: duplicar
                ? `ad-${idx}-${Date.now()}`
                : l.id || `ae-${idx}-${Date.now()}`,
            }))
          : [{ id: "a-1", concepto: "", cantidad: 1 }]
      );
    } else {
      setEditandoId(null);
      setNumero(`ALB-2026-${13820 + albaranes.length}`);
      setObra("");
      setCliente("");
      setOperario("");
      setFecha(hoy);
      setHoras("8");
      setNotas("");
      setLineas([{ id: "a-1", concepto: "", cantidad: 1 }]);
    }
    setVistaActiva("formulario");
  };

  const handleGuardarAlbaran = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim() || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const previa = editandoId
      ? albaranes.find((a) => a.id === editandoId)
      : null;
    const resumen = lineas
      .map((l) => l.concepto.trim())
      .filter(Boolean)
      .join(", ");

    const registro: AlbaranRegistro = {
      id: editandoId || `alb-${numero.trim() || albaranes.length + 1}`,
      numero: numero.trim() || `ALB-2026-${13820 + albaranes.length}`,
      obra: obra.trim(),
      cliente: cliente.trim(),
      operario: operario.trim(),
      fecha: fecha || hoy,
      horas: Number(horas) || 0,
      notas: notas.trim(),
      estado: previa?.estado || "pendiente",
      lineas,
    };

    try {
      if (supabase) {
        if (editandoId) {
          const { error } = await supabase
            .from("albaranes")
            .update({
              numero: registro.numero,
              obra: registro.obra,
              cliente: registro.cliente,
              operario: registro.operario,
              fecha: registro.fecha,
              horas: registro.horas,
              trabajo_realizado: resumen,
              notas: registro.notas,
              lineas: registro.lineas,
            })
            .eq("id", editandoId);
          if (error) {
            setAviso({
              tipo: "error",
              texto: `Error al actualizar albarán: ${error.message}`,
            });
            return;
          }
        } else {
          const { error } = await supabase.from("albaranes").insert({
            numero: registro.numero,
            obra: registro.obra,
            cliente: registro.cliente,
            operario: registro.operario,
            fecha: registro.fecha,
            horas: registro.horas,
            trabajo_realizado: resumen,
            notas: registro.notas,
            estado: registro.estado,
            lineas: registro.lineas,
          });
          if (error) {
            setAviso({
              tipo: "error",
              texto: `Error al guardar albarán: ${error.message}`,
            });
            return;
          }
        }
      }
      setAlbaranes((prev) =>
        editandoId
          ? prev.map((a) => (a.id === editandoId ? registro : a))
          : [registro, ...prev]
      );
      setVistaActiva("listado");
      setEditandoId(null);
      setAviso({
        tipo: "ok",
        texto: editandoId
          ? `Albarán ${registro.numero} actualizado.`
          : `Albarán ${registro.numero} guardado.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const facturarIds = async (idsAFacturar: string[]) => {
    if (idsAFacturar.length === 0 || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const selItems = albaranes.filter((a) => idsAFacturar.includes(a.id));
    const numFac = `FAC-${188 + idsAFacturar.length}-26`;
    const lineasFac = selItems.flatMap((a) =>
      a.lineas.map((l, idx) => ({
        id: `fac-l-${a.id}-${idx}`,
        descripcion: `${
          l.concepto || "Trabajo"
        } · ${a.fecha} ALBARÁN Nº ${a.numero}`,
        cantidad: l.cantidad || a.horas || 1,
        unidad: "Horas",
        precio: 0,
        descuentoPct: 0,
        impuestoPct: 21,
      }))
    );

    const facturaObj = {
      id: `fac-${numFac}`,
      numero: numFac,
      cliente: selItems[0]?.cliente || "Cliente",
      obra: selItems[0]?.obra || "",
      fecha: hoy,
      fecha_vencimiento: hoy,
      estado: "Pendiente",
      base_imponible: 0,
      impuestos_total: 0,
      total: 0,
      numeros_informes: selItems.map((a) => a.numero),
      lineas: lineasFac,
    };

    try {
      if (supabase) {
        await supabase
          .from("albaranes")
          .update({ estado: "facturado" })
          .in("id", idsAFacturar);
        await supabase.from("facturas").insert(facturaObj);
      }

      try {
        if (typeof window !== "undefined") {
          const raw = localStorage.getItem(STORAGE_FACTURAS_KEY);
          const prev = raw ? JSON.parse(raw) : [];
          localStorage.setItem(
            STORAGE_FACTURAS_KEY,
            JSON.stringify([facturaObj, ...(Array.isArray(prev) ? prev : [])])
          );
        }
      } catch {
        // ignorar
      }

      setAlbaranes((prev) =>
        prev.map((a) =>
          idsAFacturar.includes(a.id) ? { ...a, estado: "facturado" } : a
        )
      );
      setSeleccionados((prev) => prev.filter((id) => !idsAFacturar.includes(id)));
      if (typeof window !== "undefined") {
        sessionStorage.removeItem(STORAGE_SELECCION_ALB_KEY);
      }
      setAviso({
        tipo: "ok",
        texto: `Enviados ${selItems.length} albarán(es) a Facturación (${numFac}) para aplicar precios desde la base de datos.`,
        irAFacturacion: true,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleMarcarPendiente = async (id: string) => {
    if (guardando) return;
    setGuardando(true);
    setAviso(null);
    try {
      if (supabase) {
        await supabase
          .from("albaranes")
          .update({ estado: "pendiente" })
          .eq("id", id);
      }
      setAlbaranes((prev) =>
        prev.map((a) => (a.id === id ? { ...a, estado: "pendiente" } : a))
      );
      setAviso({
        tipo: "info",
        texto: "Albarán devuelto a estado pendiente.",
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleFacturarSeleccionados = async () => {
    await facturarIds(seleccionados);
  };

  const handleEliminar = async (id: string) => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (supabase) {
        await supabase.from("albaranes").delete().eq("id", id);
      }
      setAlbaranes((prev) => prev.filter((a) => a.id !== id));
      setSeleccionados((prev) => prev.filter((x) => x !== id));
      if (detalleId === id) setDetalleId(null);
      setAviso({ tipo: "ok", texto: "Albarán eliminado." });
    } finally {
      setGuardando(false);
    }
  };

  const handleCopiarResumen = async (alb: AlbaranRegistro) => {
    const conceptosTexto = alb.lineas
      .map((l) => `${l.concepto || "Trabajo"} (${l.cantidad || 1})`)
      .join(", ");
    const texto = `${alb.numero} · ${alb.cliente}${
      alb.obra ? ` · ${alb.obra}` : ""
    } · ${alb.fecha} · ${alb.horas || 0} h — ${conceptosTexto}`;

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(texto);
        setAviso({
          tipo: "ok",
          texto: `Resumen de ${alb.numero} copiado al portapapeles.`,
        });
      }
    } catch {
      setAviso({
        tipo: "error",
        texto: "No se pudo copiar el resumen al portapapeles.",
      });
    }
  };

  const pendientesFiltrados = filtrados.filter((a) => a.estado === "pendiente");
  const todosPendientesMarcados =
    pendientesFiltrados.length > 0 &&
    pendientesFiltrados.every((a) => seleccionados.includes(a.id));

  const toggleSeleccionarPendientes = () => {
    if (todosPendientesMarcados) {
      const idsSet = new Set(pendientesFiltrados.map((a) => a.id));
      setSeleccionados((prev) => prev.filter((id) => !idsSet.has(id)));
    } else {
      const union = new Set([
        ...seleccionados,
        ...pendientesFiltrados.map((a) => a.id),
      ]);
      setSeleccionados(Array.from(union));
    }
  };

  return (
    <ModuloShell
      titulo="Albaranes"
      descripcion="Crea y edita albaranes operativos sin precios, genera PDF con LOGO.png y envíalos a Facturación."
      soloOperarioPermitido={true}
    >
      <style jsx global>{`
        @keyframes albaranEntrada {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.99);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      <div className={`${plusJakarta.className} font-normal space-y-5`}>
        <datalist id="lista-clientes-alb">
          {clientes.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        {/* Barra superior de salto rápido a Facturación y Presupuestos */}
        <div
          style={{
            borderRadius: "28px",
            boxShadow: SOMBRA_TARJETA,
            animation:
              "albaranEntrada 0.4s cubic-bezier(0.22, 1, 0.36, 1) both",
          }}
          className={`flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3 hover:-translate-y-0.5 ${TRANSICION_VIVA}`}
        >
          <span className="text-xs font-medium text-slate-600 pl-1">
            Documentos vinculados en obra
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/facturacion"
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-50/90 border border-emerald-300/80 text-emerald-800 hover:bg-emerald-100 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium ${TRANSICION_VIVA}`}
            >
              <Euro className="w-3.5 h-3.5" />
              <span>Ir a Facturación</span>
            </Link>

            <Link
              href="/presupuestos"
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-slate-700/85 text-slate-800 hover:bg-slate-50 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium ${TRANSICION_VIVA}`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Ir a Presupuestos</span>
            </Link>
          </div>
        </div>

        {aviso && (
          <div
            style={{
              borderRadius: "24px",
              boxShadow: SOMBRA_TARJETA,
              animation:
                "albaranEntrada 0.35s cubic-bezier(0.22, 1, 0.36, 1) both",
            }}
            className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-[13px] ${
              aviso.tipo === "ok"
                ? "bg-emerald-50/95 text-emerald-800"
                : aviso.tipo === "info"
                ? "bg-sky-50/95 text-sky-800"
                : "bg-rose-50/95 text-rose-700"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {aviso.tipo === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{aviso.texto}</span>
            </div>

            {aviso.irAFacturacion && (
              <Link
                href="/facturacion"
                className={`inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-white text-emerald-800 hover:bg-emerald-100 text-xs font-medium shrink-0 ${TRANSICION_VIVA}`}
              >
                <span>Ir a Facturación</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        )}

        {vistaActiva === "formulario" ? (
          <div
            style={{
              animation:
                "albaranEntrada 0.4s cubic-bezier(0.22, 1, 0.36, 1) both",
            }}
            className="space-y-5"
          >
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-wrap items-center justify-between gap-3 bg-white p-4"
            >
              <button
                type="button"
                onClick={() => {
                  setVistaActiva("listado");
                  setEditandoId(null);
                }}
                style={{ boxShadow: SOMBRA_BOTON }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 border border-slate-200/80 hover:bg-indigo-50 hover:text-indigo-800 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium text-slate-800 ${TRANSICION_VIVA} cursor-pointer`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado</span>
              </button>

              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-indigo-50/90 text-xs font-medium text-indigo-800">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  {editandoId
                    ? `Editando albarán ${numero}`
                    : "Nuevo albarán operativo (sin precios)"}
                </span>
              </span>
            </div>

            <form
              onSubmit={(e) => {
                void handleGuardarAlbaran(e);
              }}
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="bg-white p-6 sm:p-7 space-y-5"
            >
              <div
                style={{ borderRadius: "20px" }}
                className="bg-slate-50/80 border border-slate-200/70 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Obra
                  </label>
                  <select
                    value={obra}
                    onChange={(e) => handleSeleccionObra(e.target.value)}
                    className={`${INPUT_LEGIBLE} cursor-pointer`}
                  >
                    <option value="">Selecciona una obra</option>
                    {obras.map((o, idx) => (
                      <option key={`${o.nombre}-${idx}`} value={o.nombre}>
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    list="lista-clientes-alb"
                    placeholder="Escribe o selecciona el cliente"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    className={INPUT_LEGIBLE}
                  />
                </div>
              </div>

              <div
                style={{ borderRadius: "20px" }}
                className="bg-slate-50/80 border border-slate-200/70 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-4 gap-4"
              >
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Nº Albarán
                  </label>
                  <input
                    type="text"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className={INPUT_LEGIBLE}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className={INPUT_LEGIBLE}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Horas
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={horas}
                    onChange={(e) => setHoras(e.target.value)}
                    className={`${INPUT_LEGIBLE} tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-800 pl-2">
                    Operario
                  </label>
                  <input
                    type="text"
                    placeholder="Nombre del operario"
                    value={operario}
                    onChange={(e) => setOperario(e.target.value)}
                    className={INPUT_LEGIBLE}
                  />
                </div>
              </div>

              <div
                style={{ borderRadius: "20px" }}
                className="bg-slate-50/80 border border-slate-200/70 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div>
                    <span className="text-xs font-medium text-slate-800 block">
                      Conceptos y trabajos realizados
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Describe cada partida y su cantidad operativa (sin precios)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLineas((prev) => [
                        ...prev,
                        {
                          id: `al-${prev.length + 1}-${Date.now()}`,
                          concepto: "",
                          cantidad: 1,
                        },
                      ])
                    }
                    className={`px-4 py-1.5 rounded-full bg-indigo-100/90 border border-indigo-200/80 hover:bg-indigo-200/80 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium text-indigo-800 ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    + Añadir concepto
                  </button>
                </div>

                <div className="hidden sm:grid grid-cols-12 gap-2.5 px-3 text-[11px] font-medium text-slate-500">
                  <span className="col-span-9">Concepto o trabajo</span>
                  <span className="col-span-2 text-center">Cantidad</span>
                  <span className="col-span-1 text-right">Quitar</span>
                </div>

                {lineas.map((l) => (
                  <div
                    key={l.id}
                    className="grid grid-cols-12 gap-2.5 items-center"
                  >
                    <input
                      type="text"
                      placeholder="Ej. Excavación de zanja o transporte de áridos"
                      value={l.concepto}
                      onChange={(e) =>
                        setLineas((prev) =>
                          prev.map((item) =>
                            item.id === l.id
                              ? { ...item, concepto: e.target.value }
                              : item
                          )
                        )
                      }
                      className={`col-span-8 sm:col-span-9 ${INPUT_LEGIBLE}`}
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={l.cantidad}
                      onChange={(e) =>
                        setLineas((prev) =>
                          prev.map((item) =>
                            item.id === l.id
                              ? {
                                  ...item,
                                  cantidad: Number(e.target.value) || 1,
                                }
                              : item
                          )
                        )
                      }
                      className={`col-span-2 ${INPUT_LEGIBLE} text-center tabular-nums`}
                    />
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
                        title="Borrar concepto"
                        className={`w-9 h-9 rounded-full bg-rose-100/90 border border-rose-200/80 text-rose-700 hover:bg-rose-200/90 hover:-translate-y-0.5 active:scale-95 ${TRANSICION_VIVA} cursor-pointer inline-flex items-center justify-center`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{ borderRadius: "20px" }}
                className="bg-slate-50/80 border border-slate-200/70 p-4 sm:p-5 space-y-1.5"
              >
                <label className="block text-xs font-medium text-slate-800 pl-2">
                  Notas y observaciones
                </label>
                <input
                  type="text"
                  placeholder="Indicaciones de obra, accesos, incidencias..."
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  className={INPUT_LEGIBLE}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setVistaActiva("listado");
                    setEditandoId(null);
                  }}
                  className={`px-5 py-2.5 text-xs font-medium bg-slate-100 border border-slate-200/80 hover:bg-slate-200 hover:-translate-y-0.5 active:scale-[0.98] text-slate-800 rounded-full ${TRANSICION_VIVA} cursor-pointer`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-medium bg-indigo-100 border border-indigo-200/80 hover:bg-indigo-200/90 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 text-indigo-900 rounded-full ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Save className="w-4 h-4" />
                  <span>{guardando ? "Guardando..." : "Guardar albarán"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : albaranDetalle ? (
          <div
            style={{
              animation:
                "albaranEntrada 0.4s cubic-bezier(0.22, 1, 0.36, 1) both",
            }}
            className="space-y-5"
          >
            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="flex flex-wrap items-center justify-between gap-2 bg-white p-4"
            >
              <button
                type="button"
                onClick={() => setDetalleId(null)}
                style={{ boxShadow: SOMBRA_BOTON }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium text-slate-700 ${TRANSICION_VIVA} cursor-pointer`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a albaranes</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => abrirFormularioAlbaran(albaranDetalle, false)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-50 hover:bg-amber-100 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium text-amber-800 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Pencil className="w-4 h-4" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormularioAlbaran(albaranDetalle, true)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 hover:-translate-y-0.5 active:scale-[0.98] text-xs font-medium text-sky-700 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <CopyPlus className="w-4 h-4" />
                  <span>Duplicar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void generarPdfAlbaranSinPrecios(albaranDetalle);
                  }}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 hover:bg-indigo-200/90 hover:-translate-y-0.5 active:scale-[0.98] text-indigo-800 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar PDF</span>
                </button>
              </div>
            </div>

            <div
              style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
              className="bg-white p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/LOGO.png"
                    alt="Llabrés Pocoví"
                    style={{ boxShadow: SOMBRA_BOTON }}
                    className={`w-12 h-12 rounded-full object-contain bg-white p-1.5 hover:scale-105 ${TRANSICION_VIVA}`}
                  />
                  <div>
                    <h2 className="text-base font-medium tracking-[-0.015em] text-slate-800">
                      {albaranDetalle.numero} ·{" "}
                      {albaranDetalle.obra || albaranDetalle.cliente}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Cliente: {albaranDetalle.cliente} · Fecha:{" "}
                      {albaranDetalle.fecha} · {albaranDetalle.horas} h
                      {albaranDetalle.operario
                        ? ` · Operario: ${albaranDetalle.operario}`
                        : ""}
                    </p>
                  </div>
                </div>

                <span
                  className={`px-3.5 py-1 rounded-full text-[11px] font-medium uppercase tracking-[0.04em] ${
                    albaranDetalle.estado === "facturado"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {albaranDetalle.estado}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                {albaranDetalle.lineas.map((l, idx) => (
                  <div
                    key={l.id || idx}
                    className={`flex items-center justify-between py-2.5 px-4 rounded-full bg-slate-50/90 hover:bg-indigo-50/40 hover:translate-x-1 ${TRANSICION_VIVA}`}
                  >
                    <span className="font-medium text-slate-800">
                      {l.concepto || "Trabajo"}
                    </span>
                    <span className="font-medium text-indigo-700 tabular-nums">
                      {l.cantidad}
                    </span>
                  </div>
                ))}
              </div>

              {albaranDetalle.notas && (
                <div
                  style={{ borderRadius: "18px" }}
                  className="px-4 py-3 bg-amber-50/60 text-xs text-slate-700"
                >
                  <span className="font-medium text-amber-900">Notas: </span>
                  {albaranDetalle.notas}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <TarjetaKpiRedondeada
                etiqueta="Albaranes"
                valor={metricasFiltradas.total}
                icono={FileText}
                retrasoMs={0}
                tonalidad="indigo"
                activa={filtroEstado === "todos"}
                onClick={() => setFiltroEstado("todos")}
              />
              <TarjetaKpiRedondeada
                etiqueta="Pendientes"
                valor={metricasFiltradas.pendientes}
                icono={ReceiptText}
                retrasoMs={60}
                tonalidad="amber"
                activa={filtroEstado === "pendiente"}
                onClick={() => setFiltroEstado("pendiente")}
              />
              <TarjetaKpiRedondeada
                etiqueta="Facturados"
                valor={metricasFiltradas.facturados}
                icono={CheckCircle2}
                retrasoMs={120}
                tonalidad="emerald"
                activa={filtroEstado === "facturado"}
                onClick={() => setFiltroEstado("facturado")}
              />
              <TarjetaKpiRedondeada
                etiqueta="Horas"
                valor={`${metricasFiltradas.horas} h`}
                icono={Clock}
                retrasoMs={180}
                tonalidad="sky"
              />
            </div>

            <div
              style={{
                borderRadius: "28px",
                boxShadow: SOMBRA_TARJETA,
                animation:
                  "albaranEntrada 0.45s cubic-bezier(0.22, 1, 0.36, 1) 120ms both",
              }}
              className={`flex flex-wrap items-center justify-between gap-3 bg-white p-4 hover:-translate-y-0.5 ${TRANSICION_VIVA}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {(["todos", "pendiente", "facturado"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFiltroEstado(st)}
                    style={
                      filtroEstado === st
                        ? { boxShadow: SOMBRA_BOTON }
                        : undefined
                    }
                    className={`px-4 py-1.5 rounded-full text-xs font-medium capitalize hover:-translate-y-0.5 active:scale-[0.98] ${TRANSICION_VIVA} cursor-pointer ${
                      filtroEstado === st
                        ? "bg-indigo-100 text-indigo-800"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {st}
                  </button>
                ))}

                <select
                  value={filtroObra}
                  onChange={(e) => setFiltroObra(e.target.value)}
                  className={`text-xs font-normal px-4 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <option value="todas">Todas las obras</option>
                  {obrasDisponiblesFiltro.map((nombreObra, idx) => (
                    <option key={`${nombreObra}-${idx}`} value={nombreObra}>
                      {nombreObra}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {seleccionados.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleFacturarSeleccionados();
                    }}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-100 hover:bg-emerald-200/90 hover:-translate-y-0.5 active:scale-[0.98] text-emerald-800 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    <ReceiptText className="w-4 h-4" />
                    <span>Facturar ({seleccionados.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    void cargarDatos();
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 hover:-translate-y-0.5 active:scale-[0.98] text-sky-700 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>

                <button
                  type="button"
                  onClick={() => abrirFormularioAlbaran()}
                  style={{ boxShadow: SOMBRA_BOTON }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 hover:bg-indigo-200/90 hover:-translate-y-0.5 active:scale-[0.98] text-indigo-800 text-xs font-medium ${TRANSICION_VIVA} cursor-pointer`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo albarán</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar albarán, obra, cliente o concepto..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2.5 text-xs font-normal bg-white rounded-full text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05),0_8px_18px_-10px_rgba(79,70,229,0.16)] focus:outline-none focus:ring-2 focus:ring-indigo-200 hover:-translate-y-0.5 ${TRANSICION_VIVA}`}
                />
              </div>

              {pendientesFiltrados.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSeleccionarPendientes}
                    style={{ borderRadius: "9999px", boxShadow: SOMBRA_TARJETA }}
                    className={`inline-flex items-center gap-2 px-4 py-2 bg-white text-xs text-slate-600 hover:text-indigo-700 hover:-translate-y-0.5 active:scale-[0.98] ${TRANSICION_VIVA} cursor-pointer`}
                  >
                    {todosPendientesMarcados ? (
                      <CheckSquare className="w-4 h-4 text-indigo-700" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-300" />
                    )}
                    <span>
                      Seleccionar pendientes ({pendientesFiltrados.length})
                    </span>
                  </button>

                  {seleccionados.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSeleccionados([])}
                      className={`px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs text-slate-600 ${TRANSICION_VIVA} cursor-pointer`}
                    >
                      Limpiar ({seleccionados.length})
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-h-[220px]">
              {cargando ? (
                <div
                  style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
                  className="col-span-full py-10 px-4 text-center text-[13px] text-slate-500 bg-white"
                >
                  Cargando albaranes...
                </div>
              ) : filtrados.length === 0 ? (
                <div
                  style={{ borderRadius: "28px", boxShadow: SOMBRA_TARJETA }}
                  className="col-span-full py-10 px-4 text-center text-[13px] text-slate-500 bg-white"
                >
                  No hay albaranes que coincidan con el filtro actual.
                </div>
              ) : (
                filtrados.map((alb, idx) => (
                  <TarjetaAlbaranRedondeada
                    key={alb.id}
                    alb={alb}
                    indice={idx}
                    seleccionado={seleccionados.includes(alb.id)}
                    onToggleSeleccion={() =>
                      setSeleccionados((prev) =>
                        prev.includes(alb.id)
                          ? prev.filter((x) => x !== alb.id)
                          : [...prev, alb.id]
                      )
                    }
                    onVer={() => setDetalleId(alb.id)}
                    onEditar={() => abrirFormularioAlbaran(alb, false)}
                    onDuplicar={() => abrirFormularioAlbaran(alb, true)}
                    onMarcarPendiente={() => {
                      void handleMarcarPendiente(alb.id);
                    }}
                    onCopiarResumen={() => {
                      void handleCopiarResumen(alb);
                    }}
                    onFacturarRapido={() => {
                      void facturarIds([alb.id]);
                    }}
                    onEliminar={() => {
                      void handleEliminar(alb.id);
                    }}
                  />
                ))
              )}
            </div>
          </>
        )}
      </div>
    </ModuloShell>
  );
}