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
  AlertTriangle,
  Database,
  Bell,
  Check,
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

interface AvisoErrorRegistro {
  id: string;
  modulo?: string | null;
  tabla_origen?: string | null;
  registro_id?: string | null;
  resumen_registro?: string | null;
  resumen?: string | null;
  solicitado_por?: string | null;
  motivo?: string | null;
  estado?: string | null;
  created_at?: string | null;
  creado_en?: string | null;
}

const STORAGE_VACACIONES_KEY = "vacaciones_locales_v1";
const STORAGE_AVISOS_ERROR_KEY = "avisos_error_vacaciones_v1";

const SQL_TABLA_VACACIONES = `create table if not exists public.vacaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  empleado text not null,
  operario text,
  tipo text not null default 'Vacaciones',
  fecha_inicio date not null,
  fecha_fin date not null,
  dias integer not null default 1,
  estado text not null default 'Pendiente',
  observaciones text,
  created_at timestamptz not null default now()
);`;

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

function esErrorTablaVacaciones(mensaje: string, codigo?: string): boolean {
  const m = (mensaje || "").toLowerCase();
  return (
    codigo === "PGRST205" ||
    (m.includes("could not find the table") && m.includes("vacaciones")) ||
    (m.includes("relation") &&
      m.includes("vacaciones") &&
      m.includes("does not exist")) ||
    m.includes("schema cache")
  );
}

function leerVacacionesLocales(): RegistroVacacion[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_VACACIONES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RegistroVacacion[]) : [];
  } catch {
    return [];
  }
}

function guardarVacacionesLocales(lista: RegistroVacacion[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_VACACIONES_KEY,
      JSON.stringify(lista.slice(0, 60))
    );
  } catch {
    // Ignorar errores de cuota
  }
}

function leerAvisosErrorLocales(): AvisoErrorRegistro[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_AVISOS_ERROR_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AvisoErrorRegistro[]) : [];
  } catch {
    return [];
  }
}

