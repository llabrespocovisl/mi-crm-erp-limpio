"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { supabase } from "../../lib/supabaseClient";
import ModuloShell from "../components/ModuloShell";
import {
  Clock,
  Send,
  Inbox,
  Calendar,
  Users,
  Euro,
  Truck,
  Shovel,
  RefreshCw,
  MessageSquare,
  Bell,
  CalendarRange,
  CheckCircle2,
  X,
  ArrowUpRight,
  Pencil,
  Save,
  Trash2,
  Check,
  Search,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Receipt,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const STORAGE_MENSAJES_KEY = "nexus_resumen_mensajes_v2";
const STORAGE_SEMANA_KEY = "nexus_resumen_semana_v2";
const STORAGE_AVISOS_RESUELTOS_KEY = "nexus_resumen_avisos_resueltos_v1";
const STORAGE_AVISOS_OCULTOS_HOY_KEY = "nexus_resumen_avisos_oculto_hoy_v1";
const TABLA_MENSAJES = "resumen_mensajes";
const TABLA_SEMANA = "resumen_plan_semanal";

const DIAS_SEMANA = [
  { key: "lunes", label: "Lun", nombre: "Lunes" },
  { key: "martes", label: "Mar", nombre: "Martes" },
  { key: "miercoles", label: "Mié", nombre: "Miércoles" },
  { key: "jueves", label: "Jue", nombre: "Jueves" },
  { key: "viernes", label: "Vie", nombre: "Viernes" },
  { key: "sabado", label: "Sáb", nombre: "Sábado" },
  { key: "domingo", label: "Dom", nombre: "Domingo" },
] as const;

const PLANTILLAS_MENSAJE: {
  titulo: string;
  texto: string;
  tipo: MensajeRecordatorio["tipo"];
}[] = [
  {
    titulo: "Recordar fichaje",
    texto: "Recordatorio: registra tu fichaje de entrada/salida en Fichajes.",
    tipo: "recordatorio_fichaje",
  },
  {
    titulo: "Parte diario",
    texto: "Recuerda enviar el parte diario con horas, obra y vehículo.",
    tipo: "aviso_gestion",
  },
  {
    titulo: "Albarán pendiente",
    texto: "Por favor revisa y sube el albarán firmado o pendiente de hoy.",
    tipo: "aviso_gestion",
  },
];

type DiaSemanaKey = (typeof DIAS_SEMANA)[number]["key"];
type SubvistaResumen = "hoy" | "turnos" | "mensajes";
type PestanaEquipo = "sin_fichar" | "fichados" | "sin_parte";

interface ObraItem {
  id: string;
  nombre?: string | null;
  titulo?: string | null;
  estado?: string | null;
  cliente?: string | null;
}

interface MensajeRecordatorio {
  id: string;
  destinatario: string;
  texto: string;
  tipo: "recordatorio_fichaje" | "aviso_gestion" | "mensaje";
  hora: string;
  fecha: string;
  leido?: boolean;
}

interface PlanDiaSemana {
  obra: string;
  equipo: string;
  nota: string;
  alerta?: string;
}

interface AvisoGestion {
  id: string;
  titulo: string;
  detalle: string;
  etiqueta: string;
  href: string;
  accion: string;
  tono: "indigo" | "sky" | "amber";
}

function formatearFechaISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function crearIdUnico(prefijo: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefijo}-${crypto.randomUUID()}`;
  }
  return `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function leerMensajesLocales(): MensajeRecordatorio[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MENSAJES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as MensajeRecordatorio[]).map((m) => ({
          ...m,
          leido: Boolean(m.leido),
        }))
      : [];
  } catch {
    return [];
  }
}

function guardarMensajesLocales(items: MensajeRecordatorio[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_MENSAJES_KEY,
      JSON.stringify(items.slice(0, 100))
    );
  } catch {
    // Ignorar error de almacenamiento
  }
}

function crearPlanSemanaVacio(): Record<DiaSemanaKey, PlanDiaSemana> {
  return {
    lunes: { obra: "", equipo: "", nota: "" },
    martes: { obra: "", equipo: "", nota: "" },
    miercoles: { obra: "", equipo: "", nota: "" },
    jueves: { obra: "", equipo: "", nota: "" },
    viernes: { obra: "", equipo: "", nota: "" },
    sabado: { obra: "", equipo: "", nota: "" },
    domingo: { obra: "", equipo: "", nota: "" },
  };
}

function normalizarPlanSemana(
  fuente: Partial<Record<DiaSemanaKey, PlanDiaSemana>> | null | undefined
): Record<DiaSemanaKey, PlanDiaSemana> {
  const base = crearPlanSemanaVacio();
  if (!fuente) return base;
  const merged = { ...base };
  for (const d of DIAS_SEMANA) {
    if (fuente[d.key]) {
      merged[d.key] = {
        obra: String(fuente[d.key]?.obra ?? ""),
        equipo: String(fuente[d.key]?.equipo ?? ""),
        nota: String(fuente[d.key]?.nota ?? ""),
        alerta: fuente[d.key]?.alerta
          ? String(fuente[d.key]?.alerta)
          : undefined,
      };
    }
  }
  return merged;
}

function leerPlanSemanaLocal(): Record<DiaSemanaKey, PlanDiaSemana> {
  if (typeof window === "undefined") return crearPlanSemanaVacio();
  try {
    const raw = window.localStorage.getItem(STORAGE_SEMANA_KEY);
    if (!raw) return crearPlanSemanaVacio();
    return normalizarPlanSemana(
      JSON.parse(raw) as Partial<Record<DiaSemanaKey, PlanDiaSemana>>
    );
  } catch {
    return crearPlanSemanaVacio();
  }
}

function guardarPlanSemanaLocal(plan: Record<DiaSemanaKey, PlanDiaSemana>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_SEMANA_KEY, JSON.stringify(plan));
  } catch {
    // Ignorar error de almacenamiento
  }
}

