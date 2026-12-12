"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import ModuloShell from "../components/ModuloShell";
import {
  FileText,
  Plus,
  Search,
  ArrowLeft,
  Save,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

type RolInterno = "admin" | "jefe" | "operario";
type EstadoInforme = "pendiente" | "facturado";

interface LineaConcepto {
  descripcion: string;
  cantidad: number;
  precio: number;
  iva: number;
}

interface InformeDiario {
  id: string;
  numero: string;
  cliente: string;
  obra: string;
  operario: string;
  vehiculo: string;
  trabajo_realizado: string;
  notas: string;
  fecha: string;
  horas: number;
  precio_hora: number;
  base_imponible: number;
  importe_iva: number;
  importe: number;
  estado: EstadoInforme;
  lineas: LineaConcepto[];
}

interface FormularioInforme {
  numero: string;
  cliente: string;
  obra: string;
  operario: string;
  vehiculo: string;
  trabajo_realizado: string;
  notas: string;
  fecha: string;
  horas: string;
  precio_hora: string;
  estado: EstadoInforme;
  lineas: LineaConcepto[];
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function normalizarEstado(valor: string | null | undefined): EstadoInforme {
  const limpio = (valor || "").trim().toLowerCase();
  return limpio === "facturado" ? "facturado" : "pendiente";
}

function obtenerFechaHoyISO(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function calcularTotales(
  horasNum: number,
  precioHoraNum: number,
  lineas: LineaConcepto[]
): { base: number; iva: number; total: number } {
  const horasImporte = Math.max(0, horasNum) * Math.max(0, precioHoraNum);
  let baseLineas = 0;
  let ivaLineas = 0;

  for (const l of lineas) {
    const sub =
      Math.max(0, Number(l.cantidad) || 0) * Math.max(0, Number(l.precio) || 0);
    const pctIva = Math.max(0, Number(l.iva) || 0);
    baseLineas += sub;
    ivaLineas += sub * (pctIva / 100);
  }

  const base = Number((horasImporte + baseLineas).toFixed(2));
  const iva = Number(ivaLineas.toFixed(2));
  const total = Number((base + iva).toFixed(2));
  return { base, iva, total };
}

function normalizarFilaInforme(
  raw: Record<string, unknown>,
  index: number
): InformeDiario {
  const lineasRaw = Array.isArray(raw.lineas) ? raw.lineas : [];
  const lineas: LineaConcepto[] =
    lineasRaw.length > 0
      ? lineasRaw.map((item) => {
          const obj = (item || {}) as Record<string, unknown>;
          return {
            descripcion: String(obj.descripcion || ""),
            cantidad: Number(obj.cantidad ?? 1) || 0,
            precio: Number(obj.precio ?? 0) || 0,
            iva: Number(obj.iva ?? 21) || 0,
          };
        })
      : [{ descripcion: "", cantidad: 1, precio: 0, iva: 21 }];

  const horas = Number(raw.horas ?? 0) || 0;
  const precioHora = Number(raw.precio_hora ?? raw.precioHora ?? 0) || 0;
  const calculado = calcularTotales(horas, precioHora, lineas);

  const importeGuardado = Number(raw.importe ?? raw.total ?? 0);
  const totalFinal = importeGuardado > 0 ? importeGuardado : calculado.total;

  return {
    id: String(raw.id ?? `inf-${index + 1}`),
    numero: String(raw.numero || `0138${16 + index}`),
    cliente: String(raw.cliente || "Cliente sin asignar"),
    obra: String(raw.obra || ""),
    operario: String(raw.operario || ""),
    vehiculo: String(raw.vehiculo || ""),
    trabajo_realizado: String(
      raw.trabajo_realizado || raw.trabajoRealizado || raw.concepto || ""
    ),
    notas: String(raw.notas || ""),
    fecha: String(raw.fecha || ""),
    horas,
    precio_hora: precioHora,
    base_imponible: Number(raw.base_imponible ?? calculado.base) || calculado.base,
    importe_iva: Number(raw.importe_iva ?? calculado.iva) || calculado.iva,
    importe: totalFinal,
    estado: normalizarEstado(String(raw.estado || "pendiente")),
    lineas,
  };
}

function crearFormularioVacio(
  siguienteNum: number,
  fechaISO: string
): FormularioInforme {
  return {
    numero: String(13815 + siguienteNum).padStart(6, "0"),
    cliente: "",
    obra: "",
    operario: "",
    vehiculo: "",
    trabajo_realizado: "",
    notas: "",
    fecha: fechaISO,
    horas: "",
    precio_hora: "",
    estado: "pendiente",
    lineas: [{ descripcion: "", cantidad: 1, precio: 0, iva: 21 }],
  };
}

export default function InformesDiariosPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("jefe");
  const [informes, setInformes] = useState<InformeDiario[]>([]);
  const [tablaOrigen, setTablaOrigen] = useState<string>("informes_diarios");
  const [nombresObras, setNombresObras] = useState<string[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [tablaPendiente, setTablaPendiente] = useState<boolean>(false);
  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | EstadoInforme>(
    "todos"
  );

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [formNuevo, setFormNuevo] = useState<FormularioInforme>(() =>
    crearFormularioVacio(1, "")
  );

  const [informeSeleccionadoId, setInformeSeleccionadoId] = useState<
    string | null
  >(null);
  const [borradorInforme, setBorradorInforme] =
    useState<FormularioInforme | null>(null);

  const puedeEditarTodo = rolActual === "admin";

  const informeSeleccionado = useMemo(
    () => informes.find((item) => item.id === informeSeleccionadoId) || null,
    [informes, informeSeleccionadoId]
  );

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAviso(null);

    if (!supabase) {
      setAviso({
        tipo: "info",
        texto: "Supabase no está configurado en el entorno.",
      });
      setCargando(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", user.id)
        .single();
      setRolActual(normalizarRol(profile?.rol));
    }

    const resObras = await supabase.from("obras").select("nombre, codigo");
    if (!resObras.error && Array.isArray(resObras.data)) {
      const listaNombres = resObras.data
        .map((row) =>
          String((row as Record<string, unknown>).nombre || "").trim()
        )
        .filter(Boolean);
      setNombresObras(Array.from(new Set(listaNombres)));
    }

    const candidatasTabla = ["informes_diarios", "albaranes"];
    let cargadaCorrectamente = false;
    let ultimoError: { code?: string; message?: string } | null = null;

    for (const nombreTabla of candidatasTabla) {
      const ordenados = await supabase
        .from(nombreTabla)
        .select("*")
        .order("created_at", { ascending: false });

      if (!ordenados.error) {
        const filas = (ordenados.data || []).map((row, idx) =>
          normalizarFilaInforme(row as Record<string, unknown>, idx)
        );
        setInformes(filas);
        setTablaOrigen(nombreTabla);
        setTablaPendiente(false);
        cargadaCorrectamente = true;
        break;
      }

      const sinOrden = await supabase.from(nombreTabla).select("*");
      if (!sinOrden.error) {
        const filas = (sinOrden.data || []).map((row, idx) =>
          normalizarFilaInforme(row as Record<string, unknown>, idx)
        );
        setInformes(filas);
        setTablaOrigen(nombreTabla);
        setTablaPendiente(false);
        cargadaCorrectamente = true;
        break;
      }

      ultimoError = sinOrden.error;
    }

    if (!cargadaCorrectamente) {
      const msg = String(ultimoError?.message || "").toLowerCase();
      if (
        ultimoError?.code === "PGRST205" ||
        msg.includes("could not find the table")
      ) {
        setTablaPendiente(true);
        setAviso({
          tipo: "info",
          texto:
            "La tabla 'public.informes_diarios' aún no está creada en Supabase. Puedes crear y revisar informes diarios en pantalla o crear la tabla cuando quieras persistirlos.",
        });
      } else if (ultimoError?.message) {
        setAviso({
          tipo: "error",
          texto: `No se pudieron cargar los informes diarios: ${ultimoError.message}`,
        });
      }
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (!informeSeleccionado) {
      setBorradorInforme(null);
      return;
    }

    setBorradorInforme({
      numero: informeSeleccionado.numero,
      cliente: informeSeleccionado.cliente,
      obra: informeSeleccionado.obra,
      operario: informeSeleccionado.operario,
      vehiculo: informeSeleccionado.vehiculo,
      trabajo_realizado: informeSeleccionado.trabajo_realizado,
      notas: informeSeleccionado.notas,
      fecha: informeSeleccionado.fecha,
      horas: String(informeSeleccionado.horas || ""),
      precio_hora: String(informeSeleccionado.precio_hora || ""),
      estado: informeSeleccionado.estado,
      lineas:
        informeSeleccionado.lineas.length > 0
          ? informeSeleccionado.lineas.map((l) => ({ ...l }))
          : [{ descripcion: "", cantidad: 1, precio: 0, iva: 21 }],
    });
  }, [informeSeleccionado]);

  const abrirModalNuevo = () => {
    if (!puedeEditarTodo) return;
    setFormNuevo(crearFormularioVacio(informes.length + 1, obtenerFechaHoyISO()));
    setModalAbierto(true);
  };

  function actualizarLinea(
    lista: LineaConcepto[],
    idx: number,
    campo: keyof LineaConcepto,
    valor: string
  ): LineaConcepto[] {
    return lista.map((item, i) => {
      if (i !== idx) return item;
      if (campo === "descripcion") {
        return { ...item, descripcion: valor };
      }
      return { ...item, [campo]: Number(valor) || 0 };
    });
  }

  function agregarLinea(lista: LineaConcepto[]): LineaConcepto[] {
    return [...lista, { descripcion: "", cantidad: 1, precio: 0, iva: 21 }];
  }

  function quitarLinea(lista: LineaConcepto[], idx: number): LineaConcepto[] {
    if (lista.length <= 1) {
      return [{ descripcion: "", cantidad: 1, precio: 0, iva: 21 }];
    }
    return lista.filter((_, i) => i !== idx);
  }

  const totalesNuevo = useMemo(
    () =>
      calcularTotales(
        Number(formNuevo.horas) || 0,
        Number(formNuevo.precio_hora) || 0,
        formNuevo.lineas
      ),
    [formNuevo.horas, formNuevo.precio_hora, formNuevo.lineas]
  );

  const totalesBorrador = useMemo(
    () =>
      borradorInforme
        ? calcularTotales(
            Number(borradorInforme.horas) || 0,
            Number(borradorInforme.precio_hora) || 0,
            borradorInforme.lineas
          )
        : { base: 0, iva: 0, total: 0 },
    [borradorInforme]
  );

  const handleCrearInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeEditarTodo || guardando) return;
    if (!formNuevo.cliente.trim()) return;

    setGuardando(true);
    setAviso(null);

    const horasNum = Number(formNuevo.horas) || 0;
    const precioHoraNum = Number(formNuevo.precio_hora) || 0;
    const calc = calcularTotales(horasNum, precioHoraNum, formNuevo.lineas);
    const fechaISO = formNuevo.fecha || obtenerFechaHoyISO();

    const payload: Omit<InformeDiario, "id"> = {
      numero:
        formNuevo.numero.trim() ||
        String(13815 + informes.length + 1).padStart(6, "0"),
      cliente: formNuevo.cliente.trim(),
      obra: formNuevo.obra.trim(),
      operario: formNuevo.operario.trim(),
      vehiculo: formNuevo.vehiculo.trim(),
      trabajo_realizado: formNuevo.trabajo_realizado.trim(),
      notas: formNuevo.notas.trim(),
      fecha: fechaISO,
      horas: horasNum,
      precio_hora: precioHoraNum,
      base_imponible: calc.base,
      importe_iva: calc.iva,
      importe: calc.total,
      estado: formNuevo.estado,
      lineas: formNuevo.lineas,
    };

    try {
      let nuevoId = String(Date.now());

      if (supabase && !tablaPendiente) {
        const { data, error } = await supabase
          .from(tablaOrigen)
          .insert(payload)
          .select("*")
          .single();

        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo guardar el informe diario en Supabase: ${error.message}`,
          });
          return;
        }
        if (data?.id) {
          nuevoId = String(data.id);
        }
      }

      const creado: InformeDiario = { ...payload, id: nuevoId };
      setInformes((prev) => [creado, ...prev]);
      setModalAbierto(false);
      setAviso({
        tipo: "ok",
        texto: `Informe diario Nº ${creado.numero} guardado correctamente.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarCambiosInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !puedeEditarTodo ||
      !informeSeleccionado ||
      !borradorInforme ||
      guardando
    )
      return;
    if (!borradorInforme.cliente.trim()) return;

    setGuardando(true);
    setAviso(null);

    const horasNum = Number(borradorInforme.horas) || 0;
    const precioHoraNum = Number(borradorInforme.precio_hora) || 0;
    const calc = calcularTotales(horasNum, precioHoraNum, borradorInforme.lineas);
    const fechaISO = borradorInforme.fecha || obtenerFechaHoyISO();

    const payload: Omit<InformeDiario, "id"> = {
      numero: borradorInforme.numero.trim() || informeSeleccionado.numero,
      cliente: borradorInforme.cliente.trim(),
      obra: borradorInforme.obra.trim(),
      operario: borradorInforme.operario.trim(),
      vehiculo: borradorInforme.vehiculo.trim(),
      trabajo_realizado: borradorInforme.trabajo_realizado.trim(),
      notas: borradorInforme.notas.trim(),
      fecha: fechaISO,
      horas: horasNum,
      precio_hora: precioHoraNum,
      base_imponible: calc.base,
      importe_iva: calc.iva,
      importe: calc.total,
      estado: borradorInforme.estado,
      lineas: borradorInforme.lineas,
    };

    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase
          .from(tablaOrigen)
          .update(payload)
          .eq("id", informeSeleccionado.id);

        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo actualizar el informe diario en Supabase: ${error.message}`,
          });
          return;
        }
      }

      const actualizado: InformeDiario = {
        ...payload,
        id: informeSeleccionado.id,
      };
      setInformes((prev) =>
        prev.map((item) =>
          item.id === informeSeleccionado.id ? actualizado : item
        )
      );
      setAviso({
        tipo: "ok",
        texto: `Cambios guardados en el informe diario Nº ${actualizado.numero}.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarInforme = async (inf: InformeDiario) => {
    if (!puedeEditarTodo || guardando) return;
    setGuardando(true);
    setAviso(null);

    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase
          .from(tablaOrigen)
          .delete()
          .eq("id", inf.id);

        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo eliminar el informe diario: ${error.message}`,
          });
          return;
        }
      }

      setInformes((prev) => prev.filter((item) => item.id !== inf.id));
      if (informeSeleccionadoId === inf.id) {
        setInformeSeleccionadoId(null);
      }
      setAviso({
        tipo: "ok",
        texto: `Informe diario Nº ${inf.numero} eliminado.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const informesFiltrados = useMemo(() => {
    return informes.filter((inf) => {
      const cumpleEstado =
        filtroEstado === "todos" || inf.estado === filtroEstado;
      const q = busqueda.trim().toLowerCase();
      const cumpleBusqueda =
        !q ||
        inf.cliente.toLowerCase().includes(q) ||
        inf.obra.toLowerCase().includes(q) ||
        inf.numero.toLowerCase().includes(q) ||
        inf.operario.toLowerCase().includes(q) ||
        inf.trabajo_realizado.toLowerCase().includes(q);
      return cumpleEstado && cumpleBusqueda;
    });
  }, [informes, filtroEstado, busqueda]);

  const totalPendienteFacturar = useMemo(
    () =>
      informes
        .filter((item) => item.estado === "pendiente")
        .reduce((acc, curr) => acc + curr.importe, 0),
    [informes]
  );

  return (
    <ModuloShell
      titulo={
        informeSeleccionado
          ? `Informe diario Nº ${informeSeleccionado.numero}`
          : "Informes diarios"
      }
      descripcion={
        informeSeleccionado
          ? `Parte operativo · Cliente: ${informeSeleccionado.cliente}${
              informeSeleccionado.obra ? ` · Obra: ${informeSeleccionado.obra}` : ""
            }`
          : "Partes y entregas diarias de Llabrés Pocoví (independiente del control horario legal de fichajes)."
      }
      soloOperarioPermitido={true}
    >
      <div className="space-y-6">
        {aviso && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : aviso.tipo === "info"
                ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#ECE4C6]"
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

        {/* VISTA DETALLE / EDICIÓN DE INFORME DIARIO */}
        {informeSeleccionado && borradorInforme ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setInformeSeleccionadoId(null)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#27272A] hover:bg-[#FCFBF8] bg-white px-4 py-2 rounded-xl border border-[#E8E4DA] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a informes diarios</span>
              </button>

              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border ${
                    informeSeleccionado.estado === "pendiente"
                      ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#E5D6A3]"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  {informeSeleccionado.estado}
                </span>

                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={() => handleEliminarInforme(informeSeleccionado)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-rose-50 text-[#5A5A62] hover:text-rose-700 border border-[#E8E4DA] hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            </div>

            <form
              onSubmit={handleGuardarCambiosInforme}
              className="bg-white p-6 rounded-2xl border border-[#E8E4DA] space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFECE4] pb-4">
                <div>
                  <p className="text-[11px] font-mono font-bold text-[#7A7A82]">
                    INFORME DIARIO Nº {informeSeleccionado.numero}
                  </p>
                  <h2 className="text-lg font-bold text-[#27272A]">
                    {informeSeleccionado.cliente}
                  </h2>
                </div>

                <div className="bg-[#FCFBF8] px-4 py-2.5 rounded-xl border border-[#E8E4DA] text-right tabular-nums">
                  <p className="text-[10px] uppercase font-semibold text-[#7A7A82]">
                    Total con IVA
                  </p>
                  <p className="text-base font-bold text-[#27272A]">
                    {totalesBorrador.total.toLocaleString("es-ES", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Nº Informe diario
                  </label>
                  <input
                    type="text"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.numero}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        numero: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Día / Fecha
                  </label>
                  <input
                    type="date"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.fecha}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        fecha: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Estado
                  </label>
                  <select
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.estado}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        estado: e.target.value as EstadoInforme,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  >
                    <option value="pendiente">Pendiente</option>
                    <option value="facturado">Facturado</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Cliente
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.cliente}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        cliente: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    En la Obra
                  </label>
                  <input
                    type="text"
                    list="lista-obras-informe"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.obra}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        obra: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Operario
                  </label>
                  <input
                    type="text"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.operario}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        operario: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Vehículo / Matrícula
                  </label>
                  <input
                    type="text"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.vehiculo}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        vehiculo: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Horas
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.horas}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        horas: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Precio / hora (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    disabled={!puedeEditarTodo}
                    value={borradorInforme.precio_hora}
                    onChange={(e) =>
                      setBorradorInforme({
                        ...borradorInforme,
                        precio_hora: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#27272A]">
                  Trabajos a realizar / Trabajo realizado
                </label>
                <textarea
                  rows={3}
                  disabled={!puedeEditarTodo}
                  value={borradorInforme.trabajo_realizado}
                  onChange={(e) =>
                    setBorradorInforme({
                      ...borradorInforme,
                      trabajo_realizado: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#27272A]">
                  Notas
                </label>
                <textarea
                  rows={2}
                  disabled={!puedeEditarTodo}
                  value={borradorInforme.notas}
                  onChange={(e) =>
                    setBorradorInforme({
                      ...borradorInforme,
                      notas: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] disabled:opacity-70"
                />
              </div>

              {puedeEditarTodo && (
                <div className="pt-4 border-t border-[#EFECE4] flex justify-end">
                  <button
                    type="submit"
                    disabled={guardando}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{guardando ? "Guardando..." : "Guardar cambios"}</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        ) : (
          /* LISTADO PRINCIPAL DE INFORMES DIARIOS */
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A82]">
                  Entregas y partes
                </p>
                <p className="text-xs text-[#686870]">
                  {puedeEditarTodo
                    ? "Modo administración: crea informes diarios o entra en cualquiera para editarlo."
                    : "Consulta de informes diarios registrados."}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={cargarDatos}
                  disabled={cargando || guardando}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E4DA] bg-white hover:bg-[#FCFBF8] text-xs font-medium text-[#5A5A62] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>

                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={abrirModalNuevo}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nuevo informe diario</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Informes diarios
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {informes.length}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center text-[#7D6A2A]">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Pendiente de facturar
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {totalPendienteFacturar.toLocaleString("es-ES", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-800">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-[#E8E4DA]">
              <div className="flex flex-wrap items-center gap-2">
                {(["todos", "pendiente", "facturado"] as const).map((est) => (
                  <button
                    key={est}
                    type="button"
                    onClick={() => setFiltroEstado(est)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                      filtroEstado === est
                        ? "bg-[#F7F1DC] text-[#27272A] border border-[#E5D6A3]"
                        : "bg-[#F8F7F4] text-[#5A5A62] hover:bg-[#F3F1EC] border border-transparent"
                    }`}
                  >
                    {est}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
                <input
                  type="text"
                  placeholder="Buscar cliente, obra, número o trabajo..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                />
              </div>
            </div>

            {cargando ? (
              <div className="bg-white rounded-2xl border border-[#E8E4DA] p-10 text-center text-xs text-[#686870]">
                Cargando informes diarios...
              </div>
            ) : informesFiltrados.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E8E4DA] p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center mx-auto text-[#7D6A2A]">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#27272A]">
                    Todavía no hay informes diarios
                  </h3>
                  <p className="text-xs text-[#686870] max-w-sm mx-auto">
                    Crea un informe diario para documentar la entrega o parte de trabajo de Llabrés Pocoví.
                  </p>
                </div>
                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={abrirModalNuevo}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nuevo informe diario</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {informesFiltrados.map((inf) => (
                  <div
                    key={inf.id}
                    onClick={() => setInformeSeleccionadoId(inf.id)}
                    className="bg-white rounded-2xl border border-[#E8E4DA] p-5 flex flex-col justify-between space-y-4 hover:border-[#C7BEAA] transition-colors cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-mono text-[#7A7A82] font-semibold">
                            INFORME Nº {inf.numero}
                          </span>
                          <h3 className="text-sm font-bold text-[#27272A] mt-0.5">
                            {inf.cliente}
                          </h3>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border shrink-0 ${
                            inf.estado === "pendiente"
                              ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#E5D6A3]"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {inf.estado}
                        </span>
                      </div>

                      {inf.obra && (
                        <p className="text-xs text-[#5A5A62] truncate">
                          <span className="text-[#7A7A82]">En la obra:</span>{" "}
                          {inf.obra}
                        </p>
                      )}

                      {inf.trabajo_realizado && (
                        <p className="text-xs text-[#686870] line-clamp-2">
                          {inf.trabajo_realizado}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#EFECE4] text-xs tabular-nums">
                      <span className="text-[#7A7A82]">
                        {inf.fecha || "—"}
                        {inf.horas > 0 ? ` · ${inf.horas}h` : ""}
                      </span>
                      <span className="font-bold text-[#27272A]">
                        {inf.importe.toLocaleString("es-ES", {
                          style: "currency",
                          currency: "EUR",
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <datalist id="lista-obras-informe">
          {nombresObras.map((nombreObra) => (
            <option key={nombreObra} value={nombreObra} />
          ))}
        </datalist>

        {/* MODAL NUEVO INFORME DIARIO */}
        {modalAbierto && puedeEditarTodo && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl border border-[#E8E4DA] my-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#27272A]">
                    Nuevo informe diario
                  </h3>
                  <p className="text-xs text-[#686870]">
                    Registra el parte o entrega de Llabrés Pocoví y factúralo cuando corresponda.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-8 h-8 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE4] flex items-center justify-center text-[#5A5A62] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCrearInforme} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Nº Informe diario
                    </label>
                    <input
                      type="text"
                      value={formNuevo.numero}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, numero: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Cliente
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nombre del cliente"
                      value={formNuevo.cliente}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, cliente: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Día / Fecha
                    </label>
                    <input
                      type="date"
                      value={formNuevo.fecha}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, fecha: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      En la Obra
                    </label>
                    <input
                      type="text"
                      list="lista-obras-informe"
                      placeholder={
                        nombresObras.length > 0
                          ? "Selecciona o escribe una obra"
                          : "Sin obras creadas (escribe obra si aplica)"
                      }
                      value={formNuevo.obra}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, obra: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Operario
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Fran (OP.01)"
                      value={formNuevo.operario}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, operario: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Trabajos a realizar / realizado
                    </label>
                    <input
                      type="text"
                      placeholder="24 balas, 2 viajes..."
                      value={formNuevo.trabajo_realizado}
                      onChange={(e) =>
                        setFormNuevo({
                          ...formNuevo,
                          trabajo_realizado: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Vehículo
                    </label>
                    <input
                      type="text"
                      placeholder="Matrícula"
                      value={formNuevo.vehiculo}
                      onChange={(e) =>
                        setFormNuevo({ ...formNuevo, vehiculo: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Horas
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        placeholder="0"
                        value={formNuevo.horas}
                        onChange={(e) =>
                          setFormNuevo({ ...formNuevo, horas: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Precio/h (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0"
                        value={formNuevo.precio_hora}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            precio_hora: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-12 gap-2 text-[10px] font-semibold uppercase text-[#7A7A82]">
                    <span className="col-span-5">Concepto</span>
                    <span className="col-span-2">Cantidad</span>
                    <span className="col-span-3">Precio</span>
                    <span className="col-span-2">IVA %</span>
                  </div>

                  {formNuevo.lineas.map((linea, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        placeholder="Descripción"
                        value={linea.descripcion}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            lineas: actualizarLinea(
                              formNuevo.lineas,
                              idx,
                              "descripcion",
                              e.target.value
                            ),
                          })
                        }
                        className="col-span-5 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={linea.cantidad}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            lineas: actualizarLinea(
                              formNuevo.lineas,
                              idx,
                              "cantidad",
                              e.target.value
                            ),
                          })
                        }
                        className="col-span-2 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={linea.precio}
                        onChange={(e) =>
                          setFormNuevo({
                            ...formNuevo,
                            lineas: actualizarLinea(
                              formNuevo.lineas,
                              idx,
                              "precio",
                              e.target.value
                            ),
                          })
                        }
                        className="col-span-3 px-3 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                      />
                      <div className="col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          step="1"
                          value={linea.iva}
                          onChange={(e) =>
                            setFormNuevo({
                              ...formNuevo,
                              lineas: actualizarLinea(
                                formNuevo.lineas,
                                idx,
                                "iva",
                                e.target.value
                              ),
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                        />
                        {formNuevo.lineas.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormNuevo({
                                ...formNuevo,
                                lineas: quitarLinea(formNuevo.lineas, idx),
                              })
                            }
                            className="p-1.5 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                            title="Quitar línea"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setFormNuevo({
                          ...formNuevo,
                          lineas: agregarLinea(formNuevo.lineas),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8E4DA] bg-[#FCFBF8] hover:bg-[#F3F1EC] text-xs font-medium text-[#27272A] cursor-pointer self-start"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir línea</span>
                    </button>

                    <div className="bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl px-4 py-2.5 text-xs space-y-1 min-w-[210px] tabular-nums">
                      <div className="flex justify-between text-[#686870]">
                        <span>Base imponible</span>
                        <span>
                          {totalesNuevo.base.toLocaleString("es-ES", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{" "}
                          €
                        </span>
                      </div>
                      <div className="flex justify-between text-[#686870]">
                        <span>IVA</span>
                        <span>
                          {totalesNuevo.iva.toLocaleString("es-ES", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{" "}
                          €
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-[#27272A] border-t border-[#EFECE4] pt-1">
                        <span>Total</span>
                        <span>
                          {totalesNuevo.total.toLocaleString("es-ES", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{" "}
                          €
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Notas
                  </label>
                  <textarea
                    rows={2}
                    value={formNuevo.notas}
                    onChange={(e) =>
                      setFormNuevo({ ...formNuevo, notas: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#EFECE4]">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#5A5A62] bg-[#F8F7F4] hover:bg-[#EFECE4] rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                  >
                    {guardando ? "Guardando..." : "Guardar informe diario"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}