"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Palmtree,
  Plus,
  Search,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  X,
  Download,
  RefreshCw,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";
type EstadoSolicitud = "Pendiente" | "Aprobada" | "Rechazada";
type TipoAusencia =
  | "Vacaciones"
  | "Asuntos propios"
  | "Baja médica"
  | "Permiso retribuido";

interface UsuarioSesion {
  id: string;
  email: string;
  nombre: string;
  codigo: string;
  rol: RolInterno;
}

interface RegistroVacacion {
  id: string;
  user_id?: string | null;
  empleado?: string | null;
  operario?: string | null;
  tipo?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  dias?: number | null;
  estado?: string | null;
  observaciones?: string | null;
  created_at?: string | null;
}

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function normalizarEstado(estado: string | null | undefined): EstadoSolicitud {
  const limpio = (estado || "").trim().toLowerCase();
  if (limpio.startsWith("aprob")) return "Aprobada";
  if (limpio.startsWith("rechaz") || limpio.startsWith("deneg")) {
    return "Rechazada";
  }
  return "Pendiente";
}

function calcularDiasLaborables(inicioStr: string, finStr: string): number {
  if (!inicioStr || !finStr) return 1;
  const dInicio = new Date(`${inicioStr}T00:00:00`);
  const dFin = new Date(`${finStr}T00:00:00`);
  if (Number.isNaN(dInicio.getTime()) || Number.isNaN(dFin.getTime())) {
    return 1;
  }
  if (dFin < dInicio) return 1;

  let dias = 0;
  const cursor = new Date(dInicio);
  while (cursor <= dFin) {
    const diaSemana = cursor.getDay();
    if (diaSemana !== 0 && diaSemana !== 6) {
      dias += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.max(1, dias);
}

function formatearFechaCorta(fechaStr: string | null | undefined): string {
  if (!fechaStr) return "—";
  const matchIso = String(fechaStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matchIso) {
    return `${matchIso[3]}/${matchIso[2]}/${matchIso[1]}`;
  }
  const parsed = new Date(fechaStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(fechaStr);
}

function perteneceAlUsuario(
  reg: RegistroVacacion,
  usuario: UsuarioSesion | null
): boolean {
  if (!usuario) return false;
  if (usuario.rol === "admin" || usuario.rol === "jefe") return true;

  if (reg.user_id && String(reg.user_id) === String(usuario.id)) {
    return true;
  }

  const nombreReg = String(reg.empleado || reg.operario || "")
    .trim()
    .toLowerCase();
  if (!nombreReg) return false;

  const candidatos = [
    usuario.nombre,
    usuario.codigo,
    usuario.email,
    usuario.email.split("@")[0] || "",
  ]
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);

  return candidatos.some((cand) => nombreReg === cand || nombreReg.includes(cand));
}

export default function VacacionesPage() {
  const [registros, setRegistros] = useState<RegistroVacacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avisoOk, setAvisoOk] = useState<string | null>(null);

  const [usuarioSesion, setUsuarioSesion] = useState<UsuarioSesion | null>(
    null
  );
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "Todos" | EstadoSolicitud
  >("Todos");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [formEmpleado, setFormEmpleado] = useState("");
  const [formTipo, setFormTipo] = useState<TipoAusencia>("Vacaciones");
  const [formInicio, setFormInicio] = useState("");
  const [formFin, setFormFin] = useState("");
  const [formObservaciones, setFormObservaciones] = useState("");

  const puedeGestionar =
    usuarioSesion?.rol === "admin" || usuarioSesion?.rol === "jefe";
  const esOperario = usuarioSesion?.rol === "operario";

  useEffect(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    setFormInicio((prev) => prev || hoy);
    setFormFin((prev) => prev || hoy);
  }, []);

  const cargarVacaciones = useCallback(async () => {
    setCargando(true);
    setErrorMsg(null);

    if (!supabase) {
      setErrorMsg("Faltan las variables de Supabase en el entorno.");
      setCargando(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    let infoUsuario: UsuarioSesion | null = null;

    if (user) {
      const meta = (user.user_metadata || {}) as Record<string, unknown>;
      const nombreMeta = String(meta.nombre || "").trim();
      const codigoMeta = String(meta.codigo || "").trim();
      const emailUser = user.email || "";

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      const p = (profile || {}) as Record<string, unknown>;
      const nombrePerfil = String(p.nombre || "").trim();
      const codigoPerfil = String(p.codigo || "").trim();
      const rolNormalizado = normalizarRol(
        String(p.rol || meta.rol || "operario")
      );

      const nombreFinal =
        nombrePerfil ||
        nombreMeta ||
        codigoPerfil ||
        codigoMeta ||
        (emailUser ? emailUser.split("@")[0] : "");

      infoUsuario = {
        id: user.id,
        email: emailUser,
        nombre: nombreFinal,
        codigo: codigoPerfil || codigoMeta,
        rol: rolNormalizado,
      };

      setUsuarioSesion(infoUsuario);
      setFormEmpleado((prev) => prev || nombreFinal);
    }

    const { data, error } = await supabase
      .from("vacaciones")
      .select("*")
      .order("created_at", { ascending: false });

    let listaBase: RegistroVacacion[] = [];
    if (!error) {
      listaBase = (data ?? []) as RegistroVacacion[];
    } else {
      const fallback = await supabase.from("vacaciones").select("*");
      if (!fallback.error) {
        listaBase = (fallback.data ?? []) as RegistroVacacion[];
      } else {
        setErrorMsg(fallback.error.message);
        setRegistros([]);
        setCargando(false);
        return;
      }
    }

    const listaFiltrada = infoUsuario
      ? listaBase.filter((item) => perteneceAlUsuario(item, infoUsuario))
      : [];

    setRegistros(listaFiltrada);
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarVacaciones();
  }, [cargarVacaciones]);

  const diasCalculados = useMemo(
    () => calcularDiasLaborables(formInicio, formFin),
    [formInicio, formFin]
  );

  const registrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registros.filter((item) => {
      const estadoNorm = normalizarEstado(item.estado);
      if (filtroEstado !== "Todos" && estadoNorm !== filtroEstado) {
        return false;
      }
      if (!q) return true;
      const nombre = String(item.empleado || item.operario || "").toLowerCase();
      const tipo = String(item.tipo || "").toLowerCase();
      const obs = String(item.observaciones || "").toLowerCase();
      return nombre.includes(q) || tipo.includes(q) || obs.includes(q);
    });
  }, [registros, busqueda, filtroEstado]);

  const resumenContadores = useMemo(() => {
    let pendientes = 0;
    let aprobadas = 0;
    let diasAprobados = 0;

    for (const r of registros) {
      const est = normalizarEstado(r.estado);
      const d =
        Number(r.dias) ||
        calcularDiasLaborables(r.fecha_inicio || "", r.fecha_fin || "");
      if (est === "Pendiente") pendientes += 1;
      if (est === "Aprobada") {
        aprobadas += 1;
        diasAprobados += d;
      }
    }

    return {
      total: registros.length,
      pendientes,
      aprobadas,
      diasAprobados,
    };
  }, [registros]);

  async function handleCrearSolicitud(e: React.FormEvent) {
    e.preventDefault();
    if (procesando) return;
    if (!supabase) {
      setErrorMsg("Faltan las variables de Supabase en el entorno.");
      return;
    }

    setProcesando(true);
    setErrorMsg(null);
    setAvisoOk(null);

    const empleadoTexto = esOperario
      ? usuarioSesion?.nombre || usuarioSesion?.email || "Operario"
      : formEmpleado.trim() ||
        usuarioSesion?.nombre ||
        usuarioSesion?.email ||
        "";

    const diasFinal = calcularDiasLaborables(formInicio, formFin);

    const payloadBase: Record<string, unknown> = {
      empleado: empleadoTexto,
      operario: empleadoTexto,
      tipo: formTipo,
      fecha_inicio: formInicio,
      fecha_fin: formFin,
      dias: diasFinal,
      estado: "Pendiente",
      observaciones: formObservaciones.trim() || null,
    };

    if (usuarioSesion?.id) {
      payloadBase.user_id = usuarioSesion.id;
    }

    let res = await supabase
      .from("vacaciones")
      .insert(payloadBase)
      .select("*")
      .single();

    if (
      res.error &&
      String(res.error.message || "")
        .toLowerCase()
        .includes("user_id")
    ) {
      const { user_id: _omitido, ...sinUserId } = payloadBase;
      res = await supabase.from("vacaciones").insert(sinUserId).select("*").single();
    }

    if (res.error) {
      setErrorMsg(`No se pudo guardar la solicitud: ${res.error.message}`);
      setProcesando(false);
      return;
    }

    const creado = res.data as RegistroVacacion;
    setRegistros((prev) => [creado, ...prev]);
    setModalAbierto(false);
    setFormObservaciones("");
    setAvisoOk("Solicitud de ausencia registrada correctamente.");
    setProcesando(false);
  }

  async function handleCambiarEstado(
    id: string,
    nuevoEstado: EstadoSolicitud
  ) {
    if (!puedeGestionar || procesando || !supabase) return;
    setProcesando(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from("vacaciones")
      .update({ estado: nuevoEstado })
      .eq("id", id);

    if (error) {
      setErrorMsg(`No se pudo actualizar el estado: ${error.message}`);
      setProcesando(false);
      return;
    }

    setRegistros((prev) =>
      prev.map((item) =>
        String(item.id) === String(id) ? { ...item, estado: nuevoEstado } : item
      )
    );
    setAvisoOk(`Solicitud marcada como ${nuevoEstado.toLowerCase()}.`);
    setProcesando(false);
  }

  async function handleEliminarRegistro(id: string) {
    if (!puedeGestionar || procesando || !supabase) return;
    const confirmar = window.confirm(
      "¿Eliminar este registro de vacaciones/ausencia?"
    );
    if (!confirmar) return;

    setProcesando(true);
    setErrorMsg(null);

    const { error } = await supabase.from("vacaciones").delete().eq("id", id);
    if (error) {
      setErrorMsg(`No se pudo eliminar el registro: ${error.message}`);
      setProcesando(false);
      return;
    }

    setRegistros((prev) => prev.filter((item) => String(item.id) !== String(id)));
    setAvisoOk("Registro eliminado.");
    setProcesando(false);
  }

  function exportarCsv() {
    const cabecera =
      "ID,Empleado,Tipo,Fecha Inicio,Fecha Fin,Dias,Estado,Observaciones\n";
    const filas = registrosFiltrados
      .map((r) => {
        const nombre = String(r.empleado || r.operario || "").replaceAll('"', '""');
        const tipo = String(r.tipo || "Vacaciones").replaceAll('"', '""');
        const obs = String(r.observaciones || "").replaceAll('"', '""');
        const diasVal =
          Number(r.dias) ||
          calcularDiasLaborables(r.fecha_inicio || "", r.fecha_fin || "");
        return `"${r.id}","${nombre}","${tipo}","${r.fecha_inicio || ""}","${
          r.fecha_fin || ""
        }","${diasVal}","${normalizarEstado(r.estado)}","${obs}"`;
      })
      .join("\n");

    const blob = new Blob(["\uFEFF" + cabecera + filas], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Vacaciones_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <ModuloShell
      titulo="Vacaciones y ausencias"
      descripcion="Control de solicitudes de vacaciones, asuntos propios, bajas y permisos con aprobación por dirección."
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-stone-800`}
      >
        {errorMsg && (
          <div className="px-4 py-3 rounded-2xl bg-rose-50/90 border border-rose-200/80 text-xs text-rose-800 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {avisoOk && (
          <div className="px-4 py-2.5 rounded-full bg-emerald-50/90 border border-emerald-200/80 text-xs font-medium text-emerald-800 flex items-center justify-between gap-2">
            <span>{avisoOk}</span>
            <button
              type="button"
              onClick={() => setAvisoOk(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-white/95 border border-stone-200/75 rounded-[24px] p-4">
            <span className="text-[11px] text-stone-400 block">
              Solicitudes visibles
            </span>
            <strong className="text-base font-semibold text-stone-900 mt-0.5 block">
              {resumenContadores.total}
            </strong>
          </div>
          <div className="bg-white/95 border border-stone-200/75 rounded-[24px] p-4">
            <span className="text-[11px] text-stone-400 block">Pendientes</span>
            <strong className="text-base font-semibold text-amber-800 mt-0.5 block">
              {resumenContadores.pendientes}
            </strong>
          </div>
          <div className="bg-white/95 border border-stone-200/75 rounded-[24px] p-4">
            <span className="text-[11px] text-stone-400 block">Aprobadas</span>
            <strong className="text-base font-semibold text-emerald-800 mt-0.5 block">
              {resumenContadores.aprobadas}
            </strong>
          </div>
          <div className="bg-white/95 border border-stone-200/75 rounded-[24px] p-4">
            <span className="text-[11px] text-stone-400 block">
              Días aprobados
            </span>
            <strong className="text-base font-semibold text-indigo-800 mt-0.5 block">
              {resumenContadores.diasAprobados} d
            </strong>
          </div>
        </div>

        <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:max-w-sm">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por empleado, tipo o motivo..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-[#FAF9F6] p-1 rounded-full border border-stone-200/80 text-[11px]">
                {(["Todos", "Pendiente", "Aprobada", "Rechazada"] as const).map(
                  (est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setFiltroEstado(est)}
                      className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                        filtroEstado === est
                          ? "bg-stone-900 text-white"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {est}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                disabled={cargando || procesando}
                onClick={() => {
                  void cargarVacaciones();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-xs font-medium text-stone-700 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                />
                <span>Actualizar</span>
              </button>

              {puedeGestionar && (
                <button
                  type="button"
                  onClick={exportarCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-xs font-medium text-stone-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-stone-500" />
                  <span>CSV</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setModalAbierto(true)}
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva solicitud</span>
              </button>
            </div>
          </div>

          {cargando ? (
            <div className="p-10 text-center text-xs text-stone-500">
              Cargando solicitudes de vacaciones y ausencias...
            </div>
          ) : registrosFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <Palmtree className="w-6 h-6 text-stone-400 mx-auto mb-1" />
              <p className="text-xs font-semibold text-stone-800">
                No hay solicitudes para mostrar
              </p>
              <p className="text-xs text-stone-400">
                Pulsa en &ldquo;Nueva solicitud&rdquo; para registrar un periodo
                de vacaciones o permiso.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200/75 text-[11px] font-medium text-stone-500 bg-[#FAF9F6]">
                    <th className="py-3 px-4">Empleado</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Desde</th>
                    <th className="py-3 px-4">Hasta</th>
                    <th className="py-3 px-4">Días</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4">Observaciones</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {registrosFiltrados.map((item) => {
                    const nombreEmpleado =
                      item.empleado || item.operario || "Sin nombre";
                    const estadoNorm = normalizarEstado(item.estado);
                    const diasNum =
                      Number(item.dias) ||
                      calcularDiasLaborables(
                        item.fecha_inicio || "",
                        item.fecha_fin || ""
                      );

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FAF9F6] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-semibold text-stone-900">
                          {nombreEmpleado}
                        </td>
                        <td className="py-3.5 px-4 text-stone-700">
                          {item.tipo || "Vacaciones"}
                        </td>
                        <td className="py-3.5 px-4 text-stone-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-stone-400" />
                            {formatearFechaCorta(item.fecha_inicio)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-stone-600">
                          {formatearFechaCorta(item.fecha_fin)}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-stone-800">
                          {diasNum} d
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-medium border ${
                              estadoNorm === "Aprobada"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                                : estadoNorm === "Rechazada"
                                ? "bg-rose-50 text-rose-800 border-rose-200/80"
                                : "bg-amber-50 text-amber-900 border-amber-200/80"
                            }`}
                          >
                            {estadoNorm === "Aprobada" ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : estadoNorm === "Rechazada" ? (
                              <XCircle className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {estadoNorm}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-stone-500 max-w-xs truncate">
                          {item.observaciones || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {puedeGestionar && estadoNorm !== "Aprobada" && (
                              <button
                                type="button"
                                disabled={procesando}
                                onClick={() =>
                                  void handleCambiarEstado(item.id, "Aprobada")
                                }
                                className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/80 text-[11px] font-medium cursor-pointer"
                              >
                                Aprobar
                              </button>
                            )}
                            {puedeGestionar && estadoNorm !== "Rechazada" && (
                              <button
                                type="button"
                                disabled={procesando}
                                onClick={() =>
                                  void handleCambiarEstado(item.id, "Rechazada")
                                }
                                className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/80 text-[11px] font-medium cursor-pointer"
                              >
                                Rechazar
                              </button>
                            )}
                            {puedeGestionar && (
                              <button
                                type="button"
                                disabled={procesando}
                                onClick={() =>
                                  void handleEliminarRegistro(item.id)
                                }
                                title="Eliminar registro"
                                className="p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {modalAbierto && (
          <div className="fixed inset-0 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] max-w-lg w-full p-6 sm:p-7 space-y-4 my-auto">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Nueva solicitud de ausencia
                  </h3>
                  <p className="text-xs text-stone-500">
                    Se calcula automáticamente el número de días laborables.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  void handleCrearSolicitud(e);
                }}
                className="space-y-3.5 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Empleado
                    </label>
                    <input
                      type="text"
                      required
                      disabled={esOperario}
                      value={
                        esOperario
                          ? usuarioSesion?.nombre || usuarioSesion?.email || ""
                          : formEmpleado
                      }
                      onChange={(e) => setFormEmpleado(e.target.value)}
                      placeholder="Nombre del empleado"
                      className="w-full px-3.5 py-2.5 bg-white disabled:bg-[#FAF9F6] border border-stone-200/80 rounded-2xl text-stone-900 disabled:text-stone-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Tipo de ausencia
                    </label>
                    <select
                      value={formTipo}
                      onChange={(e) =>
                        setFormTipo(e.target.value as TipoAusencia)
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    >
                      <option value="Vacaciones">Vacaciones</option>
                      <option value="Asuntos propios">Asuntos propios</option>
                      <option value="Baja médica">Baja médica</option>
                      <option value="Permiso retribuido">
                        Permiso retribuido
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Fecha inicio
                    </label>
                    <input
                      type="date"
                      required
                      value={formInicio}
                      onChange={(e) => setFormInicio(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Fecha fin
                    </label>
                    <input
                      type="date"
                      required
                      value={formFin}
                      onChange={(e) => setFormFin(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>
                </div>

                <div className="px-3.5 py-2 rounded-2xl bg-white border border-stone-200/75 text-stone-700 flex items-center justify-between">
                  <span>Días laborables estimados:</span>
                  <strong className="text-indigo-700 font-semibold">
                    {diasCalculados} día(s)
                  </strong>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-stone-700">
                    Observaciones
                  </label>
                  <input
                    type="text"
                    value={formObservaciones}
                    onChange={(e) => setFormObservaciones(e.target.value)}
                    placeholder="Motivo o comentario opcional"
                    className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200/70">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="px-4 py-2 font-medium text-stone-600 bg-white border border-stone-200/80 hover:bg-stone-100 rounded-full cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={procesando}
                    className="px-5 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-full cursor-pointer"
                  >
                    {procesando ? "Guardando..." : "Guardar solicitud"}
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