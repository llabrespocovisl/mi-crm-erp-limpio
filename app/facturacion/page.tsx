"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";
import ModuloShell from "../../../components/ModuloShell";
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
} from "lucide-react";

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
  doc.setFillColor(252, 244, 150);
  doc.rect(16, y - 4.5, 178, 6.5, "F");
  doc.setFont("helvetica", "bold");
  doc.text("Cant.", 18, y);
  doc.text("Concepto", 45, y);
  doc.text("Precio", 145, y, { align: "right" });
  doc.text("Total", 192, y, { align: "right" });

  y += 7;
  doc.setFont("helvetica", "normal");
  for (const l of p.lineas) {
    const b = (Number(l.cantidad) || 0) * (Number(l.precio) || 0);
    const tot = b * (1 + (Number(l.impuestoPct) || 0) / 100);
    doc.text(`${l.cantidad} ${l.unidad}`, 18, y);
    doc.text(l.descripcion || "Concepto", 45, y);
    doc.text(fmtEuro(l.precio), 145, y, { align: "right" });
    doc.text(fmtEuro(tot), 192, y, { align: "right" });
    y += 8;
  }

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.text(`Base imponible: ${fmtEuro(p.base)}`, 192, y, { align: "right" });
  doc.text(`IVA: ${fmtEuro(p.ivaTotal)}`, 192, y + 6, { align: "right" });
  doc.setFontSize(10.5);
  doc.text(`Total: ${fmtEuro(p.total)}`, 192, y + 13, { align: "right" });

  doc.save(`${p.numero.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
}

export default function PresupuestosPage() {
  const [presupuestos, setPresupuestos] = useState<PresupuestoItem[]>([]);
  const [clientes, setClientes] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState<string>("");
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

    if (!supabase) {
      setCargando(false);
      return;
    }

    const resCli = await supabase.from("clientes").select("nombre");
    if (!resCli.error && Array.isArray(resCli.data)) {
      setClientes(
        Array.from(
          new Set(
            resCli.data
              .map((r) =>
                String((r as Record<string, unknown>).nombre || "").trim()
              )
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
      setPresupuestos(
        resPre.data.map((row, idx) => {
          const o = row as Record<string, unknown>;
          const ls = Array.isArray(o.lineas)
            ? (o.lineas as LineaPresupuesto[])
            : [];
          const calc = calcPresupuesto(ls);
          return {
            id: String(o.id || `pre-${idx}`),
            numero: String(o.numero || `PRE-2026-${idx + 1}`),
            cliente: String(o.cliente || "Cliente"),
            obra: String(o.obra || ""),
            fecha: String(o.fecha || hoy),
            validez: String(o.validez || "30 días"),
            estado: String(o.estado || "Pendiente") as EstadoPresupuesto,
            notas: String(o.notas || ""),
            base: Number(o.base ?? calc.base),
            ivaTotal: Number(o.iva_total ?? calc.ivaTotal),
            total: Number(o.total ?? calc.total),
            lineas: ls,
          };
        })
      );
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return presupuestos;
    return presupuestos.filter(
      (p) =>
        p.numero.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
        p.obra.toLowerCase().includes(q)
    );
  }, [presupuestos, busqueda]);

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
      setNumero(`PRE-2026-${String(presupuestos.length + 1).padStart(3, "0")}`);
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

  const handleGuardarPresupuesto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim() || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const calc = calcPresupuesto(lineas);
    const nuevo: PresupuestoItem = {
      id: editandoId || `pre-${numero.trim() || presupuestos.length + 1}`,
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
          const { error } = await supabase.from("presupuestos").insert({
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
          });
          if (error) {
            setAviso({
              tipo: "error",
              texto: `Error al guardar presupuesto: ${error.message}`,
            });
            return;
          }
        }
      }
      setPresupuestos((prev) =>
        editandoId
          ? prev.map((p) => (p.id === editandoId ? nuevo : p))
          : [nuevo, ...prev]
      );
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
      id: `fac-${numFac}`,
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
      setPresupuestos((prev) => prev.filter((p) => p.id !== id));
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
      <div className="space-y-6">
        {aviso && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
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
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#E8E4DA]">
              <button
                type="button"
                onClick={() => {
                  setVistaActiva("listado");
                  setEditandoId(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F8F7F4] border border-[#E8E4DA] text-xs font-semibold text-[#27272A] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado</span>
              </button>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#7D6A2A]" />
                <span className="text-xs font-bold text-[#27272A]">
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
              className="bg-white rounded-2xl border border-[#E8E4DA] p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Nº Presupuesto
                  </label>
                  <input
                    type="text"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Cliente *</label>
                  <input
                    type="text"
                    required
                    list="lista-clientes-pre"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Obra</label>
                  <input
                    type="text"
                    value={obra}
                    onChange={(e) => setObra(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Fecha</label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Validez</label>
                  <input
                    type="text"
                    value={validez}
                    onChange={(e) => setValidez(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Estado</label>
                  <select
                    value={estado}
                    onChange={(e) =>
                      setEstado(e.target.value as EstadoPresupuesto)
                    }
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Aceptado">Aceptado</option>
                    <option value="Rechazado">Rechazado</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Líneas</span>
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
                    className="text-xs font-semibold underline cursor-pointer"
                  >
                    + Añadir línea
                  </button>
                </div>
                {lineas.map((l) => (
                  <div
                    key={l.id}
                    className="grid grid-cols-12 gap-2 items-center"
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
                      className="col-span-12 sm:col-span-5 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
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
                      className="col-span-3 sm:col-span-2 px-2 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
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
                      className="col-span-4 sm:col-span-2 px-2 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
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
                      className="col-span-3 sm:col-span-2 px-2 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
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
                        className="p-1 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Notas</label>
                <input
                  type="text"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => {
                    setVistaActiva("listado");
                    setEditandoId(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#F8F7F4] rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#27272A] text-white rounded-xl cursor-pointer"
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
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#E8E4DA]">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
                <input
                  type="text"
                  placeholder="Buscar presupuesto, cliente u obra..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void cargarDatos();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FCFBF8] border border-[#E8E4DA] text-xs font-medium cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormulario()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27272A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo presupuesto</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E8E4DA] overflow-x-auto overflow-y-visible min-h-[260px]">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FCFBF8] border-b border-[#E8E4DA] text-[#7A7A82] uppercase text-[10px]">
                    <th className="py-3 px-4">Número</th>
                    <th className="py-3 px-4">Fecha</th>
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4">Obra</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Base</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {filtrados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 px-4 text-center text-[#686870]"
                      >
                        No hay presupuestos todavía.
                      </td>
                    </tr>
                  ) : (
                    filtrados.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FCFBF8]">
                        <td className="py-3 px-4 font-semibold text-[#27272A]">
                          {p.numero}
                        </td>
                        <td className="py-3 px-4 text-[#5A5A62]">{p.fecha}</td>
                        <td className="py-3 px-4 font-medium text-[#27272A]">
                          {p.cliente}
                        </td>
                        <td className="py-3 px-4 text-[#5A5A62]">
                          {p.obra || "—"}
                        </td>
                        <td className="py-3 px-4 font-semibold">{p.estado}</td>
                        <td className="py-3 px-4 text-right">{fmtEuro(p.base)}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#27272A]">
                          {fmtEuro(p.total)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => abrirFormulario(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E8E4DA] bg-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void generarPdfPresupuesto(p);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E8E4DA] bg-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void handleConvertirAFactura(p);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FCF9EE] border border-[#E5D6A3] text-[11px] font-semibold text-[#5C4D1E] cursor-pointer"
                          >
                            <ArrowRightCircle className="w-3 h-3" />
                            <span>A factura</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void handleEliminar(p.id);
                            }}
                            className="p-1 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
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