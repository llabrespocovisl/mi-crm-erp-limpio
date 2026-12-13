"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import ModuloShell from "../components/ModuloShell";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Euro,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Edit3,
  Save,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
  FileText,
} from "lucide-react";

type RolInterno = "admin" | "jefe" | "operario";
type EstadoObra = "activa" | "pausada" | "finalizada";
type PestanaObra = "resumen" | "albaranes" | "horas" | "facturacion";

interface Obra {
  id: string;
  codigo: string;
  nombre: string;
  cliente: string;
  ubicacion: string;
  estado: EstadoObra;
  presupuesto: number;
  horas_acumuladas: number;
  albaranes_count: number;
  fecha_inicio: string;
}

interface FormularioObra {
  codigo: string;
  nombre: string;
  cliente: string;
  ubicacion: string;
  estado: EstadoObra;
  presupuesto: string;
  horas_acumuladas: string;
  albaranes_count: string;
  fecha_inicio: string;
}

interface RegistroVinculado {
  id: string;
  titulo: string;
  detalle: string;
  fecha: string;
  importe: number;
  horas: number;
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

function normalizarEstado(valor: string | null | undefined): EstadoObra {
  const limpio = (valor || "").trim().toLowerCase();
  if (limpio === "finalizada" || limpio === "finalizado") return "finalizada";
  if (limpio === "pausada" || limpio === "pausado") return "pausada";
  return "activa";
}

function obtenerFechaHoyISO(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizarFilaObra(
  raw: Record<string, unknown>,
  index: number,
  anioPorDefecto: number
): Obra {
  return {
    id: String(raw.id ?? `obra-${index + 1}`),
    codigo: String(
      raw.codigo || `OBR-${anioPorDefecto}-${String(index + 1).padStart(3, "0")}`
    ),
    nombre: String(raw.nombre || "Obra sin nombre"),
    cliente: String(raw.cliente || "Cliente sin asignar"),
    ubicacion: String(raw.ubicacion || raw.ubicación || "Mallorca"),
    estado: normalizarEstado(String(raw.estado || "activa")),
    presupuesto: Number(raw.presupuesto ?? 0) || 0,
    horas_acumuladas:
      Number(raw.horas_acumuladas ?? raw.horasAcumuladas ?? 0) || 0,
    albaranes_count:
      Number(raw.albaranes_count ?? raw.albaranesCount ?? 0) || 0,
    fecha_inicio: String(raw.fecha_inicio || raw.fechaInicio || ""),
  };
}

function generarSiguienteCodigo(obrasActuales: Obra[], anio: number): string {
  const siguienteNum = obrasActuales.length + 1;
  return `OBR-${anio}-${String(siguienteNum).padStart(3, "0")}`;
}

export default function ObrasPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("jefe");
  const [obras, setObras] = useState<Obra[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [tablaPendiente, setTablaPendiente] = useState<boolean>(false);
  const [avisoEstado, setAvisoEstado] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [filtroEstado, setFiltroEstado] = useState<"todas" | EstadoObra>("todas");
  const [busqueda, setBusqueda] = useState<string>("");

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [formNueva, setFormNueva] = useState<FormularioObra>({
    codigo: "",
    nombre: "",
    cliente: "",
    ubicacion: "Mallorca",
    estado: "activa",
    presupuesto: "0",
    horas_acumuladas: "0",
    albaranes_count: "0",
    fecha_inicio: "",
  });

  const [obraSeleccionadaId, setObraSeleccionadaId] = useState<string | null>(null);
  const [pestanaDetalle, setPestanaDetalle] = useState<PestanaObra>("resumen");
  const [borradorObra, setBorradorObra] = useState<FormularioObra | null>(null);

  const [albaranesObra, setAlbaranesObra] = useState<RegistroVinculado[]>([]);
  const [gastosObra, setGastosObra] = useState<RegistroVinculado[]>([]);
  const [cargandoVinculados, setCargandoVinculados] = useState<boolean>(false);

  const puedeEditarTodo = rolActual === "admin";

  const obraSeleccionada = useMemo(
    () => obras.find((o) => o.id === obraSeleccionadaId) || null,
    [obras, obraSeleccionadaId]
  );

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAvisoEstado(null);

    if (!supabase) {
      setAvisoEstado({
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

    const anioActual = new Date().getFullYear();
    const { data, error } = await supabase
      .from("obras")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      const fallback = await supabase.from("obras").select("*");
      if (!fallback.error) {
        const filas = (fallback.data || []).map((row, idx) =>
          normalizarFilaObra(row as Record<string, unknown>, idx, anioActual)
        );
        setObras(filas);
        setTablaPendiente(false);
      } else {
        const msg = String(fallback.error.message || "").toLowerCase();
        if (
          fallback.error.code === "PGRST205" ||
          msg.includes("could not find the table")
        ) {
          setTablaPendiente(true);
          setAvisoEstado({
            tipo: "info",
            texto:
              "La tabla 'public.obras' aún no está disponible en Supabase. Revisa el esquema o conexión si necesitas persistir.",
          });
        } else {
          setAvisoEstado({
            tipo: "error",
            texto: `No se pudieron cargar las obras: ${fallback.error.message}`,
          });
        }
      }
      setCargando(false);
      return;
    }

    const filas = (data || []).map((row, idx) =>
      normalizarFilaObra(row as Record<string, unknown>, idx, anioActual)
    );
    setObras(filas);
    setTablaPendiente(false);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    if (!obraSeleccionada) {
      setBorradorObra(null);
      setAlbaranesObra([]);
      setGastosObra([]);
      return;
    }

    setBorradorObra({
      codigo: obraSeleccionada.codigo,
      nombre: obraSeleccionada.nombre,
      cliente: obraSeleccionada.cliente,
      ubicacion: obraSeleccionada.ubicacion,
      estado: obraSeleccionada.estado,
      presupuesto: String(obraSeleccionada.presupuesto),
      horas_acumuladas: String(obraSeleccionada.horas_acumuladas),
      albaranes_count: String(obraSeleccionada.albaranes_count),
      fecha_inicio: obraSeleccionada.fecha_inicio,
    });
  }, [obraSeleccionada]);

  const cargarVinculadosObra = useCallback(async (obra: Obra) => {
    if (!supabase) return;
    setCargandoVinculados(true);

    try {
      const encontradosAlbaranes: RegistroVinculado[] = [];
      for (const tabla of ["partes", "informes_diarios"]) {
        const res = await supabase.from(tabla).select("*").limit(50);
        if (!res.error && Array.isArray(res.data)) {
          for (const raw of res.data as Record<string, unknown>[]) {
            const textoFila = JSON.stringify(raw).toLowerCase();
            const coincideObra =
              (obra.nombre && textoFila.includes(obra.nombre.toLowerCase())) ||
              (obra.codigo && textoFila.includes(obra.codigo.toLowerCase())) ||
              String(raw.obra_id || "") === obra.id;

            if (coincideObra) {
              encontradosAlbaranes.push({
                id: String(raw.id ?? Math.random()),
                titulo: String(
                  raw.concepto ||
                    raw.titulo ||
                    raw.numero_albaran ||
                    raw.operario ||
                    tabla
                ),
                detalle: String(
                  raw.observaciones ||
                    raw.notas ||
                    raw.vehiculo ||
                    raw.cliente ||
                    "Registro operativo"
                ),
                fecha: String(raw.fecha || raw.created_at || "").slice(0, 10),
                importe: Number(raw.importe ?? raw.total ?? 0) || 0,
                horas: Number(raw.horas ?? raw.horas_trabajadas ?? 0) || 0,
              });
            }
          }
        }
      }
      setAlbaranesObra(encontradosAlbaranes);

      const encontradosGastos: RegistroVinculado[] = [];
      const resGastos = await supabase.from("gastos").select("*").limit(50);
      if (!resGastos.error && Array.isArray(resGastos.data)) {
        for (const raw of resGastos.data as Record<string, unknown>[]) {
          const textoFila = JSON.stringify(raw).toLowerCase();
          const coincideObra =
            (obra.nombre && textoFila.includes(obra.nombre.toLowerCase())) ||
            (obra.codigo && textoFila.includes(obra.codigo.toLowerCase())) ||
            String(raw.obra_id || "") === obra.id;

          if (coincideObra) {
            encontradosGastos.push({
              id: String(raw.id ?? Math.random()),
              titulo: String(raw.concepto || raw.proveedor || "Gasto"),
              detalle: String(raw.categoria || raw.notas || "Gasto de obra"),
              fecha: String(raw.fecha || raw.created_at || "").slice(0, 10),
              importe: Number(raw.importe ?? raw.total ?? raw.monto ?? 0) || 0,
              horas: 0,
            });
          }
        }
      }
      setGastosObra(encontradosGastos);
    } finally {
      setCargandoVinculados(false);
    }
  }, []);

  const abrirDetalleObra = (obra: Obra, tab: PestanaObra = "resumen") => {
    setPestanaDetalle(tab);
    setObraSeleccionadaId(obra.id);
    setAvisoEstado(null);
    cargarVinculadosObra(obra);
  };

  const abrirModalNueva = () => {
    if (!puedeEditarTodo) return;
    const hoyISO = obtenerFechaHoyISO();
    const anioActual = new Date().getFullYear();
    setFormNueva({
      codigo: generarSiguienteCodigo(obras, anioActual),
      nombre: "",
      cliente: "",
      ubicacion: "Mallorca",
      estado: "activa",
      presupuesto: "",
      horas_acumuladas: "0",
      albaranes_count: "0",
      fecha_inicio: hoyISO,
    });
    setModalAbierto(true);
  };

  const handleCrearObra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeEditarTodo || guardando) return;
    if (!formNueva.nombre.trim() || !formNueva.cliente.trim()) return;

    setGuardando(true);
    setAvisoEstado(null);

    const hoyISO = obtenerFechaHoyISO();
    const anioActual = new Date().getFullYear();

    const payload: Omit<Obra, "id"> = {
      codigo:
        formNueva.codigo.trim() || generarSiguienteCodigo(obras, anioActual),
      nombre: formNueva.nombre.trim(),
      cliente: formNueva.cliente.trim(),
      ubicacion: formNueva.ubicacion.trim() || "Mallorca",
      estado: formNueva.estado,
      presupuesto: Number(formNueva.presupuesto) || 0,
      horas_acumuladas: Number(formNueva.horas_acumuladas) || 0,
      albaranes_count: Number(formNueva.albaranes_count) || 0,
      fecha_inicio: formNueva.fecha_inicio || hoyISO,
    };

    try {
      let nuevoId = String(Date.now());

      if (supabase && !tablaPendiente) {
        const { data, error } = await supabase
          .from("obras")
          .insert(payload)
          .select("*")
          .single();

        if (error) {
          setAvisoEstado({
            tipo: "error",
            texto: `No se pudo guardar la obra en Supabase: ${error.message}`,
          });
          return;
        }
        if (data?.id) {
          nuevoId = String(data.id);
        }
      }

      const creada: Obra = { ...payload, id: nuevoId };
      setObras((prev) => [creada, ...prev]);
      setModalAbierto(false);
      setAvisoEstado({
        tipo: "ok",
        texto: `Obra "${creada.nombre}" creada correctamente.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarCambiosObra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeEditarTodo || !obraSeleccionada || !borradorObra || guardando) return;
    if (!borradorObra.nombre.trim() || !borradorObra.cliente.trim()) return;

    setGuardando(true);
    setAvisoEstado(null);

    const hoyISO = obtenerFechaHoyISO();
    const anioActual = new Date().getFullYear();

    const payload: Omit<Obra, "id"> = {
      codigo:
        borradorObra.codigo.trim() ||
        generarSiguienteCodigo(obras, anioActual),
      nombre: borradorObra.nombre.trim(),
      cliente: borradorObra.cliente.trim(),
      ubicacion: borradorObra.ubicacion.trim() || "Mallorca",
      estado: borradorObra.estado,
      presupuesto: Number(borradorObra.presupuesto) || 0,
      horas_acumuladas: Number(borradorObra.horas_acumuladas) || 0,
      albaranes_count: Number(borradorObra.albaranes_count) || 0,
      fecha_inicio: borradorObra.fecha_inicio || hoyISO,
    };

    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase
          .from("obras")
          .update(payload)
          .eq("id", obraSeleccionada.id);

        if (error) {
          setAvisoEstado({
            tipo: "error",
            texto: `No se pudo actualizar la obra en Supabase: ${error.message}`,
          });
          return;
        }
      }

      const actualizada: Obra = { ...payload, id: obraSeleccionada.id };
      setObras((prev) =>
        prev.map((item) => (item.id === obraSeleccionada.id ? actualizada : item))
      );
      setAvisoEstado({
        tipo: "ok",
        texto: `Cambios guardados en "${actualizada.nombre}".`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarObra = async (obra: Obra) => {
    if (!puedeEditarTodo || guardando) return;
    setGuardando(true);
    setAvisoEstado(null);

    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase.from("obras").delete().eq("id", obra.id);
        if (error) {
          setAvisoEstado({
            tipo: "error",
            texto: `No se pudo eliminar la obra: ${error.message}`,
          });
          return;
        }
      }

      setObras((prev) => prev.filter((item) => item.id !== obra.id));
      if (obraSeleccionadaId === obra.id) {
        setObraSeleccionadaId(null);
      }
      setAvisoEstado({
        tipo: "ok",
        texto: `Obra "${obra.nombre}" eliminada.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const obrasFiltradas = useMemo(() => {
    return obras.filter((obra) => {
      const cumpleEstado = filtroEstado === "todas" || obra.estado === filtroEstado;
      const q = busqueda.trim().toLowerCase();
      const cumpleBusqueda =
        !q ||
        obra.nombre.toLowerCase().includes(q) ||
        obra.cliente.toLowerCase().includes(q) ||
        obra.codigo.toLowerCase().includes(q) ||
        obra.ubicacion.toLowerCase().includes(q);
      return cumpleEstado && cumpleBusqueda;
    });
  }, [obras, filtroEstado, busqueda]);

  const totalActivas = useMemo(
    () => obras.filter((o) => o.estado === "activa").length,
    [obras]
  );
  const totalFinalizadas = useMemo(
    () => obras.filter((o) => o.estado === "finalizada").length,
    [obras]
  );
  const presupuestoActivoTotal = useMemo(
    () =>
      obras
        .filter((o) => o.estado === "activa")
        .reduce((acc, curr) => acc + curr.presupuesto, 0),
    [obras]
  );

  return (
    <ModuloShell
      titulo={obraSeleccionada ? obraSeleccionada.nombre : "Obras y centros de trabajo"}
      descripcion={
        obraSeleccionada
          ? `Expediente de obra · ${obraSeleccionada.codigo} · Cliente: ${obraSeleccionada.cliente}`
          : "Cada obra agrupa sus horas, albaranes y facturación. Edición completa para administración; consulta para jefatura."
      }
      soloOperarioPermitido={false}
    >
      <div className="space-y-6">
        {avisoEstado && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
              avisoEstado.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : avisoEstado.tipo === "info"
                ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#ECE4C6]"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            {avisoEstado.tipo === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{avisoEstado.texto}</span>
          </div>
        )}

        {/* VISTA DE DETALLE DE UNA OBRA */}
        {obraSeleccionada && borradorObra ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setObraSeleccionadaId(null)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#27272A] hover:bg-[#FCFBF8] bg-white px-4 py-2 rounded-xl border border-stone-200 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver al listado de obras</span>
              </button>

              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border ${
                    obraSeleccionada.estado === "activa"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : obraSeleccionada.estado === "pausada"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-[#F8F7F4] text-[#5A5A62] border-stone-200"
                  }`}
                >
                  {obraSeleccionada.estado}
                </span>

                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={() => handleEliminarObra(obraSeleccionada)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-rose-50 text-[#5A5A62] hover:text-rose-700 border border-stone-200 hover:border-rose-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar obra</span>
                  </button>
                )}
              </div>
            </div>

            {/* Cabecera resumen de la obra */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono font-bold text-[#7A7A82]">
                    {obraSeleccionada.codigo}
                  </span>
                  <h2 className="text-xl font-bold text-[#27272A] mt-0.5">
                    {obraSeleccionada.nombre}
                  </h2>
                  <p className="text-xs text-[#686870] mt-1">
                    Cliente:{" "}
                    <span className="font-semibold text-[#27272A]">
                      {obraSeleccionada.cliente}
                    </span>{" "}
                    · Ubicación: {obraSeleccionada.ubicacion}
                    {obraSeleccionada.fecha_inicio
                      ? ` · Inicio: ${obraSeleccionada.fecha_inicio}`
                      : ""}
                  </p>
                </div>

                <div className="bg-[#FCF9EE] px-4 py-2.5 rounded-xl border border-[#E5D6A3] text-right tabular-nums">
                  <p className="text-[10px] uppercase font-semibold text-[#7D6A2A]">
                    Presupuesto asignado
                  </p>
                  <p className="text-base font-bold text-[#27272A]">
                    {obraSeleccionada.presupuesto.toLocaleString("es-ES", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </p>
                </div>
              </div>

              {/* Pestañas internas */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[#EFECE4] pt-4">
                {[
                  { id: "resumen", label: "Editar / Datos generales", icon: Edit3 },
                  { id: "albaranes", label: "Albaranes y partes", icon: FileText },
                  { id: "horas", label: "Horas e imputaciones", icon: Clock },
                  { id: "facturacion", label: "Facturación y margen", icon: Euro },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const activa = pestanaDetalle === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPestanaDetalle(tab.id as PestanaObra)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        activa
                          ? "bg-[#F7F1DC] text-[#27272A] border border-[#E5D6A3]"
                          : "bg-[#F8F7F4] text-[#5A5A62] hover:bg-[#F3F1EC] border border-transparent"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pestaña 1: Datos generales y edición total (admin) */}
            {pestanaDetalle === "resumen" && (
              <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#27272A] uppercase tracking-wider">
                    Parámetros de la obra
                  </h3>
                  {!puedeEditarTodo && (
                    <span className="text-xs text-[#686870]">
                      Solo lectura (rol supervisión)
                    </span>
                  )}
                </div>

                <form onSubmit={handleGuardarCambiosObra} className="space-y-4 max-w-3xl">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Código
                      </label>
                      <input
                        type="text"
                        disabled={!puedeEditarTodo}
                        value={borradorObra.codigo}
                        onChange={(e) =>
                          setBorradorObra({ ...borradorObra, codigo: e.target.value })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Estado
                      </label>
                      <select
                        disabled={!puedeEditarTodo}
                        value={borradorObra.estado}
                        onChange={(e) =>
                          setBorradorObra({
                            ...borradorObra,
                            estado: e.target.value as EstadoObra,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      >
                        <option value="activa">Activa</option>
                        <option value="pausada">Pausada</option>
                        <option value="finalizada">Finalizada</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Fecha inicio
                      </label>
                      <input
                        type="date"
                        disabled={!puedeEditarTodo}
                        value={borradorObra.fecha_inicio}
                        onChange={(e) =>
                          setBorradorObra({
                            ...borradorObra,
                            fecha_inicio: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Nombre de la obra
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!puedeEditarTodo}
                        value={borradorObra.nombre}
                        onChange={(e) =>
                          setBorradorObra({ ...borradorObra, nombre: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Cliente
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!puedeEditarTodo}
                        value={borradorObra.cliente}
                        onChange={(e) =>
                          setBorradorObra({ ...borradorObra, cliente: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Ubicación
                      </label>
                      <input
                        type="text"
                        disabled={!puedeEditarTodo}
                        value={borradorObra.ubicacion}
                        onChange={(e) =>
                          setBorradorObra({
                            ...borradorObra,
                            ubicacion: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Presupuesto (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        disabled={!puedeEditarTodo}
                        value={borradorObra.presupuesto}
                        onChange={(e) =>
                          setBorradorObra({
                            ...borradorObra,
                            presupuesto: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Horas acumuladas
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        disabled={!puedeEditarTodo}
                        value={borradorObra.horas_acumuladas}
                        onChange={(e) =>
                          setBorradorObra({
                            ...borradorObra,
                            horas_acumuladas: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#27272A]">
                        Albaranes
                      </label>
                      <input
                        type="number"
                        disabled={!puedeEditarTodo}
                        value={borradorObra.albaranes_count}
                        onChange={(e) =>
                          setBorradorObra({
                            ...borradorObra,
                            albaranes_count: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] disabled:opacity-70"
                      />
                    </div>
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
            )}

            {/* Pestaña 2: Albaranes y partes vinculados */}
            {pestanaDetalle === "albaranes" && (
              <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#27272A]">
                      Albaranes y partes vinculados a esta obra
                    </h3>
                    <p className="text-xs text-[#686870]">
                      Operativa vinculada a {obraSeleccionada.nombre} (independiente del control horario legal de fichajes).
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#5A5A62] tabular-nums">
                    Contador en ficha: {obraSeleccionada.albaranes_count}
                  </span>
                </div>

                {cargandoVinculados ? (
                  <p className="text-xs text-[#686870] py-6 text-center">
                    Consultando registros vinculados...
                  </p>
                ) : albaranesObra.length === 0 ? (
                  <div className="p-8 text-center bg-[#FCFBF8] rounded-xl border border-dashed border-stone-200 space-y-1.5">
                    <FileText className="w-7 h-7 text-[#8A8A93] mx-auto" />
                    <p className="text-xs font-semibold text-[#27272A]">
                      Sin registros detallados en tablas de partes/informes para esta obra
                    </p>
                    <p className="text-xs text-[#686870]">
                      Puedes ajustar el contador de albaranes en la pestaña &ldquo;Editar / Datos generales&rdquo; o revisar los módulos de partes/informes.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFECE4] border border-[#EFECE4] rounded-xl overflow-hidden">
                    {albaranesObra.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#27272A]">{item.titulo}</p>
                          <p className="text-[#686870]">{item.detalle}</p>
                        </div>
                        <div className="text-right tabular-nums text-[#5A5A62]">
                          <p>{item.fecha || "—"}</p>
                          {item.horas > 0 && <p className="font-semibold">{item.horas}h</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Pestaña 3: Horas e imputaciones */}
            {pestanaDetalle === "horas" && (
              <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
                <h3 className="text-sm font-bold text-[#27272A]">
                  Horas e imputaciones de la obra
                </h3>
                <p className="text-xs text-[#686870]">
                  Resumen de horas imputadas a {obraSeleccionada.nombre}.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 tabular-nums">
                  <div className="bg-[#FCFBF8] p-4 rounded-xl border border-stone-200">
                    <p className="text-[11px] text-[#7A7A82] uppercase font-semibold">
                      Horas acumuladas en obra
                    </p>
                    <p className="text-xl font-bold text-[#27272A] mt-1">
                      {obraSeleccionada.horas_acumuladas} horas
                    </p>
                  </div>
                  <div className="bg-[#FCFBF8] p-4 rounded-xl border border-stone-200">
                    <p className="text-[11px] text-[#7A7A82] uppercase font-semibold">
                      Coste laboral orientativo (22 €/h)
                    </p>
                    <p className="text-xl font-bold text-[#27272A] mt-1">
                      {(obraSeleccionada.horas_acumuladas * 22).toLocaleString(
                        "es-ES",
                        { style: "currency", currency: "EUR" }
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Pestaña 4: Facturación y margen */}
            {pestanaDetalle === "facturacion" && (() => {
              const totalGastos = gastosObra.reduce((acc, g) => acc + g.importe, 0);
              const margenEstimado = obraSeleccionada.presupuesto - totalGastos;
              return (
                <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
                  <h3 className="text-sm font-bold text-[#27272A]">
                    Facturación, costes y margen
                  </h3>
                  <p className="text-xs text-[#686870]">
                    Control económico de {obraSeleccionada.nombre} ({obraSeleccionada.cliente}).
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
                    <div className="bg-[#FCFBF8] p-4 rounded-xl border border-stone-200">
                      <p className="text-[11px] text-[#7A7A82] uppercase font-semibold">
                        Presupuesto
                      </p>
                      <p className="text-xl font-bold text-[#27272A] mt-1">
                        {obraSeleccionada.presupuesto.toLocaleString("es-ES", {
                          style: "currency",
                          currency: "EUR",
                        })}
                      </p>
                    </div>
                    <div className="bg-[#FCFBF8] p-4 rounded-xl border border-stone-200">
                      <p className="text-[11px] text-[#7A7A82] uppercase font-semibold">
                        Gastos registrados
                      </p>
                      <p className="text-xl font-bold text-[#27272A] mt-1">
                        {totalGastos.toLocaleString("es-ES", {
                          style: "currency",
                          currency: "EUR",
                        })}
                      </p>
                    </div>
                    <div className="bg-[#FCF9EE] p-4 rounded-xl border border-[#E5D6A3]">
                      <p className="text-[11px] text-[#7D6A2A] uppercase font-semibold">
                        Diferencia / Margen bruto
                      </p>
                      <p className="text-xl font-bold text-[#27272A] mt-1">
                        {margenEstimado.toLocaleString("es-ES", {
                          style: "currency",
                          currency: "EUR",
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* VISTA DE LISTADO DE OBRAS */
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A82]">
                  Trabajo · Pulsa una obra para abrir su detalle y editarla
                </p>
                <p className="text-xs text-[#686870]">
                  {puedeEditarTodo
                    ? "Modo administración: crea obras, entra en cualquiera para modificarla o consulta sus pestañas."
                    : "Modo supervisión: pulsa una obra para consultar su detalle, horas y facturación."}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={cargarDatos}
                  disabled={cargando || guardando}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-[#FCFBF8] text-xs font-medium text-[#5A5A62] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                  />
                  <span>Actualizar</span>
                </button>

                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={abrirModalNueva}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nueva obra</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-stone-200 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Activas
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {totalActivas}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Finalizadas
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {totalFinalizadas}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#F8F7F4] flex items-center justify-center text-[#5A5A62]">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-stone-200 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#7A7A82] uppercase">
                    Presupuesto activo
                  </p>
                  <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                    {presupuestoActivoTotal.toLocaleString("es-ES", {
                      style: "currency",
                      currency: "EUR",
                      maximumFractionDigits: 0,
                    })}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center text-[#7D6A2A]">
                  <Euro className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-stone-200">
              <div className="flex flex-wrap items-center gap-2">
                {(["todas", "activa", "pausada", "finalizada"] as const).map(
                  (estado) => (
                    <button
                      key={estado}
                      type="button"
                      onClick={() => setFiltroEstado(estado)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                        filtroEstado === estado
                          ? "bg-[#F7F1DC] text-[#27272A] border border-[#E5D6A3]"
                          : "bg-[#F8F7F4] text-[#5A5A62] hover:bg-[#F3F1EC] border border-transparent"
                      }`}
                    >
                      {estado}
                    </button>
                  )
                )}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
                <input
                  type="text"
                  placeholder="Buscar código, obra o cliente..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                />
              </div>
            </div>

            {cargando ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-[#686870]">
                Cargando obras...
              </div>
            ) : obrasFiltradas.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center mx-auto text-[#7D6A2A]">
                  <Building2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#27272A]">
                    No hay obras para mostrar
                  </h3>
                  <p className="text-xs text-[#686870] max-w-sm mx-auto">
                    {puedeEditarTodo
                      ? "Crea una nueva obra o ajusta los filtros de búsqueda."
                      : "No hay obras registradas con este filtro."}
                  </p>
                </div>
                {puedeEditarTodo && (
                  <button
                    type="button"
                    onClick={abrirModalNueva}
                    className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva obra</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {obrasFiltradas.map((obra) => {
                  const badgeClases =
                    obra.estado === "activa"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : obra.estado === "pausada"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-[#F8F7F4] text-[#5A5A62] border-stone-200";

                  return (
                    <div
                      key={obra.id}
                      onClick={() => abrirDetalleObra(obra, "resumen")}
                      className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col justify-between space-y-4 hover:border-[#C7BEAA] transition-colors cursor-pointer"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-mono text-[#7A7A82] font-semibold">
                              {obra.codigo}
                            </span>
                            <h3 className="text-sm font-bold text-[#27272A] mt-0.5">
                              {obra.nombre}
                            </h3>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border shrink-0 ${badgeClases}`}
                          >
                            {obra.estado}
                          </span>
                        </div>

                        <div className="space-y-2 text-xs text-[#5A5A62]">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-3.5 h-3.5 text-[#8A8A93] shrink-0" />
                            <span className="truncate font-medium text-[#27272A]">
                              {obra.cliente}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-[#8A8A93] shrink-0" />
                            <span className="truncate">{obra.ubicacion}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#EFECE4] text-center tabular-nums">
                        <div className="bg-[#FCFBF8] border border-[#EFECE4] p-2 rounded-xl">
                          <p className="text-[10px] text-[#7A7A82] uppercase font-medium">
                            Presupuesto
                          </p>
                          <p className="text-xs font-bold text-[#27272A] mt-0.5">
                            {obra.presupuesto.toLocaleString("es-ES", {
                              style: "currency",
                              currency: "EUR",
                              maximumFractionDigits: 0,
                            })}
                          </p>
                        </div>
                        <div className="bg-[#FCFBF8] border border-[#EFECE4] p-2 rounded-xl">
                          <p className="text-[10px] text-[#7A7A82] uppercase font-medium">
                            Horas
                          </p>
                          <p className="text-xs font-bold text-[#27272A] mt-0.5">
                            {obra.horas_acumuladas}h
                          </p>
                        </div>
                        <div className="bg-[#FCFBF8] border border-[#EFECE4] p-2 rounded-xl">
                          <p className="text-[10px] text-[#7A7A82] uppercase font-medium">
                            Albaranes
                          </p>
                          <p className="text-xs font-bold text-[#27272A] mt-0.5">
                            {obra.albaranes_count}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Modal para registrar nueva obra */}
        {modalAbierto && puedeEditarTodo && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-xl border border-stone-200">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#27272A]">
                  Registrar nueva obra
                </h3>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-8 h-8 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE4] flex items-center justify-center text-[#5A5A62] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCrearObra} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Código de obra
                    </label>
                    <input
                      type="text"
                      value={formNueva.codigo}
                      onChange={(e) =>
                        setFormNueva({ ...formNueva, codigo: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Estado
                    </label>
                    <select
                      value={formNueva.estado}
                      onChange={(e) =>
                        setFormNueva({
                          ...formNueva,
                          estado: e.target.value as EstadoObra,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    >
                      <option value="activa">Activa</option>
                      <option value="pausada">Pausada</option>
                      <option value="finalizada">Finalizada</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Nombre de la obra
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Movimiento de tierras Son Ferriol"
                    value={formNueva.nombre}
                    onChange={(e) =>
                      setFormNueva({ ...formNueva, nombre: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Cliente
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Constructora Balear S.L."
                    value={formNueva.cliente}
                    onChange={(e) =>
                      setFormNueva({ ...formNueva, cliente: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Ubicación / Zona
                    </label>
                    <input
                      type="text"
                      value={formNueva.ubicacion}
                      onChange={(e) =>
                        setFormNueva({ ...formNueva, ubicacion: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Presupuesto (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formNueva.presupuesto}
                      onChange={(e) =>
                        setFormNueva({ ...formNueva, presupuesto: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Fecha inicio
                    </label>
                    <input
                      type="date"
                      value={formNueva.fecha_inicio}
                      onChange={(e) =>
                        setFormNueva({
                          ...formNueva,
                          fecha_inicio: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>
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
                    {guardando ? "Guardando..." : "Guardar obra"}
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
