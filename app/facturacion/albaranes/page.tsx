"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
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
} from "lucide-react";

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

export default function AlbaranesPage() {
  const [albaranes, setAlbaranes] = useState<AlbaranRegistro[]>([]);
  const [obras, setObras] = useState<ObraRef[]>([]);
  const [clientes, setClientes] = useState<string[]>([]);
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState<string>("");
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

  const filtrados = useMemo(() => {
    return albaranes.filter((a) => {
      const okEst = filtroEstado === "todos" || a.estado === filtroEstado;
      const q = busqueda.trim().toLowerCase();
      const okQ =
        !q ||
        a.numero.toLowerCase().includes(q) ||
        a.obra.toLowerCase().includes(q) ||
        a.cliente.toLowerCase().includes(q) ||
        a.operario.toLowerCase().includes(q);
      return okEst && okQ;
    });
  }, [albaranes, filtroEstado, busqueda]);

  const handleSeleccionObra = (nombreObra: string) => {
    setObra(nombreObra);
    const match = obras.find((o) => o.nombre === nombreObra);
    if (match?.cliente) setCliente(match.cliente);
  };

  const abrirFormularioAlbaran = (alb?: AlbaranRegistro) => {
    const hoy = fechaActualClienteISO();
    setDetalleId(null);
    if (alb) {
      setEditandoId(alb.id);
      setNumero(alb.numero);
      setObra(alb.obra);
      setCliente(alb.cliente);
      setOperario(alb.operario);
      setFecha(alb.fecha || hoy);
      setHoras(String(alb.horas ?? 8));
      setNotas(alb.notas || "");
      setLineas(
        alb.lineas.length > 0
          ? alb.lineas.map((l, idx) => ({
              ...l,
              id: l.id || `ae-${idx}-${Date.now()}`,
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

  const handleFacturarSeleccionados = async () => {
    if (seleccionados.length === 0 || guardando) return;
    setGuardando(true);
    setAviso(null);

    const hoy = fechaActualClienteISO();
    const selItems = albaranes.filter((a) => seleccionados.includes(a.id));
    const numFac = `FAC-${188 + seleccionados.length}-26`;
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
          .in("id", seleccionados);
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
          seleccionados.includes(a.id) ? { ...a, estado: "facturado" } : a
        )
      );
      setSeleccionados([]);
      if (typeof window !== "undefined") {
        sessionStorage.removeItem(STORAGE_SELECCION_ALB_KEY);
      }
      setAviso({
        tipo: "ok",
        texto: `Enviados ${selItems.length} albarán(es) a Facturación (${numFac}) para aplicar precios desde la base de datos.`,
      });
    } finally {
      setGuardando(false);
    }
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

  return (
    <ModuloShell
      titulo="Albaranes"
      descripcion="Crea y edita albaranes operativos sin precios, genera PDF con LOGO.png y envíalos a Facturación."
      soloOperarioPermitido={true}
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
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200">
              <button
                type="button"
                onClick={() => {
                  setVistaActiva("listado");
                  setEditandoId(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F8F7F4] border border-stone-200 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado</span>
              </button>
              <span className="text-xs font-bold text-[#27272A]">
                {editandoId
                  ? `Editando albarán ${numero}`
                  : "Nuevo albarán (sin precios)"}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                void handleGuardarAlbaran(e);
              }}
              className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Obra</label>
                  <select
                    value={obra}
                    onChange={(e) => handleSeleccionObra(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  >
                    <option value="">Selecciona una obra</option>
                    {obras.map((o) => (
                      <option key={o.nombre} value={o.nombre}>
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Cliente *</label>
                  <input
                    type="text"
                    required
                    list="lista-clientes-alb"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Nº Albarán</label>
                  <input
                    type="text"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Fecha</label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Horas</label>
                  <input
                    type="number"
                    step="0.5"
                    value={horas}
                    onChange={(e) => setHoras(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    Conceptos y trabajos
                  </span>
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
                    className="text-xs font-semibold underline cursor-pointer"
                  >
                    + Añadir concepto
                  </button>
                </div>
                {lineas.map((l) => (
                  <div
                    key={l.id}
                    className="grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      placeholder="Concepto o trabajo realizado"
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
                      className="col-span-8 sm:col-span-9 px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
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
                      className="col-span-2 px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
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
                  className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl"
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
                  <span>{guardando ? "Guardando..." : "Guardar albarán"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : albaranDetalle ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDetalleId(null)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a albaranes</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => abrirFormularioAlbaran(albaranDetalle)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void generarPdfAlbaranSinPrecios(albaranDetalle);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27272A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar PDF</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5D6A3] p-6 space-y-4">
              <div className="flex items-center gap-3 border-b border-[#EFECE4] pb-4">
                <img
                  src="/LOGO.png"
                  alt="Llabrés Pocoví"
                  className="w-11 h-11 rounded-xl object-contain bg-[#FCF9EE] border border-[#E5D6A3] p-1"
                />
                <div>
                  <h2 className="text-base font-bold text-[#27272A]">
                    {albaranDetalle.numero} ·{" "}
                    {albaranDetalle.obra || albaranDetalle.cliente}
                  </h2>
                  <p className="text-xs text-[#5A5A62]">
                    Cliente: {albaranDetalle.cliente} · Fecha:{" "}
                    {albaranDetalle.fecha} · {albaranDetalle.horas} h
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                {albaranDetalle.lineas.map((l, idx) => (
                  <div
                    key={l.id || idx}
                    className="flex items-center justify-between py-2 px-3 rounded-xl bg-[#FCFBF8] border border-[#EFECE4]"
                  >
                    <span className="font-medium text-[#27272A]">
                      {l.concepto || "Trabajo"}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {l.cantidad}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(["todos", "pendiente", "facturado"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFiltroEstado(st)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                      filtroEstado === st
                        ? "bg-[#F7F1DC] text-[#27272A] border border-[#E5D6A3]"
                        : "bg-white text-[#5A5A62] border border-stone-200"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {seleccionados.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleFacturarSeleccionados();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs font-medium cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormularioAlbaran()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27272A] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo albarán</span>
                </button>
              </div>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
              <input
                type="text"
                placeholder="Buscar albarán, obra o cliente..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-x-auto overflow-y-visible min-h-[240px]">
              {filtrados.map((alb) => {
                const sel = seleccionados.includes(alb.id);
                return (
                  <div
                    key={alb.id}
                    className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        {alb.estado === "pendiente" && (
                          <button
                            type="button"
                            onClick={() =>
                              setSeleccionados((prev) =>
                                prev.includes(alb.id)
                                  ? prev.filter((x) => x !== alb.id)
                                  : [...prev, alb.id]
                              )
                            }
                            className="mt-0.5 text-[#5A5A62] cursor-pointer"
                          >
                            {sel ? (
                              <CheckSquare className="w-4 h-4 text-[#27272A]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <div>
                          <span className="text-[11px] font-mono text-[#7A7A82]">
                            {alb.numero}
                          </span>
                          <h3 className="text-sm font-bold text-[#27272A]">
                            {alb.obra || alb.cliente}
                          </h3>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#FCF9EE] border border-[#E5D6A3] text-[#5C4D1E]">
                        {alb.estado}
                      </span>
                    </div>

                    <p className="text-xs text-[#5A5A62]">
                      Cliente: <strong>{alb.cliente}</strong> · {alb.fecha}
                    </p>
                    <p className="text-xs text-[#686870] line-clamp-2">
                      {alb.lineas
                        .map((l) => l.concepto)
                        .filter(Boolean)
                        .join(", ") || "Sin conceptos"}
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-[#EFECE4]">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setDetalleId(alb.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#27272A] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver / PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirFormularioAlbaran(alb)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A5A62] hover:text-[#27272A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void handleEliminar(alb.id);
                        }}
                        className="p-1 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <datalist id="lista-clientes-alb">
          {clientes.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
    </ModuloShell>
  );
}
