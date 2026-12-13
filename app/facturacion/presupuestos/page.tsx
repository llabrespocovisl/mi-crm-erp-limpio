"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import ModuloShell from "../../components/ModuloShell";
import {
  FileSpreadsheet,
  Plus,
  Search,
  Download,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowRightCircle,
  ArrowLeft,
  Pencil,
  Save,
  CopyPlus,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

type EstadoPresupuesto = "Pendiente" | "Aceptado" | "Rechazado";

interface LineaPresupuesto {
  id: string;
  descripcion: string;
  cantidad: number;
  unidad: string;
  precio: number;
  impuestoPct: number;
}

interface PresupuestoItem {
  id: string;
  numero: string;
  cliente: string;
  obra: string;
  fecha: string;
  validez: string;
  estado: EstadoPresupuesto;
  notas: string;
  base: number;
  ivaTotal: number;
  total: number;
  lineas: LineaPresupuesto[];
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const STORAGE_FACTURAS_KEY = "llabres_facturas_locales_v2";
const STORAGE_PRESUPUESTOS_KEY = "llabres_presupuestos_locales_v1";

const INPUT_REDONDEADO =
  "w-full text-[13px] font-normal px-4 py-3 rounded-full bg-slate-50 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_5px_rgba(15,23,42,0.06),0_12px_24px_-12px_rgba(79,70,229,0.22)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all";

const TEMAS_FILA = [
  {
    brillo: "from-indigo-50/90 via-white to-white",
    reposo:
      "0 18px 36px -12px rgba(79, 70, 229, 0.22), 0 8px 18px -6px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 28px 50px -10px rgba(79, 70, 229, 0.34), 0 14px 24px -6px rgba(15, 23, 42, 0.13), inset 0 1px 0 rgba(255, 255, 255, 1)",
  },
  {
    brillo: "from-sky-50/90 via-white to-white",
    reposo:
      "0 18px 36px -12px rgba(2, 132, 199, 0.22), 0 8px 18px -6px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 28px 50px -10px rgba(2, 132, 199, 0.34), 0 14px 24px -6px rgba(15, 23, 42, 0.13), inset 0 1px 0 rgba(255, 255, 255, 1)",
  },
  {
    brillo: "from-emerald-50/90 via-white to-white",
    reposo:
      "0 18px 36px -12px rgba(5, 150, 105, 0.20), 0 8px 18px -6px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 28px 50px -10px rgba(5, 150, 105, 0.32), 0 14px 24px -6px rgba(15, 23, 42, 0.13), inset 0 1px 0 rgba(255, 255, 255, 1)",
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

function calcPresupuesto(lineas: LineaPresupuesto[]) {
  let base = 0;
  let ivaTotal = 0;
  for (const l of lineas) {
    const b = (Number(l.cantidad) || 0) * (Number(l.precio) || 0);
    const i = b * ((Number(l.impuestoPct) || 0) / 100);
    base += b;
    ivaTotal += i;
  }
  return {
    base: Number(base.toFixed(2)),
    ivaTotal: Number(ivaTotal.toFixed(2)),
    total: Number((base + ivaTotal).toFixed(2)),
  };
}

function leerPresupuestosLocales(): PresupuestoItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_PRESUPUESTOS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as PresupuestoItem[]) : [];
  } catch {
    return [];
  }
}

function guardarPresupuestosLocales(items: PresupuestoItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_PRESUPUESTOS_KEY, JSON.stringify(items));
  } catch {
    // ignorar errores de cuota de almacenamiento
  }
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