function guardarAvisosErrorLocales(lista: AvisoErrorRegistro[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_AVISOS_ERROR_KEY,
      JSON.stringify(lista.slice(0, 60))
    );
  } catch {
    // Ignorar errores de almacenamiento
  }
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
  const [avisosError, setAvisosError] = useState<AvisoErrorRegistro[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [modoLocalTablaPendiente, setModoLocalTablaPendiente] = useState(false);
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

  const [itemAvisoError, setItemAvisoError] = useState<RegistroVacacion | null>(
    null
  );
  const [motivoError, setMotivoError] = useState("");

  const puedeGestionar =
    usuarioSesion?.rol === "admin" || usuarioSesion?.rol === "jefe";
  const esOperario = usuarioSesion?.rol === "operario";

  useEffect(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    setFormInicio((prev) => prev || hoy);
    setFormFin((prev) => prev || hoy);
  }, []);

  const cargarAvisosError = useCallback(async (esGestor: boolean) => {
    const locales = leerAvisosErrorLocales();
    if (!esGestor || !supabase) {
      setAvisosError(locales);
      return;
    }

    const { data, error } = await supabase
      .from("solicitudes_borrado")
      .select("*")
      .order("creado_en", { ascending: false });

    if (error) {
      const fallback = await supabase.from("solicitudes_borrado").select("*");
      if (!fallback.error && Array.isArray(fallback.data)) {
        const remotos = fallback.data as AvisoErrorRegistro[];
        const idsRemotos = new Set(remotos.map((r) => String(r.id)));
        const combinados = [
          ...remotos,
          ...locales.filter((l) => !idsRemotos.has(String(l.id))),
        ];
        setAvisosError(combinados);
        return;
      }
      setAvisosError(locales);
      return;
    }

    const remotos = (data ?? []) as AvisoErrorRegistro[];
    const idsRemotos = new Set(remotos.map((r) => String(r.id)));
    const combinados = [
      ...remotos,
      ...locales.filter((l) => !idsRemotos.has(String(l.id))),
    ];
    setAvisosError(combinados);
  }, []);

  const cargarVacaciones = useCallback(async () => {
    setCargando(true);
    setErrorMsg(null);
    const locales = leerVacacionesLocales();

    if (!supabase) {
      setModoLocalTablaPendiente(true);
      setRegistros(locales);
      setAvisosError(leerAvisosErrorLocales());
      setCargando(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    let infoUsuario: UsuarioSesion = {
      id: user?.id || "sesion-local",
      email: user?.email || "",
      nombre:
        String(
          (user?.user_metadata as Record<string, unknown> | undefined)?.nombre ||
            (user?.email ? user.email.split("@")[0] : "Operario")
        ).trim() || "Operario",
      codigo: String(
        (user?.user_metadata as Record<string, unknown> | undefined)?.codigo || ""
      ).trim(),
      rol: "operario",
    };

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
        (emailUser ? emailUser.split("@")[0] : "Operario");

      infoUsuario = {
        id: user.id,
        email: emailUser,
        nombre: nombreFinal,
        codigo: codigoPerfil || codigoMeta,
        rol: rolNormalizado,
      };
    }

    setUsuarioSesion(infoUsuario);
    setFormEmpleado((prev) => prev || infoUsuario.nombre);

    const esGestor =
      infoUsuario.rol === "admin" || infoUsuario.rol === "jefe";
    await cargarAvisosError(esGestor);

    const { data, error } = await supabase
      .from("vacaciones")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error) {
      setModoLocalTablaPendiente(false);
      const listaBase = (data ?? []) as RegistroVacacion[];
      const listaFiltrada = listaBase.filter((item) =>
        perteneceAlUsuario(item, infoUsuario)
      );
      setRegistros(listaFiltrada);
      guardarVacacionesLocales(listaFiltrada);
      setCargando(false);
      return;
    }

    if (esErrorTablaVacaciones(error.message || "", error.code)) {
      setModoLocalTablaPendiente(true);
      const filtradasLocal = locales.filter((item) =>
        perteneceAlUsuario(item, infoUsuario)
      );
      setRegistros(filtradasLocal);
      setCargando(false);
      return;
    }

    const fallback = await supabase.from("vacaciones").select("*");
    if (!fallback.error) {
      setModoLocalTablaPendiente(false);
      const listaBase = (fallback.data ?? []) as RegistroVacacion[];
      const listaFiltrada = listaBase.filter((item) =>
        perteneceAlUsuario(item, infoUsuario)
      );
      setRegistros(listaFiltrada);
      guardarVacacionesLocales(listaFiltrada);
    } else if (
      esErrorTablaVacaciones(fallback.error.message || "", fallback.error.code)
    ) {
      setModoLocalTablaPendiente(true);
      const filtradasLocal = locales.filter((item) =>
        perteneceAlUsuario(item, infoUsuario)
      );
      setRegistros(filtradasLocal);
    } else {
      setErrorMsg(fallback.error.message);
      setRegistros(locales);
    }

    setCargando(false);
  }, [cargarAvisosError]);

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

    setProcesando(true);
    setErrorMsg(null);
    setAvisoOk(null);

    const empleadoTexto = esOperario
      ? usuarioSesion?.nombre || usuarioSesion?.email || "Operario"
      : formEmpleado.trim() ||
        usuarioSesion?.nombre ||
        usuarioSesion?.email ||
        "Operario";

    const diasFinal = calcularDiasLaborables(formInicio, formFin);

    const registroLocal: RegistroVacacion = {
      id: `vac-${Date.now()}`,
      user_id: usuarioSesion?.id || null,
      empleado: empleadoTexto,
      operario: empleadoTexto,
      tipo: formTipo,
      fecha_inicio: formInicio,
      fecha_fin: formFin,
      dias: diasFinal,
      estado: "Pendiente",
      observaciones: formObservaciones.trim() || null,
      created_at: new Date().toISOString(),
    };

    if (supabase && !modoLocalTablaPendiente) {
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

      if (usuarioSesion?.id && usuarioSesion.id !== "sesion-local") {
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
        res = await supabase
          .from("vacaciones")
          .insert(sinUserId)
          .select("*")
          .single();
      }

      if (!res.error && res.data) {
        const creado = res.data as RegistroVacacion;
        setRegistros((prev) => {
          const next = [creado, ...prev];
          guardarVacacionesLocales(next);
          return next;
        });
        setModalAbierto(false);
        setFormObservaciones("");
        setAvisoOk("Solicitud de ausencia registrada correctamente.");
        setProcesando(false);
        return;
      }

      if (
        res.error &&
        esErrorTablaVacaciones(res.error.message || "", res.error.code)
      ) {
        setModoLocalTablaPendiente(true);
      } else if (res.error) {
        setErrorMsg(`No se pudo guardar en Supabase: ${res.error.message}`);
        setProcesando(false);
        return;
      }
    }

    setRegistros((prev) => {
      const next = [registroLocal, ...prev];
      guardarVacacionesLocales(next);
      return next;
    });
    setModalAbierto(false);
    setFormObservaciones("");
    setAvisoOk(
      "Solicitud guardada en el navegador (tabla public.vacaciones pendiente en Supabase)."
    );
    setProcesando(false);
  }

  async function handleCambiarEstado(
    id: string,
    nuevoEstado: EstadoSolicitud
  ) {
    if (!puedeGestionar || procesando) return;
    setProcesando(true);
    setErrorMsg(null);

    if (supabase && !modoLocalTablaPendiente) {
      const { error } = await supabase
        .from("vacaciones")
        .update({ estado: nuevoEstado })
        .eq("id", id);

      if (error && !esErrorTablaVacaciones(error.message || "", error.code)) {
        setErrorMsg(`No se pudo actualizar el estado: ${error.message}`);
        setProcesando(false);
        return;
      }
    }

    setRegistros((prev) => {
      const next = prev.map((item) =>
        String(item.id) === String(id) ? { ...item, estado: nuevoEstado } : item
      );
      guardarVacacionesLocales(next);
      return next;
    });
    setAvisoOk(`Solicitud marcada como ${nuevoEstado.toLowerCase()}.`);
    setProcesando(false);
  }

  async function handleEliminarRegistro(id: string) {
    if (!puedeGestionar || procesando) return;
    const confirmar = window.confirm(
      "¿Eliminar este registro de vacaciones/ausencia?"
    );
    if (!confirmar) return;

    setProcesando(true);
    setErrorMsg(null);

    if (supabase && !modoLocalTablaPendiente) {
      const { error } = await supabase.from("vacaciones").delete().eq("id", id);
      if (error && !esErrorTablaVacaciones(error.message || "", error.code)) {
        setErrorMsg(`No se pudo eliminar el registro: ${error.message}`);
        setProcesando(false);
        return;
      }
    }

    setRegistros((prev) => {
      const next = prev.filter((item) => String(item.id) !== String(id));
      guardarVacacionesLocales(next);
      return next;
    });
    setAvisoOk("Registro eliminado.");
    setProcesando(false);
  }

  async function handleEnviarAvisoError(e: React.FormEvent) {
    e.preventDefault();
    if (!itemAvisoError || procesando) return;

    setProcesando(true);
    setErrorMsg(null);

    const detalleRegistro = `${itemAvisoError.empleado || itemAvisoError.operario || "Registro"} (${itemAvisoError.tipo || "Ausencia"} · ${formatearFechaCorta(itemAvisoError.fecha_inicio)} - ${formatearFechaCorta(itemAvisoError.fecha_fin)})`;
    const motivoLimpio =
      motivoError.trim() ||
      "Registro puesto por error; solicito revisión o borrado.";

    const idAviso = `err-${Date.now()}`;
    const ahoraIso = new Date().toISOString();

    const nuevoAviso: AvisoErrorRegistro = {
      id: idAviso,
      modulo: "vacaciones",
      tabla_origen: "vacaciones",
      registro_id: String(itemAvisoError.id),
      resumen_registro: detalleRegistro,
      resumen: detalleRegistro,
      solicitado_por:
        usuarioSesion?.nombre || usuarioSesion?.email || "Operario",
      motivo: motivoLimpio,
      estado: "Pendiente",
      created_at: ahoraIso,
      creado_en: ahoraIso,
    };

    const actualizadosLocal = [nuevoAviso, ...leerAvisosErrorLocales()].slice(
      0,
      60
    );
    guardarAvisosErrorLocales(actualizadosLocal);

    if (supabase) {
      const { error } = await supabase.from("solicitudes_borrado").insert({
        id: idAviso,
        solicitado_por: nuevoAviso.solicitado_por,
        tabla_origen: "vacaciones",
        registro_id: String(itemAvisoError.id),
        resumen: detalleRegistro,
        motivo: motivoLimpio,
        estado: "Pendiente",
        creado_en: ahoraIso,
      });

      if (error && puedeGestionar) {
        setErrorMsg(
          `Aviso guardado en local, pero no en Supabase (${error.message}). Revisa que exista la tabla public.solicitudes_borrado.`
        );
      }
    }

    if (puedeGestionar) {
      setAvisosError((prev) => [nuevoAviso, ...prev]);
    }

    setItemAvisoError(null);
    setMotivoError("");
    setAvisoOk(
      `Aviso de error registrado para "${detalleRegistro}". Queda visible en el panel de avisos de dirección.`
    );
    setProcesando(false);
  }

  async function handleMarcarAvisoRevisado(idAviso: string) {
    if (!puedeGestionar || procesando) return;
    setProcesando(true);

    if (supabase) {
      await supabase
        .from("solicitudes_borrado")
        .update({ estado: "Revisado" })
        .eq("id", idAviso);
    }

    setAvisosError((prev) => {
      const next = prev.map((a) =>
        String(a.id) === String(idAviso) ? { ...a, estado: "Revisado" } : a
      );
      guardarAvisosErrorLocales(next);
      return next;
    });

    setAvisoOk("Aviso marcado como revisado.");
    setProcesando(false);
  }

  async function handleEliminarAviso(idAviso: string) {
    if (!puedeGestionar || procesando) return;
    setProcesando(true);

    if (supabase) {
      await supabase.from("solicitudes_borrado").delete().eq("id", idAviso);
    }

    setAvisosError((prev) => {
      const next = prev.filter((a) => String(a.id) !== String(idAviso));
      guardarAvisosErrorLocales(next);
      return next;
    });

    setAvisoOk("Aviso eliminado.");
    setProcesando(false);
  }

  async function copiarSqlTabla() {
    try {
      await navigator.clipboard.writeText(SQL_TABLA_VACACIONES);
      setAvisoOk("SQL de public.vacaciones copiado para pegarlo en Supabase.");
    } catch {
      setErrorMsg("No se pudo copiar el SQL al portapapeles.");
    }
  }

  function exportarCsv() {
    const cabecera =
      "ID,Empleado,Tipo,Fecha Inicio,Fecha Fin,Dias,Estado,Observaciones\n";
    const filas = registrosFiltrados
      .map((r) => {
        const nombre = String(r.empleado || r.operario || "").replaceAll(
          '"',
          '""'
        );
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
        {modoLocalTablaPendiente && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-xs text-stone-700">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>
                La tabla <strong>public.vacaciones</strong> aún no aparece en el
                esquema de Supabase: estás trabajando con respaldo local sin
                bloquear el guardado.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copiarSqlTabla()}
              className="px-3.5 py-1.5 rounded-full bg-white border border-stone-200/80 hover:bg-stone-100 text-[11px] font-medium text-stone-800 shrink-0 cursor-pointer"
            >
              Copiar SQL tabla
            </button>
          </div>
        )}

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

        {puedeGestionar && (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-700" />
                <h2 className="text-sm font-semibold text-stone-900">
                  Avisos de error / solicitudes de revisión
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200/80">
                  {avisosError.length}
                </span>
              </div>
              <button
                type="button"
                disabled={cargando || procesando}
                onClick={() => {
                  void cargarAvisosError(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-[11px] font-medium text-stone-700 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refrescar avisos</span>
              </button>
            </div>

            {avisosError.length === 0 ? (
              <p className="text-xs text-stone-400 py-2">
                No hay avisos de error pendientes en este momento.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {avisosError.map((av) => {
                  const resumenTexto =
                    av.resumen || av.resumen_registro || "Registro de vacaciones";
                  const estadoAviso = av.estado || "Pendiente";
                  return (
                    <div
                      key={av.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-stone-900">
                            {resumenTexto}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              estadoAviso.toLowerCase() === "revisado"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                                : "bg-amber-50 text-amber-900 border-amber-200/80"
                            }`}
                          >
                            {estadoAviso}
                          </span>
                        </div>
                        <p className="text-stone-600">
                          <strong>Motivo:</strong> {av.motivo || "—"}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          Avisado por {av.solicitado_por || "Usuario"} ·{" "}
                          {formatearFechaCorta(av.creado_en || av.created_at)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {estadoAviso.toLowerCase() !== "revisado" && (
                          <button
                            type="button"
                            disabled={procesando}
                            onClick={() => void handleMarcarAvisoRevisado(av.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/80 text-[11px] font-medium cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Revisado</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={procesando}
                          onClick={() => void handleEliminarAviso(av.id)}
                          title="Eliminar aviso"
                          className="p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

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
                            <button
                              type="button"
                              disabled={procesando}
                              onClick={() => {
                                setItemAvisoError(item);
                                setMotivoError("");
                              }}
                              title="Avisar error o solicitar borrado"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/80 text-[11px] font-medium cursor-pointer"
                            >
                              <AlertTriangle className="w-3 h-3 text-amber-800" />
                              <span>Avisar error</span>
                            </button>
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

        {itemAvisoError && (
          <div className="fixed inset-0 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] max-w-md w-full p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Avisar de error o solicitar borrado
                  </h3>
                  <p className="text-xs text-stone-500">
                    Se enviará el aviso para que revises o elimines el registro.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setItemAvisoError(null)}
                  className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  void handleEnviarAvisoError(e);
                }}
                className="space-y-3.5 text-xs"
              >
                <div className="p-3 rounded-2xl bg-white border border-stone-200/75 text-stone-700">
                  <span className="text-[11px] text-stone-400 block">
                    Registro afectado
                  </span>
                  <strong className="font-semibold text-stone-900">
                    {itemAvisoError.empleado ||
                      itemAvisoError.operario ||
                      "Registro"}{" "}
                    · {itemAvisoError.tipo || "Vacaciones"} (
                    {formatearFechaCorta(itemAvisoError.fecha_inicio)} -{" "}
                    {formatearFechaCorta(itemAvisoError.fecha_fin)})
                  </strong>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-stone-700">
                    ¿Qué se ha puesto por error?
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={motivoError}
                    onChange={(e) => setMotivoError(e.target.value)}
                    placeholder="Ej. Fechas equivocadas, duplicado o enviado por error..."
                    className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200/70">
                  <button
                    type="button"
                    onClick={() => setItemAvisoError(null)}
                    className="px-4 py-2 font-medium text-stone-600 bg-white border border-stone-200/80 hover:bg-stone-100 rounded-full cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={procesando}
                    className="px-5 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-full cursor-pointer"
                  >
                    {procesando ? "Enviando..." : "Enviar aviso de error"}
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