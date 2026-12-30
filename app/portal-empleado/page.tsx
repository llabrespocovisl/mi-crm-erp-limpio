"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { supabase } from "../../lib/supabaseClient";
import ModuloShell from "../components/ModuloShell";
import {
  Clock,
  FileCheck2,
  CalendarDays,
  Camera,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  Trash2,
  FileText,
  Building2,
  UserCheck,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

interface AccesoRapido {
  titulo: string;
  descripcion: string;
  href: string;
  estadoNota: string;
  icono: React.ComponentType<{ className?: string }>;
}

interface SolicitudVacacion {
  id: string;
  empleado: string;
  tipo: "Vacaciones" | "Asuntos propios" | "Ausencia médica";
  fechaInicio: string;
  fechaFin: string;
  motivo: string;
  estado: "Pendiente" | "Aprobada";
}

interface AlbaranSubido {
  id: string;
  empleado: string;
  referencia: string;
  obra: string;
  nombreArchivo: string;
  tipoArchivo: string;
  previewUrl: string;
  fechaSubida: string;
}

interface EmpleadoOpcion {
  id: string;
  etiqueta: string;
  email: string;
}

const FECHA_BASE_ISO = "2026-12-23";
const FECHA_BASE_CORTA = "23/12/2026";

const OBRAS_ALBARAN = [
  "Excavación y Rebaje Solar Son Vida",
  "Transporte Áridos Variante Inca",
  "COD.23 · FELANITX",
  "COD.24 · ALGAIDA",
  "COD.27 · SON CARRIO",
  "COD.31 · SON VERI",
  "COD.32 · SA TAULERA",
  "COD.34 · SOLLE",
];

const ACCESOS_EMPLEADO: AccesoRapido[] = [
  {
    titulo: "Fichajes y jornada",
    descripcion: "Registra tu entrada, pausas y salida diaria con hora exacta.",
    href: "/fichajes",
    estadoNota: "Disponible",
    icono: Clock,
  },
  {
    titulo: "Partes de horas",
    descripcion: "Completa y revisa tus partes de trabajo y horas imputadas.",
    href: "/partes",
    estadoNota: "Disponible",
    icono: Clock,
  },
  {
    titulo: "Informes diarios",
    descripcion: "Anota el avance diario de la tarea o trabajo realizado.",
    href: "/informes-diarios",
    estadoNota: "Disponible",
    icono: FileCheck2,
  },
];

const STORAGE_VACACIONES_KEY = "nexus_portal_vacaciones_v1";
const STORAGE_ALBARANES_KEY = "nexus_portal_albaranes_v1";
const TABLA_VACACIONES = "solicitudes_vacaciones";
const TABLA_ALBARANES = "albaranes_portal";
const TABLA_SOLICITUDES_BORRADO = "solicitudes_borrado";

function formatearFechaIso(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function normalizarTipoVacacion(raw: unknown): SolicitudVacacion["tipo"] {
  const txt = String(raw || "");
  if (txt === "Asuntos propios") return "Asuntos propios";
  if (txt === "Ausencia médica") return "Ausencia médica";
  return "Vacaciones";
}

function normalizarEstadoVacacion(raw: unknown): SolicitudVacacion["estado"] {
  return String(raw || "") === "Aprobada" ? "Aprobada" : "Pendiente";
}

function mapVacacionFila(row: Record<string, unknown>): SolicitudVacacion {
  const inicio = String(row.fecha_inicio ?? row.fechaInicio ?? FECHA_BASE_ISO);
  const fin = String(row.fecha_fin ?? row.fechaFin ?? inicio);
  return {
    id: String(row.id ?? `vac-${inicio}`),
    empleado: String(row.empleado ?? ""),
    tipo: normalizarTipoVacacion(row.tipo),
    fechaInicio: inicio,
    fechaFin: fin,
    motivo: String(row.motivo ?? "Solicitud registrada desde el portal"),
    estado: normalizarEstadoVacacion(row.estado),
  };
}

function mapAlbaranFila(row: Record<string, unknown>): AlbaranSubido {
  return {
    id: String(row.id ?? `alb-${Date.now()}`),
    empleado: String(row.empleado ?? ""),
    referencia: String(row.referencia ?? "ALB"),
    obra: String(row.obra ?? OBRAS_ALBARAN[0]),
    nombreArchivo: String(
      row.nombre_archivo ?? row.nombreArchivo ?? "Albaran_sin_adjunto.jpg"
    ),
    tipoArchivo: String(row.tipo_archivo ?? row.tipoArchivo ?? "image/jpeg"),
    previewUrl: String(row.preview_url ?? row.previewUrl ?? ""),
    fechaSubida: String(
      row.fecha_subida ?? row.fechaSubida ?? FECHA_BASE_CORTA
    ),
  };
}

export default function PaginaSeccion() {
  const [empleadosDisponibles, setEmpleadosDisponibles] = useState<EmpleadoOpcion[]>([]);
  const [empleadoActivo, setEmpleadoActivo] = useState<string>("");
  const [esOperario, setEsOperario] = useState<boolean>(true);
  const [hoyIso, setHoyIso] = useState<string>(FECHA_BASE_ISO);
  const [fechaCortaHoy, setFechaCortaHoy] = useState<string>(FECHA_BASE_CORTA);

  const [panelAbierto, setPanelAbierto] = useState<
    "ninguno" | "vacaciones" | "albaranes"
  >("ninguno");
  const [avisoSeccion, setAvisoSeccion] = useState<string | null>(null);

  const [vacaciones, setVacaciones] = useState<SolicitudVacacion[]>([]);
  const [tipoVacacion, setTipoVacacion] =
    useState<SolicitudVacacion["tipo"]>("Vacaciones");
  const [fechaInicio, setFechaInicio] = useState<string>(FECHA_BASE_ISO);
  const [fechaFin, setFechaFin] = useState<string>(FECHA_BASE_ISO);
  const [motivoVacacion, setMotivoVacacion] = useState<string>("");

  const [albaranes, setAlbaranes] = useState<AlbaranSubido[]>([]);
  const [referenciaAlbaran, setReferenciaAlbaran] = useState<string>("");
  const [obraAlbaran, setObraAlbaran] = useState<string>(OBRAS_ALBARAN[0]);
  const [archivoAlbaran, setArchivoAlbaran] = useState<{
    nombre: string;
    tipo: string;
    dataUrl: string;
  } | null>(null);

  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    const ahora = new Date();
    const iso = formatearFechaIso(ahora);
    const corta = ahora.toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    setHoyIso(iso);
    setFechaCortaHoy(corta);
    setFechaInicio(iso);
    setFechaFin(iso);
  }, []);

  const cargarRegistrosPortal = useCallback(
    async (nombreEmpleado: string, soloEsteEmpleado: boolean) => {
      let vacLocal: SolicitudVacacion[] = [];
      let albLocal: AlbaranSubido[] = [];

      if (typeof window !== "undefined") {
        try {
          const rawVac = window.localStorage.getItem(STORAGE_VACACIONES_KEY);
          if (rawVac) {
            const parsedVac = JSON.parse(rawVac);
            if (Array.isArray(parsedVac)) {
              vacLocal = parsedVac as SolicitudVacacion[];
            }
          }
        } catch {
          // Ignorar errores de lectura local
        }

        try {
          const rawAlb = window.localStorage.getItem(STORAGE_ALBARANES_KEY);
          if (rawAlb) {
            const parsedAlb = JSON.parse(rawAlb);
            if (Array.isArray(parsedAlb)) {
              albLocal = parsedAlb as AlbaranSubido[];
            }
          }
        } catch {
          // Ignorar errores de lectura local
        }
      }

      if (!supabase) {
        setVacaciones(vacLocal);
        setAlbaranes(albLocal);
        return;
      }

      try {
        let queryVac = supabase
          .from(TABLA_VACACIONES)
          .select("*")
          .order("fecha_inicio", { ascending: false });

        if (soloEsteEmpleado && nombreEmpleado) {
          queryVac = queryVac.eq("empleado", nombreEmpleado);
        }

        const { data: rowsVac, error: errVac } = await queryVac.limit(200);
        if (!errVac && Array.isArray(rowsVac)) {
          const mapeadas = rowsVac.map((r) =>
            mapVacacionFila(r as Record<string, unknown>)
          );
          setVacaciones(mapeadas);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem(
                STORAGE_VACACIONES_KEY,
                JSON.stringify(mapeadas)
              );
            } catch {
              // Ignorar
            }
          }
        } else {
          setVacaciones(vacLocal);
        }
      } catch {
        setVacaciones(vacLocal);
      }

      try {
        let queryAlb = supabase
          .from(TABLA_ALBARANES)
          .select("*")
          .order("id", { ascending: false });

        if (soloEsteEmpleado && nombreEmpleado) {
          queryAlb = queryAlb.eq("empleado", nombreEmpleado);
        }

        const { data: rowsAlb, error: errAlb } = await queryAlb.limit(120);
        if (!errAlb && Array.isArray(rowsAlb)) {
          const mapeados = rowsAlb.map((r) =>
            mapAlbaranFila(r as Record<string, unknown>)
          );
          setAlbaranes(mapeados);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem(
                STORAGE_ALBARANES_KEY,
                JSON.stringify(mapeados.slice(0, 40))
              );
            } catch {
              // Ignorar
            }
          }
        } else {
          setAlbaranes(albLocal);
        }
      } catch {
        setAlbaranes(albLocal);
      }
    },
    []
  );

  useEffect(() => {
    let activo = true;

    async function cargarDatosPortal() {
      if (!supabase) {
        if (activo) setCargado(true);
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      const userId = user?.id || "";
      const userEmail = (user?.email || "").toLowerCase();

      let rolActual = "operario";
      if (userId) {
        const { data: perfil } = await supabase
          .from("profiles")
          .select("rol")
          .eq("id", userId)
          .maybeSingle();
        if (perfil?.rol) {
          rolActual = String(perfil.rol).toLowerCase();
        }
      }

      const soloSuyo = rolActual === "operario";
      if (activo) {
        setEsOperario(soloSuyo);
      }

      let empleadoInicial = "";
      const { data: operariosRows } = await supabase
        .from("operarios")
        .select("id, nombre, apellidos, email")
        .order("nombre", { ascending: true });

      if (activo && Array.isArray(operariosRows)) {
        const opciones: EmpleadoOpcion[] = operariosRows.map((op) => {
          const nombreCompleto = `${op.nombre || ""} ${op.apellidos || ""}`.trim();
          return {
            id: String(op.id),
            etiqueta: nombreCompleto || String(op.email || ""),
            email: String(op.email || "").toLowerCase(),
          };
        });

        const propia = opciones.find(
          (op) => op.id === userId || (userEmail && op.email === userEmail)
        );

        if (soloSuyo && propia) {
          setEmpleadosDisponibles([propia]);
          empleadoInicial = propia.etiqueta;
          setEmpleadoActivo(propia.etiqueta);
        } else {
          setEmpleadosDisponibles(opciones);
          empleadoInicial = propia?.etiqueta || opciones[0]?.etiqueta || "";
          setEmpleadoActivo(empleadoInicial);
        }
      }

      if (activo) {
        await cargarRegistrosPortal(empleadoInicial, soloSuyo);
        setCargado(true);
      }
    }

    void cargarDatosPortal();
    return () => {
      activo = false;
    };
  }, [cargarRegistrosPortal]);

  useEffect(() => {
    if (!cargado || !empleadoActivo) return;
    void cargarRegistrosPortal(empleadoActivo, esOperario);
  }, [cargado, empleadoActivo, esOperario, cargarRegistrosPortal]);

  useEffect(() => {
    if (!cargado || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_VACACIONES_KEY,
        JSON.stringify(vacaciones)
      );
    } catch {
      // Ignorar errores de escritura
    }
  }, [vacaciones, cargado]);

  useEffect(() => {
    if (!cargado || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_ALBARANES_KEY,
        JSON.stringify(albaranes.slice(0, 40))
      );
    } catch {
      // Ignorar errores de cuota si hay imágenes pesadas
    }
  }, [albaranes, cargado]);

  const vacacionesEmpleado = useMemo(
    () => vacaciones.filter((v) => v.empleado === empleadoActivo),
    [vacaciones, empleadoActivo]
  );

  const albaranesEmpleado = useMemo(
    () => albaranes.filter((a) => a.empleado === empleadoActivo),
    [albaranes, empleadoActivo]
  );

  async function crearSolicitudVacacion(e: React.FormEvent) {
    e.preventDefault();
    if (!fechaInicio || !fechaFin) return;

    const nueva: SolicitudVacacion = {
      id: `vac-${fechaInicio}-${Date.now()}`,
      empleado: empleadoActivo,
      tipo: tipoVacacion,
      fechaInicio,
      fechaFin: fechaFin < fechaInicio ? fechaInicio : fechaFin,
      motivo: motivoVacacion.trim() || "Solicitud registrada desde el portal",
      estado: "Pendiente",
    };

    setVacaciones((prev) => [nueva, ...prev]);
    setMotivoVacacion("");

    if (supabase) {
      const { error } = await supabase.from(TABLA_VACACIONES).upsert(
        {
          id: nueva.id,
          empleado: nueva.empleado,
          tipo: nueva.tipo,
          fecha_inicio: nueva.fechaInicio,
          fecha_fin: nueva.fechaFin,
          motivo: nueva.motivo,
          estado: nueva.estado,
        },
        { onConflict: "id" }
      );
      if (error) {
        setAvisoSeccion(
          `Solicitud guardada en respaldo local para ${empleadoActivo} (revisa la tabla ${TABLA_VACACIONES} en Supabase).`
        );
        return;
      }
    }

    setAvisoSeccion(
      `Solicitud de ${tipoVacacion.toLowerCase()} registrada para ${empleadoActivo}.`
    );
  }

  async function enviarSolicitudBorrado(
    tablaOrigen: "solicitudes_vacaciones" | "albaranes_portal",
    registroId: string,
    resumen: string
  ) {
    const idSol = `del-${Date.now()}`;
    if (supabase) {
      const { error } = await supabase.from(TABLA_SOLICITUDES_BORRADO).insert({
        id: idSol,
        solicitado_por: empleadoActivo || "Operario",
        tabla_origen: tablaOrigen,
        registro_id: registroId,
        resumen,
        motivo: "Solicitud de borrado enviada desde Portal del Empleado",
        estado: "Pendiente",
      });

      if (error) {
        setAvisoSeccion(
          `No se pudo enviar la solicitud de borrado (${error.message}). Avísalo a administración.`
        );
        return;
      }
    }

    setAvisoSeccion(
      `Solicitud de borrado enviada para: ${resumen}. Queda pendiente de revisión por admin/jefe.`
    );
  }

  async function eliminarSolicitudVacacion(item: SolicitudVacacion) {
    if (esOperario) {
      await enviarSolicitudBorrado(
        "solicitudes_vacaciones",
        item.id,
        `Vacación/ausencia (${item.tipo} · ${item.fechaInicio} a ${item.fechaFin}) de ${item.empleado}`
      );
      return;
    }

    setVacaciones((prev) => prev.filter((v) => v.id !== item.id));
    if (supabase) {
      await supabase.from(TABLA_VACACIONES).delete().eq("id", item.id);
    }
  }

  function manejarArchivoAlbaran(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const resultado = typeof reader.result === "string" ? reader.result : "";
      setArchivoAlbaran({
        nombre: file.name,
        tipo: file.type || "documento",
        dataUrl: resultado,
      });
    };
    reader.readAsDataURL(file);
  }

  async function guardarAlbaran(e: React.FormEvent) {
    e.preventDefault();
    const refLimpia =
      referenciaAlbaran.trim() ||
      `ALB-${hoyIso.replaceAll("-", "")}-${albaranes.length + 1}`;
    const nombreDoc = archivoAlbaran?.nombre || "Albaran_sin_adjunto.jpg";

    const nuevo: AlbaranSubido = {
      id: `alb-${hoyIso}-${Date.now()}`,
      empleado: empleadoActivo,
      referencia: refLimpia,
      obra: obraAlbaran,
      nombreArchivo: nombreDoc,
      tipoArchivo: archivoAlbaran?.tipo || "image/jpeg",
      previewUrl: archivoAlbaran?.dataUrl || "",
      fechaSubida: fechaCortaHoy,
    };

    setAlbaranes((prev) => [nuevo, ...prev]);
    setReferenciaAlbaran("");
    setArchivoAlbaran(null);

    if (supabase) {
      const { error } = await supabase.from(TABLA_ALBARANES).upsert(
        {
          id: nuevo.id,
          empleado: nuevo.empleado,
          referencia: nuevo.referencia,
          obra: nuevo.obra,
          nombre_archivo: nuevo.nombreArchivo,
          tipo_archivo: nuevo.tipoArchivo,
          preview_url: nuevo.previewUrl,
          fecha_subida: nuevo.fechaSubida,
        },
        { onConflict: "id" }
      );
      if (error) {
        setAvisoSeccion(
          `Albarán ${refLimpia} guardado en respaldo local para ${obraAlbaran} (revisa la tabla ${TABLA_ALBARANES} en Supabase).`
        );
        return;
      }
    }

    setAvisoSeccion(
      `Albarán ${refLimpia} guardado para ${obraAlbaran} (sin importes ni facturación).`
    );
  }

  async function eliminarAlbaran(item: AlbaranSubido) {
    if (esOperario) {
      await enviarSolicitudBorrado(
        "albaranes_portal",
        item.id,
        `Albarán ${item.referencia} (${item.obra} · ${item.nombreArchivo}) de ${item.empleado}`
      );
      return;
    }

    setAlbaranes((prev) => prev.filter((a) => a.id !== item.id));
    if (supabase) {
      await supabase.from(TABLA_ALBARANES).delete().eq("id", item.id);
    }
  }

  return (
    <ModuloShell
      titulo="Portal del Empleado"
      descripcion="Tu espacio de trabajo: fichajes, partes de horas, informes diarios, vacaciones y subida de albaranes."
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-stone-800 space-y-5`}
      >
        <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900">
              <UserCheck className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-stone-400">
                Empleado activo · {fechaCortaHoy}
              </p>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                {esOperario ? (
                  <span className="px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-xs font-semibold text-stone-900">
                    {empleadoActivo || "Cargando ficha..."}
                  </span>
                ) : (
                  <select
                    value={empleadoActivo}
                    onChange={(e) => setEmpleadoActivo(e.target.value)}
                    aria-label="Seleccionar empleado"
                    className="px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-xs font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    {empleadosDisponibles.map((emp) => (
                      <option key={emp.id} value={emp.etiqueta}>
                        {emp.etiqueta}
                      </option>
                    ))}
                  </select>
                )}
                <Link
                  href="/notas-jefe"
                  className="text-[11px] font-medium text-stone-600 hover:text-stone-900 px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80"
                >
                  Mi agenda y avisos
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center sm:min-w-[320px]">
            <div className="bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3 py-2">
              <p className="text-[10px] text-stone-400">Vacaciones</p>
              <p className="text-sm font-semibold text-stone-900">
                {vacacionesEmpleado.length}
              </p>
            </div>
            <div className="bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3 py-2">
              <p className="text-[10px] text-stone-400">Albaranes</p>
              <p className="text-sm font-semibold text-stone-900">
                {albaranesEmpleado.length}
              </p>
            </div>
            <div className="bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3 py-2">
              <p className="text-[10px] text-stone-400">Jornada</p>
              <p className="text-xs font-semibold text-emerald-800 mt-0.5">
                Activa
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ACCESOS_EMPLEADO.map((item) => {
            const Icono = item.icono;

            return (
              <Link
                key={item.titulo}
                href={item.href}
                className="group bg-white/95 border border-stone-200/75 hover:bg-[#FAF9F6] rounded-[28px] p-5 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900">
                      <Icono className="w-4 h-4" />
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      {item.estadoNota}
                    </span>
                  </div>

                  <h2 className="text-sm font-semibold text-stone-900 pt-1">
                    {item.titulo}
                  </h2>
                  <p className="text-xs leading-relaxed text-stone-500">
                    {item.descripcion}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 text-xs font-semibold text-stone-800 group-hover:text-indigo-700">
                  <span>Abrir apartado</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-stone-900">
                <CalendarDays className="w-4 h-4 text-amber-800" />
                <span>Vacaciones y ausencias</span>
              </div>
              <p className="text-xs leading-relaxed text-stone-500">
                Consulta tus días solicitados o envía una petición de vacaciones desde tu espacio personal.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  setPanelAbierto((prev) =>
                    prev === "vacaciones" ? "ninguno" : "vacaciones"
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <span>
                  {panelAbierto === "vacaciones"
                    ? "Ocultar vacaciones"
                    : "Solicitar o ver vacaciones"}
                </span>
              </button>
              <Link
                href="/vacaciones"
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 text-xs font-medium"
              >
                <span>Ver calendario general</span>
              </Link>
            </div>
          </div>

          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-stone-900">
                <Camera className="w-4 h-4 text-amber-800" />
                <span>Subir albarán (foto o escaneo)</span>
              </div>
              <p className="text-xs leading-relaxed text-stone-500">
                Adjunta una foto o documento escaneado de tus albaranes de entrega sin ver importes ni facturación.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  setPanelAbierto((prev) =>
                    prev === "albaranes" ? "ninguno" : "albaranes"
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF9F6] hover:bg-stone-100 text-stone-900 border border-stone-200/80 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>
                  {panelAbierto === "albaranes"
                    ? "Ocultar subida de albarán"
                    : "Subir foto o escaneo"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {panelAbierto === "vacaciones" && (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-900">
                Vacaciones y ausencias · {empleadoActivo}
              </h3>
              <button
                type="button"
                onClick={() => setPanelAbierto("ninguno")}
                className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
                aria-label="Cerrar panel de vacaciones"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void crearSolicitudVacacion(e)}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
            >
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Tipo
                </label>
                <select
                  value={tipoVacacion}
                  onChange={(e) =>
                    setTipoVacacion(
                      e.target.value as SolicitudVacacion["tipo"]
                    )
                  }
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                >
                  <option value="Vacaciones">Vacaciones</option>
                  <option value="Asuntos propios">Asuntos propios</option>
                  <option value="Ausencia médica">Ausencia médica</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Desde
                </label>
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Hasta
                </label>
                <input
                  type="date"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Motivo / nota
                </label>
                <input
                  type="text"
                  value={motivoVacacion}
                  onChange={(e) => setMotivoVacacion(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Solicitar</span>
                </button>
              </div>
            </form>

            {vacacionesEmpleado.length === 0 ? (
              <p className="text-xs text-stone-400">
                No hay solicitudes registradas para {empleadoActivo}.
              </p>
            ) : (
              <div className="space-y-2">
                {vacacionesEmpleado.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl px-4 py-2.5 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-stone-900">
                        {v.tipo} · {v.fechaInicio} a {v.fechaFin}
                      </p>
                      <p className="text-[11px] text-stone-500">{v.motivo}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-900 border border-amber-200/80">
                        {v.estado}
                      </span>
                      <button
                        type="button"
                        onClick={() => void eliminarSolicitudVacacion(v)}
                        className={
                          esOperario
                            ? "px-2.5 py-1 rounded-full text-[10px] font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 cursor-pointer"
                            : "p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        }
                        aria-label={
                          esOperario
                            ? "Solicitar borrado de solicitud"
                            : "Eliminar solicitud"
                        }
                      >
                        {esOperario ? (
                          "Solicitar borrado"
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {panelAbierto === "albaranes" && (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Subir albarán (foto o escaneo) · {empleadoActivo}
                </h3>
                <p className="text-[11px] text-stone-400">
                  Vista operativa sin importes ni datos de facturación.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanelAbierto("ninguno")}
                className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
                aria-label="Cerrar panel de albaranes"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void guardarAlbaran(e)}
              className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
            >
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Nº o referencia albarán
                </label>
                <input
                  type="text"
                  value={referenciaAlbaran}
                  onChange={(e) => setReferenciaAlbaran(e.target.value)}
                  placeholder="Ej. ALB-204"
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Obra / destino
                </label>
                <select
                  value={obraAlbaran}
                  onChange={(e) => setObraAlbaran(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                >
                  {OBRAS_ALBARAN.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Foto o documento escaneado
                </label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={manejarArchivoAlbaran}
                  className="w-full px-2.5 py-1.5 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-[11px] text-stone-700 file:mr-2 file:px-2.5 file:py-1 file:rounded-full file:border-0 file:bg-amber-50 file:text-amber-900 file:font-medium"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Guardar albarán</span>
                </button>
              </div>
            </form>

            {archivoAlbaran?.dataUrl &&
              archivoAlbaran.tipo.startsWith("image/") && (
                <div className="bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-3 flex items-center gap-3">
                  <img
                    src={archivoAlbaran.dataUrl}
                    alt={archivoAlbaran.nombre}
                    className="w-16 h-16 object-cover rounded-xl border border-stone-200"
                  />
                  <div className="text-xs">
                    <p className="font-semibold text-stone-900">
                      Vista previa: {archivoAlbaran.nombre}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Listo para guardar en el registro operativo.
                    </p>
                  </div>
                </div>
              )}

            {albaranesEmpleado.length === 0 ? (
              <p className="text-xs text-stone-400">
                Aún no has subido albaranes para {empleadoActivo}.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {albaranesEmpleado.map((alb) => (
                  <div
                    key={alb.id}
                    className="flex items-center justify-between gap-3 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {alb.previewUrl &&
                      alb.tipoArchivo.startsWith("image/") ? (
                        <img
                          src={alb.previewUrl}
                          alt={alb.referencia}
                          className="w-12 h-12 object-cover rounded-xl border border-stone-200 shrink-0"
                        />
                      ) : (
                        <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white border border-stone-200 text-stone-600 shrink-0">
                          <FileText className="w-5 h-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-900 truncate">
                          {alb.referencia} · {alb.nombreArchivo}
                        </p>
                        <p className="text-[11px] text-stone-500 inline-flex items-center gap-1 truncate">
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span>
                            {alb.obra} · {alb.fechaSubida}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void eliminarAlbaran(alb)}
                      className={
                        esOperario
                          ? "px-2.5 py-1 rounded-full text-[10px] font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 cursor-pointer shrink-0"
                          : "p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                      }
                      aria-label={
                        esOperario
                          ? "Solicitar borrado de albarán"
                          : "Eliminar albarán"
                      }
                    >
                      {esOperario ? (
                        "Solicitar borrado"
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {avisoSeccion && (
          <div className="bg-amber-50/90 border border-amber-200/80 rounded-full px-4 py-2.5 text-xs text-amber-950 flex items-center justify-between gap-2">
            <span>{avisoSeccion}</span>
            <button
              type="button"
              onClick={() => setAvisoSeccion(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}