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
  Edit3,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

type RolInterno = "admin" | "jefe" | "operario";
type EstadoObra = "activa" | "pausada" | "finalizada";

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

function normalizarFilaObra(raw: Record<string, unknown>, index: number): Obra {
  const anioActual = new Date().getFullYear();
  return {
    id: String(raw.id ?? `obra-${index + 1}`),
    codigo: String(
      raw.codigo || `OBR-${anioActual}-${String(index + 1).padStart(3, "0")}`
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
  const [obraEditandoId, setObraEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormularioObra>({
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

  const puedeEditarTodo = rolActual === "admin";

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAvisoEstado(null);

    if (!supabase) {
      setAvisoEstado({
        tipo: "info",
        texto: "Supabase no está configurado en el entorno; se trabaja en modo local.",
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

    const { data, error } = await supabase
      .from("obras")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      const fallback = await supabase.from("obras").select("*");
      if (!fallback.error) {
        const filas = (fallback.data || []).map((row, idx) =>
          normalizarFilaObra(row as Record<string, unknown>, idx)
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
              "La tabla 'public.obras' aún no está creada en Supabase. Puedes crear y editar obras en pantalla y sincronizarlas cuando crees la tabla.",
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
      normalizarFilaObra(row as Record<string, unknown>, idx)
    );
    setObras(filas);
    setTablaPendiente(false);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const abrirNuevaObra = () => {
    if (!puedeEditarTodo) return;
    const hoyISO = obtenerFechaHoyISO();
    const anioActual = new Date().getFullYear();
    setObraEditandoId(null);
    setForm({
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

  const abrirEditarObra = (obra: Obra) => {
    if (!puedeEditarTodo) return;
    setObraEditandoId(obra.id);
    setForm({
      codigo: obra.codigo,
      nombre: obra.nombre,
      cliente: obra.cliente,
      ubicacion: obra.ubicacion,
      estado: obra.estado,
      presupuesto: String(obra.presupuesto),
      horas_acumuladas: String(obra.horas_acumuladas),
      albaranes_count: String(obra.albaranes_count),
      fecha_inicio: obra.fecha_inicio || obtenerFechaHoyISO(),
    });
    setModalAbierto(true);
  };

  const handleGuardarObra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeEditarTodo || guardando) return;
    if (!form.nombre.trim() || !form.cliente.trim()) return;

    setGuardando(true);
    setAvisoEstado(null);

    const hoyISO = obtenerFechaHoyISO();
    const anioActual = new Date().getFullYear();

    const payload: Omit<Obra, "id"> = {
      codigo: form.codigo.trim() || generarSiguienteCodigo(obras, anioActual),
      nombre: form.nombre.trim(),
      cliente: form.cliente.trim(),
      ubicacion: form.ubicacion.trim() || "Mallorca",
      estado: form.estado,
      presupuesto: Number(form.presupuesto) || 0,
      horas_acumuladas: Number(form.horas_acumuladas) || 0,
      albaranes_count: Number(form.albaranes_count) || 0,
      fecha_inicio: form.fecha_inicio || hoyISO,
    };

    try {
      if (obraEditandoId) {
        if (supabase && !tablaPendiente) {
          const { error } = await supabase
            .from("obras")
            .update(payload)
            .eq("id", obraEditandoId);

          if (error) {
            setAvisoEstado({
              tipo: "error",
              texto: `No se pudo actualizar en Supabase: ${error.message}`,
            });
            return;
          }
        }

        setObras((prev) =>
          prev.map((item) =>
            item.id === obraEditandoId ? { ...payload, id: obraEditandoId } : item
          )
        );
        setAvisoEstado({
          tipo: "ok",
          texto: `Obra "${payload.nombre}" actualizada correctamente.`,
        });
      } else {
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
              texto: `No se pudo guardar en Supabase: ${error.message}`,
            });
            return;
          }

          if (data?.id) {
            nuevoId = String(data.id);
          }
        }

        const obraCreada: Obra = { ...payload, id: nuevoId };
        setObras((prev) => [obraCreada, ...prev]);
        setAvisoEstado({
          tipo: "ok",
          texto: `Obra "${payload.nombre}" registrada correctamente.`,
        });
      }

      setModalAbierto(false);
      setObraEditandoId(null);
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
      titulo="Obras y centros de trabajo"
      descripcion="Gestión de obras, estados, presupuestos y seguimiento operativo. Creación y edición total para administración; supervisión para jefatura."
      soloOperarioPermitido={false}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A82]">
              Trabajo · Margen de explotación
            </p>
            <p className="text-xs text-[#686870]">
              {puedeEditarTodo
                ? "Modo administración: puedes crear, modificar cualquier campo o estado y eliminar obras."
                : "Modo supervisión: consulta de obras y estados en solo lectura."}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={cargarDatos}
              disabled={cargando || guardando}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E4DA] bg-white hover:bg-[#FCFBF8] text-xs font-medium text-[#5A5A62] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`} />
              <span>Actualizar</span>
            </button>

            {puedeEditarTodo && (
              <button
                type="button"
                onClick={abrirNuevaObra}
                className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva obra</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-[#7A7A82] uppercase">Activas</p>
              <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                {totalActivas}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-[#7A7A82] uppercase">Finalizadas</p>
              <p className="text-2xl font-bold text-[#27272A] mt-1 tabular-nums">
                {totalFinalizadas}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#F8F7F4] flex items-center justify-center text-[#5A5A62]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#E8E4DA] flex items-center justify-between">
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-[#E8E4DA]">
          <div className="flex flex-wrap items-center gap-2">
            {(["todas", "activa", "pausada", "finalizada"] as const).map((estado) => (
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
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
            <input
              type="text"
              placeholder="Buscar código, obra o cliente..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
            />
          </div>
        </div>

        {cargando ? (
          <div className="bg-white rounded-2xl border border-[#E8E4DA] p-10 text-center text-xs text-[#686870]">
            Cargando obras...
          </div>
        ) : obrasFiltradas.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E8E4DA] p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center mx-auto text-[#7D6A2A]">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#27272A]">
                No hay obras para mostrar
              </h3>
              <p className="text-xs text-[#686870] max-w-sm mx-auto">
                {puedeEditarTodo
                  ? "Crea una nueva obra o ajusta los filtros de búsqueda para gestionar centros de trabajo de Llabrés Pocoví."
                  : "No hay obras registradas que coincidan con el filtro actual."}
              </p>
            </div>
            {puedeEditarTodo && (
              <button
                type="button"
                onClick={abrirNuevaObra}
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
                  : "bg-[#F8F7F4] text-[#5A5A62] border-[#E8E4DA]";

              return (
                <div
                  key={obra.id}
                  className="bg-white rounded-2xl border border-[#E8E4DA] p-5 flex flex-col justify-between space-y-4 hover:border-[#D4CEBE] transition-colors"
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

                  <div className="space-y-3 pt-3 border-t border-[#EFECE4]">
                    <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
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

                    {puedeEditarTodo && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEditarObra(obra)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#FCF9EE] hover:bg-[#F7F1DC] text-[#5C4D1E] border border-[#E5D6A3] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminarObra(obra)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-rose-50 text-[#5A5A62] hover:text-rose-700 border border-[#E8E4DA] hover:border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {modalAbierto && puedeEditarTodo && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-xl border border-[#E8E4DA]">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#27272A]">
                  {obraEditandoId ? "Editar obra" : "Registrar nueva obra"}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-8 h-8 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE4] flex items-center justify-center text-[#5A5A62] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleGuardarObra} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Código de obra
                    </label>
                    <input
                      type="text"
                      value={form.codigo}
                      onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Estado
                    </label>
                    <select
                      value={form.estado}
                      onChange={(e) =>
                        setForm({ ...form, estado: e.target.value as EstadoObra })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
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
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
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
                    value={form.cliente}
                    onChange={(e) => setForm({ ...form, cliente: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Ubicación / Zona
                    </label>
                    <input
                      type="text"
                      value={form.ubicacion}
                      onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Presupuesto (€)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.presupuesto}
                      onChange={(e) => setForm({ ...form, presupuesto: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Fecha inicio
                    </label>
                    <input
                      type="date"
                      value={form.fecha_inicio}
                      onChange={(e) =>
                        setForm({ ...form, fecha_inicio: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Horas acumuladas
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={form.horas_acumuladas}
                      onChange={(e) =>
                        setForm({ ...form, horas_acumuladas: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Nº de albaranes
                    </label>
                    <input
                      type="number"
                      value={form.albaranes_count}
                      onChange={(e) =>
                        setForm({ ...form, albaranes_count: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-[#E8E4DA] rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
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
                    {guardando
                      ? "Guardando..."
                      : obraEditandoId
                      ? "Guardar cambios"
                      : "Guardar obra"}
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