async function generarPdfPresupuesto(p: PresupuestoItem) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await cargarLogoDataUrl("/LOGO.png");

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", 16, 12, 26, 26);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("PRESUPUESTO", 194, 18, { align: "right" });

  doc.setFillColor(252, 244, 150);
  doc.rect(112, 22, 82, 11, "F");
  doc.setFontSize(8.5);
  doc.text(`Fecha: ${p.fecha}`, 115, 29);
  doc.text(`Nº: ${p.numero}`, 191, 29, { align: "right" });

  doc.setFontSize(8.5);
  doc.text("Transports i Excavacions Llabrés Pocoví S.L.", 16, 46);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("B16551996 · C/ Bartolomé Oliver, 32 · 07198 PALMA", 16, 51);
  doc.text(
    `Cliente: ${p.cliente}${p.obra ? ` · Obra: ${p.obra}` : ""}`,
    16,
    58
  );

  let y = 72;
  const dibujarCabeceraTabla = () => {
    doc.setFillColor(252, 244, 150);
    doc.rect(16, y - 4.5, 178, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Cant.", 18, y);
    doc.text("Concepto", 45, y);
    doc.text("Precio", 145, y, { align: "right" });
    doc.text("Total", 192, y, { align: "right" });
    y += 7;
    doc.setFont("helvetica", "normal");
  };

  dibujarCabeceraTabla();

  for (const l of p.lineas) {
    const b = (Number(l.cantidad) || 0) * (Number(l.precio) || 0);
    const tot = b * (1 + (Number(l.impuestoPct) || 0) / 100);
    const lineasConcepto = doc.splitTextToSize(
      l.descripcion || "Concepto",
      94
    );
    const altoFila = Math.max(8, lineasConcepto.length * 4.5 + 2);

    if (y + altoFila > 265) {
      doc.addPage();
      y = 22;
      dibujarCabeceraTabla();
    }

    doc.text(`${l.cantidad} ${l.unidad || ""}`.trim(), 18, y);
    doc.text(lineasConcepto, 45, y);
    doc.text(fmtEuro(l.precio), 145, y, { align: "right" });
    doc.text(fmtEuro(tot), 192, y, { align: "right" });
    y += altoFila;
  }

  if (y + 24 > 280) {
    doc.addPage();
    y = 24;
  } else {
    y += 8;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(`Base imponible: ${fmtEuro(p.base)}`, 192, y, { align: "right" });
  doc.text(`IVA: ${fmtEuro(p.ivaTotal)}`, 192, y + 6, { align: "right" });
  doc.setFontSize(10.5);
  doc.text(`Total: ${fmtEuro(p.total)}`, 192, y + 13, { align: "right" });

  if (p.notas) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const lineasNotas = doc.splitTextToSize(`Notas: ${p.notas}`, 178);
    doc.text(lineasNotas, 16, y + 22);
  }

  doc.save(`${p.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

function FilaPresupuestoFlotante({
  p,
  onEditar,
  onDuplicar,
  onPdf,
  onConvertir,
  onEliminar,
}: {
  p: PresupuestoItem;
  onEditar: () => void;
  onDuplicar: () => void;
  onPdf: () => void;
  onConvertir: () => void;
  onEliminar: () => void;
}) {
  const [flotando, setFlotando] = useState(false);
  const tema = obtenerTemaFila(p.id);

  const estadoClass =
    p.estado === "Aceptado"
      ? "bg-emerald-100 text-emerald-700"
      : p.estado === "Rechazado"
      ? "bg-rose-100 text-rose-700"
      : "bg-amber-100 text-amber-800";

  return (
    <tr
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: flotando ? tema.hover : tema.reposo,
      }}
      className={`bg-gradient-to-r ${tema.brillo} transition-all duration-200 ${
        flotando ? "-translate-y-1 scale-[1.005]" : "translate-y-0 scale-100"
      }`}
    >
      <td className="py-3.5 pl-4 pr-3 rounded-l-full font-medium text-slate-800 whitespace-nowrap">
        {p.numero}
      </td>
      <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">{p.fecha}</td>
      <td className="py-3.5 px-3 font-medium text-slate-800">{p.cliente}</td>
      <td className="py-3.5 px-3 text-slate-600">{p.obra || "—"}</td>
      <td className="py-3.5 px-3 whitespace-nowrap">
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-medium ${estadoClass}`}
        >
          {p.estado}
        </span>
      </td>
      <td className="py-3.5 px-3 text-right text-slate-600 whitespace-nowrap">
        {fmtEuro(p.base)}
      </td>
      <td className="py-3.5 px-3 text-right font-medium text-slate-800 whitespace-nowrap">
        {fmtEuro(p.total)}
      </td>
      <td className="py-3.5 pl-2 pr-4 rounded-r-full text-right whitespace-nowrap space-x-1.5">
        <button
          type="button"
          onClick={onEditar}
          style={{
            boxShadow:
              "0 6px 14px -6px rgba(217, 119, 6, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200/80 hover:-translate-y-0.5 text-[11px] font-medium transition-all cursor-pointer"
        >
          <Pencil className="w-3 h-3" />
          <span>Editar</span>
        </button>
        <button
          type="button"
          onClick={onDuplicar}
          style={{
            boxShadow:
              "0 6px 14px -6px rgba(2, 132, 199, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="w-7 h-7 rounded-full bg-sky-100 text-sky-700 hover:bg-sky-200/80 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
          title="Duplicar presupuesto"
        >
          <CopyPlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onPdf}
          style={{
            boxShadow:
              "0 6px 14px -6px rgba(79, 70, 229, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-[11px] font-medium transition-all cursor-pointer"
        >
          <Download className="w-3 h-3" />
          <span>PDF</span>
        </button>
        <button
          type="button"
          onClick={onConvertir}
          style={{
            boxShadow:
              "0 6px 14px -6px rgba(5, 150, 105, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-200/80 hover:-translate-y-0.5 text-[11px] font-medium transition-all cursor-pointer"
        >
          <ArrowRightCircle className="w-3 h-3" />
          <span>A factura</span>
        </button>
        <button
          type="button"
          onClick={onEliminar}
          style={{
            boxShadow:
              "0 6px 14px -6px rgba(225, 29, 72, 0.28), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="w-7 h-7 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200/80 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
          title="Borrar"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
}

export default function PresupuestosPage() {
  const [presupuestos, setPresupuestos] = useState<PresupuestoItem[]>([]);
  const [clientes, setClientes] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<
    "Todos" | EstadoPresupuesto
  >("Todos");
  const [vistaActiva, setVistaActiva] = useState<"listado" | "formulario">(
    "listado"
  );
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [aviso, setAviso] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);

  const [numero, setNumero] = useState<string>("PRE-2026-001");
  const [cliente, setCliente] = useState<string>("");
  const [obra, setObra] = useState<string>("");
  const [fecha, setFecha] = useState<string>("");
  const [validez, setValidez] = useState<string>("30 días");
  const [estado, setEstado] = useState<EstadoPresupuesto>("Pendiente");
  const [notas, setNotas] = useState<string>("");
  const [lineas, setLineas] = useState<LineaPresupuesto[]>([
    {
      id: "p-1",
      descripcion: "",
      cantidad: 1,
      unidad: "Horas",
      precio: 0,
      impuestoPct: 21,
    },
  ]);

  useEffect(() => {
    const hoy = fechaActualClienteISO();
    if (hoy) {
      setFecha((prev) => prev || hoy);
    }
  }, []);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAviso(null);
    const hoy = fechaActualClienteISO();
    const locales = leerPresupuestosLocales();

    if (!supabase) {
      setPresupuestos(locales);
      setCargando(false);
      return;
    }

    const resCli = await supabase.from("clientes").select("nombre,razon_social");
    if (!resCli.error && Array.isArray(resCli.data)) {
      setClientes(
        Array.from(
          new Set(
            resCli.data
              .flatMap((r) => {
                const rec = r as Record<string, unknown>;
                return [
                  String(rec.razon_social || "").trim(),
                  String(rec.nombre || "").trim(),
                ];
              })
              .filter(Boolean)
          )
        )
      );
    }

    const resPre = await supabase
      .from("presupuestos")
      .select("*")
      .order("created_at", { ascending: false });

    if (!resPre.error && Array.isArray(resPre.data)) {
      const mapeados: PresupuestoItem[] = resPre.data.map((row, idx) => {
        const o = row as Record<string, unknown>;
        const ls = Array.isArray(o.lineas)
          ? (o.lineas as LineaPresupuesto[])
          : [];
        const calc = calcPresupuesto(ls);
        const estRaw = String(o.estado || "Pendiente");
        const est: EstadoPresupuesto =
          estRaw === "Aceptado" || estRaw === "Rechazado"
            ? estRaw
            : "Pendiente";
        return {
          id: String(o.id || `pre-${idx}`),
          numero: String(o.numero || `PRE-2026-${idx + 1}`),
          cliente: String(o.cliente || "Cliente"),
          obra: String(o.obra || ""),
          fecha: String(o.fecha || hoy),
          validez: String(o.validez || "30 días"),
          estado: est,
          notas: String(o.notas || ""),
          base: Number(o.base ?? calc.base),
          ivaTotal: Number(o.iva_total ?? calc.ivaTotal),
          total: Number(o.total ?? calc.total),
          lineas: ls,
        };
      });
      setPresupuestos(mapeados);
      guardarPresupuestosLocales(mapeados);
    } else {
      setPresupuestos(locales);
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const resumenFormulario = useMemo(() => calcPresupuesto(lineas), [lineas]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return presupuestos.filter((p) => {
      if (filtroEstado !== "Todos" && p.estado !== filtroEstado) return false;
      if (!q) return true;
      return (
        p.numero.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
        p.obra.toLowerCase().includes(q)
      );
    });
  }, [presupuestos, busqueda, filtroEstado]);

  const abrirFormulario = (item?: PresupuestoItem) => {
    const hoy = fechaActualClienteISO();
    if (item) {
      setEditandoId(item.id);
      setNumero(item.numero);
      setCliente(item.cliente);
      setObra(item.obra);
      setFecha(item.fecha || hoy);
      setValidez(item.validez || "30 días");
      setEstado(item.estado || "Pendiente");
      setNotas(item.notas || "");
      setLineas(
        item.lineas.length > 0
          ? item.lineas.map((l, idx) => ({
              ...l,
              id: l.id || `pe-${idx}-${Date.now()}`,
            }))
          : [
              {
                id: "p-1",
                descripcion: "",
                cantidad: 1,
                unidad: "Horas",
                precio: 0,
                impuestoPct: 21,
              },
            ]
      );
    } else {
      setEditandoId(null);
      setNumero(
        `PRE-2026-${String(presupuestos.length + 1).padStart(3, "0")}`
      );
      setCliente("");
      setObra("");
      setFecha(hoy);
      setValidez("30 días");
      setEstado("Pendiente");
      setNotas("");
      setLineas([
        {
          id: "p-1",
          descripcion: "",
          cantidad: 1,
          unidad: "Horas",
          precio: 0,
          impuestoPct: 21,
        },
      ]);
    }
    setVistaActiva("formulario");
  };

  const handleDuplicarPresupuesto = async (p: PresupuestoItem) => {
    if (guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const nuevoNumero = `PRE-2026-${String(presupuestos.length + 1).padStart(
      3,
      "0"
    )}`;
    const copia: PresupuestoItem = {
      ...p,
      id: `pre-copia-${Date.now()}`,
      numero: nuevoNumero,
      fecha: hoy || p.fecha,
      estado: "Pendiente",
      lineas: p.lineas.map((l, idx) => ({
        ...l,
        id: `dup-${idx}-${Date.now()}`,
      })),
    };

    try {
      if (supabase) {
        const { data, error } = await supabase
          .from("presupuestos")
          .insert({
            numero: copia.numero,
            cliente: copia.cliente,
            obra: copia.obra,
            fecha: copia.fecha,
            validez: copia.validez,
            estado: copia.estado,
            notas: copia.notas,
            base: copia.base,
            iva_total: copia.ivaTotal,
            total: copia.total,
            lineas: copia.lineas,
          })
          .select("*")
          .single();

        if (!error && data && (data as Record<string, unknown>).id) {
          copia.id = String((data as Record<string, unknown>).id);
        }
      }

      setPresupuestos((prev) => {
        const next = [copia, ...prev];
        guardarPresupuestosLocales(next);
        return next;
      });
      setAviso({
        tipo: "ok",
        texto: `Presupuesto duplicado como ${copia.numero}.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarPresupuesto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim() || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const calc = calcPresupuesto(lineas);
    const nuevo: PresupuestoItem = {
      id: editandoId || `pre-${Date.now()}`,
      numero: numero.trim() || `PRE-2026-${presupuestos.length + 1}`,
      cliente: cliente.trim(),
      obra: obra.trim(),
      fecha: fecha || hoy,
      validez,
      estado,
      notas: notas.trim(),
      base: calc.base,
      ivaTotal: calc.ivaTotal,
      total: calc.total,
      lineas,
    };

    try {
      if (supabase) {
        if (editandoId) {
          const { error } = await supabase
            .from("presupuestos")
            .update({
              numero: nuevo.numero,
              cliente: nuevo.cliente,
              obra: nuevo.obra,
              fecha: nuevo.fecha,
              validez: nuevo.validez,
              estado: nuevo.estado,
              notas: nuevo.notas,
              base: nuevo.base,
              iva_total: nuevo.ivaTotal,
              total: nuevo.total,
              lineas: nuevo.lineas,
            })
            .eq("id", editandoId);
          if (error) {
            setAviso({
              tipo: "error",
              texto: `Error al actualizar presupuesto: ${error.message}`,
            });
            return;
          }
        } else {
          const { data, error } = await supabase
            .from("presupuestos")
            .insert({
              numero: nuevo.numero,
              cliente: nuevo.cliente,
              obra: nuevo.obra,
              fecha: nuevo.fecha,
              validez: nuevo.validez,
              estado: nuevo.estado,
              notas: nuevo.notas,
              base: nuevo.base,
              iva_total: nuevo.ivaTotal,
              total: nuevo.total,
              lineas: nuevo.lineas,
            })
            .select("*")
            .single();
          if (error) {
            setAviso({
              tipo: "error",
              texto: `Error al guardar presupuesto: ${error.message}`,
            });
            return;
          }
          if (data && (data as Record<string, unknown>).id) {
            nuevo.id = String((data as Record<string, unknown>).id);
          }
        }
      }

      setPresupuestos((prev) => {
        const next = editandoId
          ? prev.map((p) => (p.id === editandoId ? nuevo : p))
          : [nuevo, ...prev];
        guardarPresupuestosLocales(next);
        return next;
      });
      setVistaActiva("listado");
      setEditandoId(null);
      setAviso({
        tipo: "ok",
        texto: editandoId
          ? `Presupuesto ${nuevo.numero} actualizado.`
          : `Presupuesto ${nuevo.numero} guardado.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleConvertirAFactura = async (p: PresupuestoItem) => {
    const hoy = fechaActualClienteISO();
    const numFac = `FAC-${188 + presupuestos.length}-26`;
    const facturaObj = {
      id: `fac-${numFac}-${Date.now()}`,
      numero: numFac,
      cliente: p.cliente,
      obra: p.obra,
      fecha: hoy,
      fecha_vencimiento: hoy,
      estado: "Pendiente",
      base_imponible: p.base,
      impuestos_total: p.ivaTotal,
      total: p.total,
      notas_cliente: p.obra ? `OBRA: ${p.obra}` : p.notas,
      lineas: p.lineas.map((l, idx) => ({
        id: `from-pre-${idx}`,
        descripcion: l.descripcion,
        cantidad: l.cantidad,
        unidad: l.unidad,
        precio: l.precio,
        descuentoPct: 0,
        impuestoPct: l.impuestoPct,
      })),
    };

    if (supabase) {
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

    setAviso({
      tipo: "ok",
      texto: `Presupuesto ${p.numero} convertido a factura ${numFac}.`,
    });
  };

  const handleEliminar = async (id: string) => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (supabase) {
        await supabase.from("presupuestos").delete().eq("id", id);
      }
      setPresupuestos((prev) => {
        const next = prev.filter((p) => p.id !== id);
        guardarPresupuestosLocales(next);
        return next;
      });
      setAviso({ tipo: "ok", texto: "Presupuesto eliminado." });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ModuloShell
      titulo="Presupuestos"
      descripcion="Crea y edita presupuestos con precios, IVA y totales, expórtalos en PDF con LOGO.png y conviértelos a factura."
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-6 overflow-x-hidden`}
      >
        {aviso && (
          <div
            style={{
              boxShadow:
                aviso.tipo === "ok"
                  ? "0 14px 28px -10px rgba(5, 150, 105, 0.26)"
                  : "0 14px 28px -10px rgba(225, 29, 72, 0.26)",
            }}
            className={`flex items-center justify-between gap-2 px-5 py-3.5 rounded-full text-xs font-medium ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            <div className="flex items-center gap-2">
              {aviso.tipo === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{aviso.texto}</span>
            </div>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="w-6 h-6 rounded-full hover:bg-black/5 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {vistaActiva === "formulario" ? (
          <div className="space-y-5">
            <div
              style={{
                boxShadow:
                  "0 22px 46px -12px rgba(79, 70, 229, 0.22), 0 8px 20px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
              }}
              className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/75 p-4 rounded-[36px]"
            >
              <button
                type="button"
                onClick={() => {
                  setVistaActiva("listado");
                  setEditandoId(null);
                }}
                style={{
                  boxShadow: "0 8px 18px -6px rgba(15, 23, 42, 0.14)",
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-slate-50 hover:-translate-y-0.5 text-xs font-medium text-slate-700 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado</span>
              </button>
              <div className="flex items-center gap-2.5 pr-2">
                <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </span>
                <span className="text-xs font-medium text-slate-800">
                  {editandoId
                    ? `Editando presupuesto ${numero}`
                    : "Nuevo presupuesto"}
                </span>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                void handleGuardarPresupuesto(e);
              }}
              style={{
                boxShadow:
                  "0 26px 54px -14px rgba(79, 70, 229, 0.24), 0 12px 24px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
              }}
              className="bg-gradient-to-br from-white via-white to-indigo-50/50 rounded-[36px] p-6 sm:p-8 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-indigo-700 pl-3">
                    Nº Presupuesto
                  </label>
                  <input
                    type="text"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 pl-3">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    list="lista-clientes-pre"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-sky-700 pl-3">
                    Obra
                  </label>
                  <input
                    type="text"
                    value={obra}
                    onChange={(e) => setObra(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 pl-3">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-emerald-700 pl-3">
                    Validez
                  </label>
                  <input
                    type="text"
                    value={validez}
                    onChange={(e) => setValidez(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-amber-800 pl-3">
                    Estado
                  </label>
                  <select
                    value={estado}
                    onChange={(e) =>
                      setEstado(e.target.value as EstadoPresupuesto)
                    }
                    className={`${INPUT_REDONDEADO} cursor-pointer`}
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Aceptado">Aceptado</option>
                    <option value="Rechazado">Rechazado</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-medium text-slate-800">
                    Líneas
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLineas((prev) => [
                        ...prev,
                        {
                          id: `p-${prev.length + 1}-${Date.now()}`,
                          descripcion: "",
                          cantidad: 1,
                          unidad: "Horas",
                          precio: 0,
                          impuestoPct: 21,
                        },
                      ])
                    }
                    style={{
                      boxShadow:
                        "0 8px 18px -6px rgba(79, 70, 229, 0.28), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-xs font-medium text-indigo-700 transition-all cursor-pointer"
                  >
                    + Añadir línea
                  </button>
                </div>
                {lineas.map((l) => (
                  <div
                    key={l.id}
                    className="grid grid-cols-12 gap-2.5 items-center"
                  >
                    <input
                      type="text"
                      placeholder="Concepto"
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
                      className={`col-span-12 sm:col-span-5 ${INPUT_REDONDEADO}`}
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
                                  cantidad: Number(e.target.value) || 0,
                                }
                              : item
                          )
                        )
                      }
                      className={`col-span-3 sm:col-span-2 ${INPUT_REDONDEADO}`}
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={l.precio}
                      onChange={(e) =>
                        setLineas((prev) =>
                          prev.map((item) =>
                            item.id === l.id
                              ? { ...item, precio: Number(e.target.value) || 0 }
                              : item
                          )
                        )
                      }
                      className={`col-span-4 sm:col-span-2 ${INPUT_REDONDEADO}`}
                    />
                    <input
                      type="number"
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
                      className={`col-span-3 sm:col-span-2 ${INPUT_REDONDEADO}`}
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
                        title="Borrar línea"
                        style={{
                          boxShadow:
                            "0 6px 14px -6px rgba(225, 29, 72, 0.28), inset 0 1px 0 rgba(255,255,255,0.85)",
                        }}
                        className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200/80 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
                <div className="lg:col-span-2 space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 pl-3">
                    Notas
                  </label>
                  <input
                    type="text"
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div
                  style={{
                    boxShadow:
                      "0 14px 28px -10px rgba(79, 70, 229, 0.22), inset 0 1px 0 rgba(255,255,255,0.9)",
                  }}
                  className="bg-white/95 rounded-[28px] px-5 py-3.5 flex items-center justify-between gap-4 text-xs tabular-nums"
                >
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Base
                    </span>
                    <span className="font-medium text-slate-700">
                      {fmtEuro(resumenFormulario.base)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      IVA
                    </span>
                    <span className="font-medium text-slate-700">
                      {fmtEuro(resumenFormulario.ivaTotal)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-indigo-600">
                      Total
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {fmtEuro(resumenFormulario.total)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setVistaActiva("listado");
                    setEditandoId(null);
                  }}
                  style={{
                    boxShadow: "0 8px 18px -8px rgba(15, 23, 42, 0.16)",
                  }}
                  className="px-4 py-2.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 hover:-translate-y-0.5 text-slate-700 rounded-full transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  style={{
                    boxShadow:
                      "0 12px 26px -8px rgba(79, 70, 229, 0.38), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 disabled:opacity-60 text-indigo-700 rounded-full transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {guardando ? "Guardando..." : "Guardar presupuesto"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            <div
              style={{
                boxShadow:
                  "0 24px 48px -14px rgba(79, 70, 229, 0.22), 0 8px 20px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
              }}
              className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/75 p-4 rounded-[36px]"
            >
              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto flex-1">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-500" />
                  <input
                    type="text"
                    placeholder="Buscar presupuesto, cliente u obra..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-white rounded-full text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all"
                  />
                </div>

                <div className="inline-flex items-center gap-1 bg-white/80 p-1 rounded-full text-[11px]">
                  {(
                    ["Todos", "Pendiente", "Aceptado", "Rechazado"] as const
                  ).map((est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setFiltroEstado(est)}
                      className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                        filtroEstado === est
                          ? "bg-indigo-100 text-indigo-700 font-medium"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {est}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void cargarDatos();
                  }}
                  style={{
                    boxShadow:
                      "0 10px 22px -8px rgba(2, 132, 199, 0.32), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-sky-100 hover:bg-sky-200/80 hover:-translate-y-0.5 text-sky-700 text-xs font-medium transition-all cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormulario()}
                  style={{
                    boxShadow:
                      "0 12px 26px -8px rgba(225, 29, 72, 0.38), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-100 hover:bg-rose-200/80 hover:-translate-y-0.5 text-rose-700 text-xs font-medium transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo presupuesto</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto px-1 pb-2 min-h-[260px]">
              <table className="w-full text-xs text-left border-separate border-spacing-y-2.5 tabular-nums font-normal">
                <thead>
                  <tr className="text-slate-500 uppercase text-[10px]">
                    <th className="py-2 pl-4 pr-3 font-medium">Número</th>
                    <th className="py-2 px-3 font-medium">Fecha</th>
                    <th className="py-2 px-3 font-medium">Cliente</th>
                    <th className="py-2 px-3 font-medium">Obra</th>
                    <th className="py-2 px-3 font-medium">Estado</th>
                    <th className="py-2 px-3 text-right font-medium">Base</th>
                    <th className="py-2 px-3 text-right font-medium">Total</th>
                    <th className="py-2 pl-2 pr-4 text-right font-medium">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          boxShadow:
                            "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
                        }}
                        className="py-10 px-4 text-center text-slate-400 bg-white rounded-[36px]"
                      >
                        No hay presupuestos todavía.
                      </td>
                    </tr>
                  ) : (
                    filtrados.map((p) => (
                      <FilaPresupuestoFlotante
                        key={p.id}
                        p={p}
                        onEditar={() => abrirFormulario(p)}
                        onDuplicar={() => {
                          void handleDuplicarPresupuesto(p);
                        }}
                        onPdf={() => {
                          void generarPdfPresupuesto(p);
                        }}
                        onConvertir={() => {
                          void handleConvertirAFactura(p);
                        }}
                        onEliminar={() => {
                          void handleEliminar(p.id);
                        }}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        <datalist id="lista-clientes-pre">
          {clientes.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
    </ModuloShell>
  );
}