async function sincronizarMensajeSupabase(msg: MensajeRecordatorio) {
  try {
    await supabase.from(TABLA_MENSAJES).upsert(
      {
        id: msg.id,
        destinatario: msg.destinatario,
        texto: msg.texto,
        tipo: msg.tipo,
        hora: msg.hora,
        fecha: msg.fecha,
        leido: Boolean(msg.leido),
      },
      { onConflict: "id" }
    );
  } catch {
    // Respaldo local ya guardado
  }
}

async function borrarMensajeSupabase(id: string) {
  try {
    await supabase.from(TABLA_MENSAJES).delete().eq("id", id);
  } catch {
    // Ignorar error si no existe
  }
}

async function sincronizarPlanSemanaSupabase(
  plan: Record<DiaSemanaKey, PlanDiaSemana>
) {
  try {
    await supabase.from(TABLA_SEMANA).upsert(
      {
        clave: "principal",
        plan_json: plan,
        actualizado_en: new Date().toISOString(),
      },
      { onConflict: "clave" }
    );
  } catch {
    // Respaldo local ya guardado
  }
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0] ?? ""}${partes[1][0] ?? ""}`.toUpperCase();
}

function estiloEtiquetaAviso(tono: AvisoGestion["tono"]) {
  switch (tono) {
    case "sky":
      return "bg-sky-50 text-sky-900 border-sky-200/80";
    case "amber":
      return "bg-amber-50 text-amber-950 border-amber-200/80";
    default:
      return "bg-indigo-50 text-indigo-900 border-indigo-200/80";
  }
}

export default function ResumenPage() {
  const [cargando, setCargando] = useState<boolean>(true);
  const [hoyIso, setHoyIso] = useState<string>("");
  const [etiquetaFecha, setEtiquetaFecha] = useState<string>("");
  const [horaActual, setHoraActual] = useState<string>("00:00");

  const [subvista, setSubvista] = useState<SubvistaResumen>("hoy");
  const [pestanaEquipo, setPestanaEquipo] =
    useState<PestanaEquipo>("sin_fichar");

  const [modalAvisosAbierto, setModalAvisosAbierto] = useState<boolean>(false);
  const [indiceAvisoModal, setIndiceAvisoModal] = useState<number>(0);
  const [avisosResueltos, setAvisosResueltos] = useState<string[]>([]);
  const [avisoRapidoModal, setAvisoRapidoModal] = useState<string>("");

  const [fichajeActivo, setFichajeActivo] = useState<boolean>(false);
  const [horaEntrada, setHoraEntrada] = useState<string | null>(null);
  const [obraSeleccionadaFichaje, setObraSeleccionadaFichaje] =
    useState<string>("");

  const [totalObras, setTotalObras] = useState<number>(0);
  const [totalVehiculos, setTotalVehiculos] = useState<number>(0);
  const [totalClientes, setTotalClientes] = useState<number>(0);
  const [totalFacturacion, setTotalFacturacion] = useState<number>(0);
  const [totalGastos, setTotalGastos] = useState<number>(0);
  const [obrasLista, setObrasLista] = useState<ObraItem[]>([]);
  const [plantillaNombres, setPlantillaNombres] = useState<string[]>([]);
  const [empleadosFichadosHoy, setEmpleadosFichadosHoy] = useState<string[]>(
    []
  );
  const [empleadosConParteHoy, setEmpleadosConParteHoy] = useState<string[]>(
    []
  );

  const [mensajes, setMensajes] = useState<MensajeRecordatorio[]>([]);
  const [destinatarioMensaje, setDestinatarioMensaje] = useState<string>("");
  const [textoMensaje, setTextoMensaje] = useState<string>("");
  const [tipoMensajeNuevo, setTipoMensajeNuevo] =
    useState<MensajeRecordatorio["tipo"]>("mensaje");
  const [filtroMensajes, setFiltroMensajes] = useState<string>("");
  const [soloNoLeidos, setSoloNoLeidos] = useState<boolean>(false);

  const [diaSeleccionado, setDiaSeleccionado] = useState<DiaSemanaKey>("lunes");
  const [planSemana, setPlanSemana] = useState<
    Record<DiaSemanaKey, PlanDiaSemana>
  >(crearPlanSemanaVacio);
  const [editandoDia, setEditandoDia] = useState<boolean>(false);

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const ahora = new Date();
    const hoy = formatearFechaISO(ahora);
    setHoyIso(hoy);
    setEtiquetaFecha(
      ahora.toLocaleDateString("es-ES", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    );
    setHoraActual(
      ahora.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
    );

    const localesMsg = leerMensajesLocales();
    const localesPlan = leerPlanSemanaLocal();
    setMensajes(localesMsg);
    setPlanSemana(localesPlan);

    try {
      const resueltosRaw = window.localStorage.getItem(
        STORAGE_AVISOS_RESUELTOS_KEY
      );
      if (resueltosRaw) {
        const parsed = JSON.parse(resueltosRaw);
        if (Array.isArray(parsed)) setAvisosResueltos(parsed.map(String));
      }
      const ocultoHoy = window.localStorage.getItem(
        STORAGE_AVISOS_OCULTOS_HOY_KEY
      );
      if (ocultoHoy !== hoy) {
        setModalAvisosAbierto(true);
      }
    } catch {
      setModalAvisosAbierto(true);
    }

    void (async () => {
      try {
        const [msgRes, planRes] = await Promise.allSettled([
          supabase
            .from(TABLA_MENSAJES)
            .select("*")
            .order("fecha", { ascending: false })
            .order("hora", { ascending: false })
            .limit(80),
          supabase
            .from(TABLA_SEMANA)
            .select("plan_json")
            .eq("clave", "principal")
            .maybeSingle(),
        ]);

        if (msgRes.status === "fulfilled" && !msgRes.value.error) {
          const rows = (msgRes.value.data ?? []) as Record<string, unknown>[];
          if (rows.length > 0) {
            const normalizados: MensajeRecordatorio[] = rows.map((r) => ({
              id: String(r.id ?? crearIdUnico("msg")),
              destinatario: String(r.destinatario ?? "General"),
              texto: String(r.texto ?? ""),
              tipo:
                r.tipo === "recordatorio_fichaje" || r.tipo === "aviso_gestion"
                  ? r.tipo
                  : "mensaje",
              hora: String(r.hora ?? "00:00"),
              fecha: String(r.fecha ?? hoy),
              leido: Boolean(r.leido),
            }));
            setMensajes(normalizados);
            guardarMensajesLocales(normalizados);
          }
        }

        if (
          planRes.status === "fulfilled" &&
          !planRes.value.error &&
          planRes.value.data?.plan_json
        ) {
          const planBd = normalizarPlanSemana(
            planRes.value.data.plan_json as Partial<
              Record<DiaSemanaKey, PlanDiaSemana>
            >
          );
          setPlanSemana(planBd);
          guardarPlanSemanaLocal(planBd);
        }
      } catch {
        // Mantener respaldo local
      }
    })();
  }, []);

  useEffect(() => {
    guardarPlanSemanaLocal(planSemana);
  }, [planSemana]);

  useEffect(() => {
    if (!destinatarioMensaje && plantillaNombres.length > 0) {
      setDestinatarioMensaje(plantillaNombres[0]);
    }
  }, [destinatarioMensaje, plantillaNombres]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    const fechaConsulta = formatearFechaISO(new Date());

    const [
      obrasRes,
      vehiculosRes,
      clientesRes,
      facturacionRes,
      gastosRes,
      fichajesRes,
      partesRes,
      operariosRes,
    ] = await Promise.allSettled([
      supabase.from("obras").select("*").limit(25),
      supabase.from("vehiculos").select("id").limit(100),
      supabase.from("clientes").select("id").limit(100),
      supabase.from("facturas").select("*").limit(100),
      supabase.from("gastos").select("*").limit(100),
      supabase.from("fichajes").select("*").limit(100),
      supabase.from("partes").select("*").limit(100),
      supabase.from("operarios").select("*").limit(100),
    ]);

    if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
      const rows = (obrasRes.value.data ?? []) as ObraItem[];
      setTotalObras(rows.length);
      setObrasLista(rows);
    } else {
      setTotalObras(0);
      setObrasLista([]);
    }

    if (vehiculosRes.status === "fulfilled" && !vehiculosRes.value.error) {
      setTotalVehiculos((vehiculosRes.value.data ?? []).length);
    } else {
      setTotalVehiculos(0);
    }

    if (clientesRes.status === "fulfilled" && !clientesRes.value.error) {
      setTotalClientes((clientesRes.value.data ?? []).length);
    } else {
      setTotalClientes(0);
    }

    if (facturacionRes.status === "fulfilled" && !facturacionRes.value.error) {
      const rows = (facturacionRes.value.data ?? []) as Record<
        string,
        unknown
      >[];
      setTotalFacturacion(
        rows.reduce((acc, item) => {
          const val =
            item.importe ?? item.total ?? item.monto ?? item.base_imponible ?? 0;
          const num = typeof val === "number" ? val : Number(val);
          return acc + (Number.isFinite(num) ? num : 0);
        }, 0)
      );
    } else {
      setTotalFacturacion(0);
    }

    if (gastosRes.status === "fulfilled" && !gastosRes.value.error) {
      const rows = (gastosRes.value.data ?? []) as Record<string, unknown>[];
      setTotalGastos(
        rows.reduce((acc, item) => {
          const val = item.importe ?? item.total ?? item.monto ?? 0;
          const num = typeof val === "number" ? val : Number(val);
          return acc + (Number.isFinite(num) ? num : 0);
        }, 0)
      );
    } else {
      setTotalGastos(0);
    }

    if (operariosRes.status === "fulfilled" && !operariosRes.value.error) {
      const rows = (operariosRes.value.data ?? []) as Record<string, unknown>[];
      const nombres = rows
        .map((r) => String(r.nombre || r.operario || r.empleado || "").trim())
        .filter(Boolean);
      setPlantillaNombres(Array.from(new Set(nombres)));
    } else {
      setPlantillaNombres([]);
    }

    const fichadosSet = new Set<string>();
    if (fichajesRes.status === "fulfilled" && !fichajesRes.value.error) {
      const rows = (fichajesRes.value.data ?? []) as Record<string, unknown>[];
      for (const r of rows) {
        const f = String(r.fecha || r.created_at || "").slice(0, 10);
        const n = String(r.operario || r.empleado || r.nombre || "").trim();
        if (n && (!f || f === fechaConsulta)) {
          fichadosSet.add(n.toLowerCase());
        }
      }
    }
    setEmpleadosFichadosHoy(Array.from(fichadosSet));

    const partesSet = new Set<string>();
    if (partesRes.status === "fulfilled" && !partesRes.value.error) {
      const rows = (partesRes.value.data ?? []) as Record<string, unknown>[];
      for (const r of rows) {
        const f = String(r.fecha || r.created_at || "").slice(0, 10);
        const n = String(r.operario || r.empleado || r.nombre || "").trim();
        if (n && (!f || f === fechaConsulta)) {
          partesSet.add(n.toLowerCase());
        }
      }
    }
    setEmpleadosConParteHoy(Array.from(partesSet));

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const faltaPorFicharHoy = useMemo(
    () =>
      plantillaNombres.filter(
        (nombre) => !empleadosFichadosHoy.includes(nombre.toLowerCase())
      ),
    [plantillaNombres, empleadosFichadosHoy]
  );

  const fichadosListaNombres = useMemo(
    () =>
      plantillaNombres.filter((nombre) =>
        empleadosFichadosHoy.includes(nombre.toLowerCase())
      ),
    [plantillaNombres, empleadosFichadosHoy]
  );

  const sinParteDiarioHoy = useMemo(
    () =>
      plantillaNombres.filter(
        (nombre) => !empleadosConParteHoy.includes(nombre.toLowerCase())
      ),
    [plantillaNombres, empleadosConParteHoy]
  );

  const avisosLista: AvisoGestion[] = useMemo(
    () => [
      {
        id: "aviso-facturacion",
        titulo: "Revisión semanal de albaranes y facturación",
        detalle:
          "Comprueba partes diarios cerrados, albaranes firmados y facturación emitida.",
        etiqueta: "Semana",
        href: "/facturacion",
        accion: "Ir a facturación",
        tono: "sky",
      },
      {
        id: "aviso-cierre-mes",
        titulo: "Control de gastos y cierre mensual",
        detalle: `Total gastos registrados: ${totalGastos.toLocaleString(
          "es-ES",
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        )} € · Facturación: ${totalFacturacion.toLocaleString("es-ES", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} €.`,
        etiqueta: "Gestión",
        href: "/gastos",
        accion: "Ver gastos",
        tono: "amber",
      },
      {
        id: "aviso-diario",
        titulo: `Control diario: ${faltaPorFicharHoy.length} sin fichar · ${sinParteDiarioHoy.length} sin parte`,
        detalle:
          "Revisa los fichajes pendientes de hoy y los partes diarios por completar.",
        etiqueta: "Hoy",
        href: "/fichajes",
        accion: "Ver fichajes",
        tono: "indigo",
      },
    ],
    [
      totalGastos,
      totalFacturacion,
      faltaPorFicharHoy.length,
      sinParteDiarioHoy.length,
    ]
  );

  const avisoActivo = avisosLista[indiceAvisoModal] || avisosLista[0];
  const avisoActivoResuelto = avisosResueltos.includes(avisoActivo.id);

  const recordatoriosEnviadosHoy = useMemo(
    () =>
      new Set(
        mensajes
          .filter(
            (m) => m.tipo === "recordatorio_fichaje" && m.fecha === hoyIso
          )
          .map((m) => m.destinatario.toLowerCase())
      ),
    [mensajes, hoyIso]
  );

  const mensajesNoLeidos = useMemo(
    () => mensajes.filter((m) => !m.leido).length,
    [mensajes]
  );

  const mensajesFiltrados = useMemo(() => {
    const q = filtroMensajes.trim().toLowerCase();
    return mensajes.filter((m) => {
      if (soloNoLeidos && m.leido) return false;
      if (!q) return true;
      return (
        m.destinatario.toLowerCase().includes(q) ||
        m.texto.toLowerCase().includes(q) ||
        m.fecha.toLowerCase().includes(q)
      );
    });
  }, [mensajes, filtroMensajes, soloNoLeidos]);

  const agregarMensaje = useCallback(
    (payload: {
      destinatario: string;
      texto: string;
      tipo: MensajeRecordatorio["tipo"];
      toast?: string;
    }) => {
      const ahora = new Date();
      const fechaActual = hoyIso || formatearFechaISO(ahora);
      const horaEnvio =
        horaActual ||
        ahora.toLocaleTimeString("es-ES", {
          hour: "2-digit",
          minute: "2-digit",
        });
      const nuevo: MensajeRecordatorio = {
        id: crearIdUnico("msg"),
        destinatario: payload.destinatario.trim(),
        texto: payload.texto.trim(),
        tipo: payload.tipo,
        hora: horaEnvio,
        fecha: fechaActual,
        leido: false,
      };
      setMensajes((prev) => {
        const next = [nuevo, ...prev];
        guardarMensajesLocales(next);
        return next;
      });
      void sincronizarMensajeSupabase(nuevo);
      if (payload.toast) setToast(payload.toast);
    },
    [hoyIso, horaActual]
  );

  const enviarRecordatorioFichaje = useCallback(
    (empleado: string) => {
      agregarMensaje({
        destinatario: empleado,
        texto: `Recordatorio de fichaje (${hoyIso}): registra tu entrada o jornada en Fichajes.`,
        tipo: "recordatorio_fichaje",
        toast: `Recordatorio enviado a ${empleado}.`,
      });
    },
    [agregarMensaje, hoyIso]
  );

  function alternarResolverAviso(id: string) {
    setAvisosResueltos((prev) => {
      const existe = prev.includes(id);
      const next = existe ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(
          STORAGE_AVISOS_RESUELTOS_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Ignorar error de almacenamiento
      }
      return next;
    });
  }

  function noMostrarAvisosHoy() {
    try {
      if (hoyIso) {
        window.localStorage.setItem(STORAGE_AVISOS_OCULTOS_HOY_KEY, hoyIso);
      }
    } catch {
      // Ignorar error de almacenamiento
    }
    setModalAvisosAbierto(false);
    setToast("Avisos ocultados automáticamente por hoy.");
  }

  function guardarAvisoEnMensajes(aviso: AvisoGestion) {
    agregarMensaje({
      destinatario: "Administración / Jefatura",
      texto: `[${aviso.etiqueta}] ${aviso.titulo} — ${aviso.detalle}`,
      tipo: "aviso_gestion",
      toast: `Aviso "${aviso.titulo}" enviado a Mensajes.`,
    });
  }

  function enviarNotaDesdeModal(e: React.FormEvent) {
    e.preventDefault();
    const limpio = avisoRapidoModal.trim();
    if (!limpio) return;
    agregarMensaje({
      destinatario: destinatarioMensaje || "Equipo",
      texto: limpio,
      tipo: "aviso_gestion",
      toast: "Aviso / mensaje guardado en la bandeja.",
    });
    setAvisoRapidoModal("");
  }

  function alternarFichajeRapido() {
    const ahoraHora = new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });
    if (!fichajeActivo) {
      setFichajeActivo(true);
      setHoraEntrada(ahoraHora);
      setToast(
        `Jornada iniciada a las ${ahoraHora}${
          obraSeleccionadaFichaje ? ` · ${obraSeleccionadaFichaje}` : ""
        }.`
      );
    } else {
      setFichajeActivo(false);
      setToast(`Jornada detenida a las ${ahoraHora}.`);
    }
  }

  function enviarMensaje(e: React.FormEvent) {
    e.preventDefault();
    if (!destinatarioMensaje.trim() || !textoMensaje.trim()) return;
    agregarMensaje({
      destinatario: destinatarioMensaje,
      texto: textoMensaje,
      tipo: tipoMensajeNuevo,
      toast: `Mensaje enviado a ${destinatarioMensaje}.`,
    });
    setTextoMensaje("");
  }

  function alternarLeido(id: string) {
    setMensajes((prev) => {
      const next = prev.map((m) =>
        m.id === id ? { ...m, leido: !m.leido } : m
      );
      guardarMensajesLocales(next);
      const item = next.find((m) => m.id === id);
      if (item) void sincronizarMensajeSupabase(item);
      return next;
    });
  }

  function marcarTodosLeidos() {
    setMensajes((prev) => {
      const next = prev.map((m) => ({ ...m, leido: true }));
      guardarMensajesLocales(next);
      for (const item of next) void sincronizarMensajeSupabase(item);
      return next;
    });
    setToast("Mensajes marcados como leídos.");
  }

  function eliminarMensaje(id: string) {
    setMensajes((prev) => {
      const next = prev.filter((m) => m.id !== id);
      guardarMensajesLocales(next);
      return next;
    });
    void borrarMensajeSupabase(id);
  }

  function guardarDiaSemana() {
    setEditandoDia(false);
    void sincronizarPlanSemanaSupabase(planSemana);
    const diaNombre =
      DIAS_SEMANA.find((d) => d.key === diaSeleccionado)?.nombre ??
      diaSeleccionado;
    setToast(`Planificación de ${diaNombre} guardada.`);
  }

  const bandejaPendientes = useMemo(
    () => [
      {
        id: "pend-fichajes",
        titulo: `${faltaPorFicharHoy.length} operario(s) sin fichar hoy`,
        meta: `Control diario · ${hoyIso || "Hoy"}`,
        href: "/fichajes",
        accion: "Revisar fichajes",
        badge: "Fichaje",
      },
      {
        id: "pend-partes",
        titulo: `${sinParteDiarioHoy.length} parte(s) diario(s) pendiente(s)`,
        meta: "Partes y albaranes del día",
        href: "/partes",
        accion: "Abrir partes",
        badge: "Partes",
      },
      {
        id: "pend-facturacion",
        titulo: "Revisión semanal de albaranes y facturación",
        meta: `Acumulado: ${totalFacturacion.toLocaleString("es-ES", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} €`,
        href: "/facturacion",
        accion: "Ir a facturación",
        badge: "Gestión",
      },
    ],
    [
      faltaPorFicharHoy.length,
      sinParteDiarioHoy.length,
      hoyIso,
      totalFacturacion,
    ]
  );

  const listaEquipoTab = useMemo(() => {
    if (pestanaEquipo === "fichados") return fichadosListaNombres;
    if (pestanaEquipo === "sin_parte") return sinParteDiarioHoy;
    return faltaPorFicharHoy;
  }, [pestanaEquipo, fichadosListaNombres, sinParteDiarioHoy, faltaPorFicharHoy]);

  const diaMeta = DIAS_SEMANA.find((d) => d.key === diaSeleccionado);
  const infoDiaActual = planSemana[diaSeleccionado];

  return (
    <ModuloShell
      titulo="Resumen general"
      descripcion="Panel diario de jornada, pendientes, equipo, obras, turnos y mensajes."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-stone-800 space-y-5`}
      >
        {/* Ventana flotante de avisos al entrar */}
        {modalAvisosAbierto && avisoActivo && (
          <div className="fixed inset-0 z-50 bg-stone-900/35 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-xl bg-white border border-stone-200/90 rounded-[24px] p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-start justify-between gap-3 border-b border-stone-200/75 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-stone-900">
                      Avisos del día · {hoyIso || "Hoy"}
                    </h3>
                    <p className="text-xs text-stone-500">
                      Aviso {indiceAvisoModal + 1} de {avisosLista.length} ·
                      Gestiona o envía recordatorios aquí mismo.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setModalAvisosAbierto(false)}
                  aria-label="Cerrar ventana de avisos"
                  className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-stone-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {avisosLista.map((av, idx) => {
                  const estaResuelto = avisosResueltos.includes(av.id);
                  const activa = idx === indiceAvisoModal;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setIndiceAvisoModal(idx)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                        activa
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : estaResuelto
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                          : "bg-[#FAF9F6] text-stone-700 border-stone-200/80 hover:bg-stone-100"
                      }`}
                    >
                      {av.etiqueta} {estaResuelto ? "✓" : ""}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${estiloEtiquetaAviso(
                      avisoActivo.tono
                    )}`}
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>{avisoActivo.etiqueta}</span>
                  </span>
                  {avisoActivoResuelto && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-medium">
                      Marcado como revisado
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-bold text-stone-900">
                  {avisoActivo.titulo}
                </h4>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {avisoActivo.detalle}
                </p>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setIndiceAvisoModal((prev) =>
                          prev === 0 ? avisosLista.length - 1 : prev - 1
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-700 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setIndiceAvisoModal(
                          (prev) => (prev + 1) % avisosLista.length
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-700 cursor-pointer"
                    >
                      <span>Siguiente</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => alternarResolverAviso(avisoActivo.id)}
                      className="px-3 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-800 cursor-pointer"
                    >
                      {avisoActivoResuelto
                        ? "Marcar pendiente"
                        : "Marcar revisado"}
                    </button>
                    <button
                      type="button"
                      onClick={() => guardarAvisoEnMensajes(avisoActivo)}
                      className="px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-xs font-medium text-indigo-800 cursor-pointer"
                    >
                      Enviar a mensajes
                    </button>
                    <Link
                      href={avisoActivo.href}
                      onClick={() => setModalAvisosAbierto(false)}
                      className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      {avisoActivo.accion}
                    </Link>
                  </div>
                </div>
              </div>

              <form
                onSubmit={enviarNotaDesdeModal}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  value={avisoRapidoModal}
                  onChange={(e) => setAvisoRapidoModal(e.target.value)}
                  placeholder="Escribir un aviso o recordatorio rápido al equipo..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-stone-200/85 text-xs text-stone-900 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/70 text-xs">
                <button
                  type="button"
                  onClick={noMostrarAvisosHoy}
                  className="text-stone-500 hover:text-stone-800 font-medium cursor-pointer"
                >
                  No mostrar automáticamente hoy
                </button>
                <button
                  type="button"
                  onClick={() => setModalAvisosAbierto(false)}
                  className="px-4 py-1.5 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium cursor-pointer"
                >
                  Continuar al panel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cabecera de bienvenida y navegación rápida */}
        <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500 capitalize">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {etiquetaFecha || hoyIso || "Hoy"} · {horaActual}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900">
              ¡Buenos días, equipo Llabrés Pocoví!
            </h2>
            <p className="text-xs text-stone-500">
              Tienes {faltaPorFicharHoy.length} pendiente(s) de fichaje,{" "}
              {sinParteDiarioHoy.length} sin parte diario y {mensajesNoLeidos}{" "}
              mensaje(s) sin leer.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-full bg-[#FAF9F6] p-1 border border-stone-200/80 text-xs">
              <button
                type="button"
                onClick={() => setSubvista("hoy")}
                className={`px-3.5 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                  subvista === "hoy"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setSubvista("turnos")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                  subvista === "turnos"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Turnos / Semana</span>
              </button>
              <button
                type="button"
                onClick={() => setSubvista("mensajes")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                  subvista === "mensajes"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Mensajes ({mensajes.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModalAvisosAbierto(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/80 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Avisos ({avisosLista.length})</span>
            </button>

            <button
              type="button"
              onClick={() => void cargarDatos()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {toast && (
          <div className="bg-emerald-50 border border-emerald-200/85 text-emerald-900 rounded-2xl px-4 py-2.5 text-xs flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{toast}</span>
            </span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Fila superior de 4 métricas compactas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <Link
            href="/obras"
            className="bg-white border border-stone-200/85 hover:bg-[#FAF9F6] rounded-[20px] p-4 flex items-center justify-between transition-colors"
          >
            <div>
              <p className="text-[11px] font-medium text-stone-500">Obras</p>
              <p className="text-xl font-bold text-stone-900 mt-0.5">
                {cargando ? "0" : totalObras}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/70">
              <Shovel className="w-4 h-4" />
            </span>
          </Link>

          <Link
            href="/vehiculos"
            className="bg-white border border-stone-200/85 hover:bg-[#FAF9F6] rounded-[20px] p-4 flex items-center justify-between transition-colors"
          >
            <div>
              <p className="text-[11px] font-medium text-stone-500">
                Vehículos
              </p>
              <p className="text-xl font-bold text-stone-900 mt-0.5">
                {cargando ? "0" : totalVehiculos}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-sky-50 text-sky-800 border border-sky-200/70">
              <Truck className="w-4 h-4" />
            </span>
          </Link>

          <Link
            href="/facturacion"
            className="bg-white border border-stone-200/85 hover:bg-[#FAF9F6] rounded-[20px] p-4 flex items-center justify-between transition-colors"
          >
            <div>
              <p className="text-[11px] font-medium text-stone-500">
                Facturación
              </p>
              <p className="text-xl font-bold text-stone-900 mt-0.5">
                {cargando
                  ? "0,00 €"
                  : `${totalFacturacion.toLocaleString("es-ES", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} €`}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/70">
              <Euro className="w-4 h-4" />
            </span>
          </Link>

          <Link
            href="/clientes"
            className="bg-white border border-stone-200/85 hover:bg-[#FAF9F6] rounded-[20px] p-4 flex items-center justify-between transition-colors"
          >
            <div>
              <p className="text-[11px] font-medium text-stone-500">
                Empresas
              </p>
              <p className="text-xl font-bold text-stone-900 mt-0.5">
                {cargando ? "0" : totalClientes}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/70">
              <Users className="w-4 h-4" />
            </span>
          </Link>
        </div>

        {/* SUBVISTA HOY */}
        {subvista === "hoy" && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Columna 1: Fichaje */}
              <div className="lg:col-span-4 bg-white border border-stone-200/85 rounded-[24px] p-5 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-900 inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    <span>Fichaje</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      fichajeActivo
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                        : "bg-[#FAF9F6] text-stone-600 border-stone-200/80"
                    }`}
                  >
                    {fichajeActivo ? "En jornada" : "Fuera de turno"}
                  </span>
                </div>

                <div className="bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-4 text-center space-y-1">
                  <p className="text-2xl font-bold tracking-tight text-stone-900">
                    {fichajeActivo ? horaEntrada || horaActual : "00:00"}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {fichajeActivo
                      ? `Entrada registrada · ${hoyIso}`
                      : "Sin fichaje activo en este momento"}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <select
                    value={obraSeleccionadaFichaje}
                    onChange={(e) => setObraSeleccionadaFichaje(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-stone-200/80 text-xs text-stone-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Seleccionar obra / proyecto</option>
                    {obrasLista.map((o) => {
                      const label = o.nombre || o.titulo || `Obra #${o.id}`;
                      return (
                        <option key={o.id} value={label}>
                          {label}
                        </option>
                      );
                    })}
                  </select>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={alternarFichajeRapido}
                      className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold text-white transition-colors cursor-pointer ${
                        fichajeActivo
                          ? "bg-stone-800 hover:bg-stone-900"
                          : "bg-indigo-600 hover:bg-indigo-700"
                      }`}
                    >
                      {fichajeActivo ? "Registrar salida" : "Fichar"}
                    </button>
                    <Link
                      href="/fichajes"
                      className="py-2.5 px-3 rounded-xl bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-700"
                    >
                      Historial
                    </Link>
                  </div>
                </div>
              </div>

              {/* Columna 2: Bandeja de entrada */}
              <div className="lg:col-span-4 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-stone-900 inline-flex items-center gap-1.5">
                    <Inbox className="w-4 h-4 text-indigo-600" />
                    <span>Bandeja de entrada</span>
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200/70 text-[11px] font-semibold">
                    {bandejaPendientes.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {bandejaPendientes.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-stone-900">
                          {item.titulo}
                        </p>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200/70 text-[10px] font-medium text-stone-600 shrink-0">
                          {item.badge}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                        <span>{item.meta}</span>
                        <Link
                          href={item.href}
                          className="font-semibold text-indigo-700 hover:underline inline-flex items-center gap-0.5 shrink-0"
                        >
                          <span>{item.accion}</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Columna 3: Estado del equipo */}
              <div className="lg:col-span-4 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-stone-900 inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-indigo-600" />
                    <span>Estado del equipo</span>
                  </h3>
                  <Link
                    href="/operarios"
                    className="text-[11px] font-medium text-indigo-700 hover:underline"
                  >
                    Ver más
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-1.5 bg-[#FAF9F6] p-1 rounded-xl border border-stone-200/75 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPestanaEquipo("sin_fichar")}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-colors cursor-pointer ${
                      pestanaEquipo === "sin_fichar"
                        ? "bg-indigo-600 text-white"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Sin fichar ({faltaPorFicharHoy.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPestanaEquipo("fichados")}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-colors cursor-pointer ${
                      pestanaEquipo === "fichados"
                        ? "bg-indigo-600 text-white"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Fichados ({fichadosListaNombres.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPestanaEquipo("sin_parte")}
                    className={`py-1.5 px-2 rounded-lg font-medium transition-colors cursor-pointer ${
                      pestanaEquipo === "sin_parte"
                        ? "bg-indigo-600 text-white"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Sin parte ({sinParteDiarioHoy.length})
                  </button>
                </div>

                {listaEquipoTab.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-6 text-center text-xs text-stone-500">
                    No hay personas en este apartado hoy.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                    {listaEquipoTab.map((persona) => {
                      const yaEnviado = recordatoriosEnviadosHoy.has(
                        persona.toLowerCase()
                      );
                      return (
                        <div
                          key={persona}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/75 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200/70 font-semibold text-[11px] flex items-center justify-center shrink-0">
                              {iniciales(persona)}
                            </span>
                            <span className="font-medium text-stone-900 truncate">
                              {persona}
                            </span>
                          </div>

                          {pestanaEquipo === "fichados" ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-medium shrink-0">
                              Fichado hoy
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => enviarRecordatorioFichaje(persona)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer shrink-0 ${
                                yaEnviado
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                                  : "bg-white hover:bg-indigo-50 text-stone-700 hover:text-indigo-800 border-stone-200/80"
                              }`}
                            >
                              <Send className="w-3 h-3" />
                              <span>
                                {yaEnviado
                                  ? "Enviado"
                                  : "Enviar recordatorio"}
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Balance y Obras recientes */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-stone-900 inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>Balance de facturación y gastos</span>
                  </h3>
                  <Link
                    href="/control-financiero"
                    className="text-[11px] font-medium text-indigo-700 hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>Control financiero</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-3.5">
                    <p className="text-[11px] text-stone-500">Ingresos / Fact.</p>
                    <p className="text-base font-bold text-stone-900 mt-1">
                      {totalFacturacion.toLocaleString("es-ES", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      €
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-3.5">
                    <p className="text-[11px] text-stone-500">Gastos registrados</p>
                    <p className="text-base font-bold text-stone-900 mt-1">
                      {totalGastos.toLocaleString("es-ES", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      €
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-3.5 flex items-center justify-between text-xs">
                  <span className="text-stone-600 font-medium">
                    Margen bruto acumulado
                  </span>
                  <span className="font-bold text-stone-900">
                    {(totalFacturacion - totalGastos).toLocaleString("es-ES", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    €
                  </span>
                </div>
              </div>

              <div className="lg:col-span-7 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-stone-900 inline-flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-indigo-600" />
                    <span>Obras activas y recordatorios recientes</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSubvista("mensajes")}
                    className="text-[11px] font-medium text-indigo-700 hover:underline cursor-pointer"
                  >
                    Ver todos los mensajes ({mensajes.length})
                  </button>
                </div>

                {obrasLista.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-5 text-center text-xs text-stone-500">
                    No hay obras registradas todavía en Supabase.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {obrasLista.slice(0, 4).map((obra) => (
                      <div
                        key={obra.id}
                        className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900 truncate">
                            {obra.nombre || obra.titulo || `Obra #${obra.id}`}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {obra.cliente || "Sin cliente asignado"}
                          </p>
                        </div>
                        {obra.estado && (
                          <span className="px-2.5 py-0.5 rounded-full bg-white border border-stone-200/80 text-[11px] font-medium text-stone-700 shrink-0">
                            {obra.estado}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* SUBVISTA TURNOS / SEMANA */}
        {subvista === "turnos" && (
          <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/70 pb-3.5">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Planificación semanal de obras y turnos
                </h3>
                <p className="text-xs text-stone-500">
                  Selecciona un día para asignar obra, equipo u observaciones.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (editandoDia) guardarDiaSemana();
                  else setEditandoDia(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
              >
                {editandoDia ? (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar {diaMeta?.label}</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar {diaMeta?.label}</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {DIAS_SEMANA.map((d) => {
                const activa = diaSeleccionado === d.key;
                const data = planSemana[d.key];
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => {
                      setDiaSeleccionado(d.key);
                      setEditandoDia(false);
                    }}
                    className={`text-left rounded-2xl p-3 border transition-colors cursor-pointer ${
                      activa
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-[#FAF9F6] hover:bg-white text-stone-800 border-stone-200/80"
                    }`}
                  >
                    <p className="text-xs font-semibold">{d.nombre}</p>
                    <p
                      className={`text-[11px] mt-1 truncate ${
                        activa ? "text-indigo-100" : "text-stone-500"
                      }`}
                    >
                      {data?.obra?.trim() || "Sin turno/obra"}
                    </p>
                  </button>
                );
              })}
            </div>

            {editandoDia ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 text-xs">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-stone-500">
                    Obra o turno ({diaMeta?.nombre})
                  </label>
                  <input
                    type="text"
                    value={infoDiaActual.obra}
                    onChange={(e) =>
                      setPlanSemana((prev) => ({
                        ...prev,
                        [diaSeleccionado]: {
                          ...prev[diaSeleccionado],
                          obra: e.target.value,
                        },
                      }))
                    }
                    placeholder="Ej. Excavación obra norte"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-stone-500">
                    Equipo / operarios
                  </label>
                  <input
                    type="text"
                    value={infoDiaActual.equipo}
                    onChange={(e) =>
                      setPlanSemana((prev) => ({
                        ...prev,
                        [diaSeleccionado]: {
                          ...prev[diaSeleccionado],
                          equipo: e.target.value,
                        },
                      }))
                    }
                    placeholder="Ej. Pedro, Carlos, camión dúmper"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-stone-500">
                    Notas
                  </label>
                  <input
                    type="text"
                    value={infoDiaActual.nota}
                    onChange={(e) =>
                      setPlanSemana((prev) => ({
                        ...prev,
                        [diaSeleccionado]: {
                          ...prev[diaSeleccionado],
                          nota: e.target.value,
                        },
                      }))
                    }
                    placeholder="Indicaciones del día"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 text-xs">
                <div>
                  <p className="text-[10px] uppercase font-semibold text-stone-400">
                    Obra / turno ({diaMeta?.nombre})
                  </p>
                  <p className="font-semibold text-stone-900 mt-1">
                    {infoDiaActual.obra || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-semibold text-stone-400">
                    Equipo asignado
                  </p>
                  <p className="font-semibold text-stone-900 mt-1">
                    {infoDiaActual.equipo || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-semibold text-stone-400">
                    Notas
                  </p>
                  <p className="text-stone-600 mt-1">
                    {infoDiaActual.nota || "—"}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUBVISTA MENSAJES Y RECORDATORIOS */}
        {subvista === "mensajes" && (
          <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/70 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Mensajes y recordatorios ({mensajes.length})
                </h3>
                <p className="text-xs text-stone-500">
                  Envía avisos rápidos al equipo y consulta el historial.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {PLANTILLAS_MENSAJE.map((tpl) => (
                  <button
                    key={tpl.titulo}
                    type="button"
                    onClick={() => {
                      setTipoMensajeNuevo(tpl.tipo);
                      setTextoMensaje(tpl.texto);
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FAF9F6] hover:bg-indigo-50 text-stone-700 hover:text-indigo-800 border border-stone-200/80 cursor-pointer"
                  >
                    {tpl.titulo}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={enviarMensaje}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-3.5"
            >
              <div className="md:col-span-3 space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Destinatario
                </label>
                <input
                  type="text"
                  list="destinatarios-video-resumen"
                  value={destinatarioMensaje}
                  onChange={(e) => setDestinatarioMensaje(e.target.value)}
                  placeholder="Nombre o equipo"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
                />
                <datalist id="destinatarios-video-resumen">
                  {plantillaNombres.map((emp) => (
                    <option key={emp} value={emp} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Tipo
                </label>
                <select
                  value={tipoMensajeNuevo}
                  onChange={(e) =>
                    setTipoMensajeNuevo(
                      e.target.value as MensajeRecordatorio["tipo"]
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
                >
                  <option value="mensaje">Mensaje</option>
                  <option value="recordatorio_fichaje">Fichaje</option>
                  <option value="aviso_gestion">Aviso gestión</option>
                </select>
              </div>

              <div className="md:col-span-5 space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Mensaje
                </label>
                <input
                  type="text"
                  value={textoMensaje}
                  onChange={(e) => setTextoMensaje(e.target.value)}
                  placeholder="Escribe el aviso o recordatorio..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
                />
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                </button>
              </div>
            </form>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filtroMensajes}
                  onChange={(e) => setFiltroMensajes(e.target.value)}
                  placeholder="Buscar mensajes..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSoloNoLeidos((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                    soloNoLeidos
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-[#FAF9F6] text-stone-700 border-stone-200/80"
                  }`}
                >
                  Sin leer ({mensajesNoLeidos})
                </button>
                {mensajesNoLeidos > 0 && (
                  <button
                    type="button"
                    onClick={marcarTodosLeidos}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#FAF9F6] text-stone-700 border border-stone-200/80 cursor-pointer"
                  >
                    <Check className="w-3 h-3 text-emerald-700" />
                    <span>Marcar leídos</span>
                  </button>
                )}
              </div>
            </div>

            {mensajesFiltrados.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-6 text-center text-xs text-stone-500">
                No hay mensajes para mostrar.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {mensajesFiltrados.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-start justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs border ${
                      m.leido
                        ? "bg-[#FAF9F6] border-stone-200/70 text-stone-600"
                        : "bg-white border-stone-200/90 text-stone-900"
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold text-stone-900 truncate">
                        Para: {m.destinatario}
                      </p>
                      <p className="text-stone-600 break-words">{m.texto}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-stone-400 hidden sm:inline">
                        {m.fecha} · {m.hora}
                      </span>
                      <button
                        type="button"
                        onClick={() => alternarLeido(m.id)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white border border-stone-200/80 text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        {m.leido ? "Leído" : "Marcar leído"}
                      </button>
                      <button
                        type="button"
                        onClick={() => eliminarMensaje(m.id)}
                        aria-label="Eliminar mensaje"
                        className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-amber-50 text-stone-500 hover:text-amber-900 border border-stone-200/80 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ModuloShell>
  );
}