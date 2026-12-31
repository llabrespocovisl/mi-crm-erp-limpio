"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { supabase } from "../../lib/supabaseClient";
import ModuloShell from "../components/ModuloShell";
import {
  Truck,
  Shovel,
  Users,
  Euro,
  ArrowUpRight,
  Building2,
  ClipboardList,
  Bell,
  MessageSquare,
  Send,
  Clock,
  FileWarning,
  CalendarRange,
  CheckCircle2,
  X,
  RefreshCw,
  Receipt,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  Trash2,
  Check,
  Search,
  Inbox,
  Pencil,
  Save,
  LayoutGrid,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const STORAGE_MENSAJES_KEY = "nexus_resumen_mensajes_v2";
const STORAGE_SEMANA_KEY = "nexus_resumen_semana_v2";
const TABLA_MENSAJES = "resumen_mensajes";
const TABLA_SEMANA = "resumen_plan_semanal";

const PLANTILLA_BASE: string[] = [];

const PLANTILLAS_MENSAJE: {
  titulo: string;
  texto: string;
  tipo: MensajeRecordatorio["tipo"];
}[] = [
  {
    titulo: "Recordar fichaje",
    texto: "Recordatorio: registra tu fichaje de entrada/salida y pausas en Fichajes.",
    tipo: "recordatorio_fichaje",
  },
  {
    titulo: "Parte diario",
    texto: "Recuerda enviar el parte diario con horas, obra, vehículo y adjuntos.",
    tipo: "aviso_gestion",
  },
  {
    titulo: "Albarán pendiente",
    texto: "Por favor revisa y sube el albarán firmado o pendiente de hoy.",
    tipo: "aviso_gestion",
  },
];

const DIAS_SEMANA = [
  { key: "lunes", label: "Lun", nombre: "Lunes" },
  { key: "martes", label: "Mar", nombre: "Martes" },
  { key: "miercoles", label: "Mié", nombre: "Miércoles" },
  { key: "jueves", label: "Jue", nombre: "Jueves" },
  { key: "viernes", label: "Vie", nombre: "Viernes" },
  { key: "sabado", label: "Sáb", nombre: "Sábado" },
  { key: "domingo", label: "Dom", nombre: "Domingo" },
] as const;

type DiaSemanaKey = (typeof DIAS_SEMANA)[number]["key"];
type VistaResumen = "general" | "avisos" | "semana";

interface ObraResumen {
  id: string;
  nombre?: string | null;
  titulo?: string | null;
  estado?: string | null;
  cliente?: string | null;
}

interface VehiculoResumen {
  id: string;
  tipo?: string | null;
  estado?: string | null;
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

interface AvisoProgramado {
  id: string;
  titulo: string;
  detalle: string;
  etiqueta: string;
  href: string;
  accionLabel: string;
  tono: "amber" | "sky" | "rose";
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

function badgeEstadoObra(estado: string | null | undefined) {
  switch ((estado || "").toLowerCase()) {
    case "en curso":
    case "activa":
    case "activo":
      return "bg-emerald-50 text-emerald-800 border-emerald-200/80";
    case "planificado":
    case "pendiente":
      return "bg-sky-50 text-sky-800 border-sky-200/80";
    case "finalizada":
    case "completada":
      return "bg-stone-100 text-stone-700 border-stone-200/80";
    default:
      return "bg-amber-50 text-amber-900 border-amber-200/80";
  }
}

function estiloEtiquetaAviso(tono: AvisoProgramado["tono"]) {
  switch (tono) {
    case "sky":
      return "bg-sky-50 text-sky-900 border-sky-200/80";
    case "rose":
      return "bg-rose-50 text-rose-900 border-rose-200/80";
    default:
      return "bg-amber-50 text-amber-950 border-amber-200/80";
  }
}

function estiloTipoMensaje(tipo: MensajeRecordatorio["tipo"]) {
  switch (tipo) {
    case "recordatorio_fichaje":
      return {
        label: "Fichaje",
        cls: "bg-amber-50 text-amber-900 border-amber-200/80",
      };
    case "aviso_gestion":
      return {
        label: "Aviso gestión",
        cls: "bg-sky-50 text-sky-900 border-sky-200/80",
      };
    default:
      return {
        label: "Mensaje",
        cls: "bg-indigo-50 text-indigo-900 border-indigo-200/80",
      };
  }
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
    // Ignorar errores de almacenamiento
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
  const porDefecto = crearPlanSemanaVacio();
  if (!fuente) return porDefecto;
  const merged = { ...porDefecto };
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
    const parsed = JSON.parse(raw) as Partial<
      Record<DiaSemanaKey, PlanDiaSemana>
    >;
    return normalizarPlanSemana(parsed);
  } catch {
    return crearPlanSemanaVacio();
  }
}

function guardarPlanSemanaLocal(plan: Record<DiaSemanaKey, PlanDiaSemana>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_SEMANA_KEY, JSON.stringify(plan));
  } catch {
    // Ignorar errores de almacenamiento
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
    // Ignorar si tabla no existe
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

export default function ResumenPage() {
  const [cargando, setCargando] = useState(true);
  const [hoyIso, setHoyIso] = useState<string>("");
  const [anioEjercicio, setAnioEjercicio] = useState<number>(0);
  const [horaActual, setHoraActual] = useState<string>("00:00");

  const [vistaActiva, setVistaActiva] = useState<VistaResumen>("general");
  const [busquedaObra, setBusquedaObra] = useState<string>("");

  const [totalObras, setTotalObras] = useState<number>(0);
  const [totalVehiculos, setTotalVehiculos] = useState<number>(0);
  const [totalClientes, setTotalClientes] = useState<number>(0);
  const [totalFacturacion, setTotalFacturacion] = useState<number>(0);
  const [totalGastosMes, setTotalGastosMes] = useState<number>(0);
  const [obrasRecientes, setObrasRecientes] = useState<ObraResumen[]>([]);
  const [vehiculosLista, setVehiculosLista] = useState<VehiculoResumen[]>([]);

  const [empleadosFichadosHoy, setEmpleadosFichadosHoy] = useState<string[]>(
    []
  );
  const [empleadosConParteHoy, setEmpleadosConParteHoy] = useState<string[]>(
    []
  );
  const [plantillaNombres, setPlantillaNombres] =
    useState<string[]>(PLANTILLA_BASE);

  const [panelFlotante, setPanelFlotante] = useState<
    "ninguno" | "avisos" | "mensajes"
  >("ninguno");
  const [pestanaAvisos, setPestanaAvisos] = useState<
    "operativos" | "mensajes"
  >("operativos");
  const [pasoAviso, setPasoAviso] = useState<number>(0);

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

  const [avisoToast, setAvisoToast] = useState<string | null>(null);

  useEffect(() => {
    const ahora = new Date();
    const hoy = formatearFechaISO(ahora);
    setHoyIso(hoy);
    setAnioEjercicio(ahora.getFullYear());
    setHoraActual(
      ahora.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
    );
    const localesMsg = leerMensajesLocales();
    const localesPlan = leerPlanSemanaLocal();
    setMensajes(localesMsg);
    setPlanSemana(localesPlan);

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

  const cargarResumen = useCallback(async () => {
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
      supabase.from("vehiculos").select("*").limit(50),
      supabase.from("clientes").select("id").limit(100),
      supabase.from("facturas").select("*").limit(100),
      supabase.from("gastos").select("*").limit(100),
      supabase.from("fichajes").select("*").limit(100),
      supabase.from("partes").select("*").limit(100),
      supabase.from("operarios").select("*").limit(100),
    ]);

    if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
      const rows = (obrasRes.value.data ?? []) as ObraResumen[];
      setTotalObras(rows.length);
      setObrasRecientes(rows.slice(0, 8));
    } else {
      setTotalObras(0);
      setObrasRecientes([]);
    }

    if (vehiculosRes.status === "fulfilled" && !vehiculosRes.value.error) {
      const rows = (vehiculosRes.value.data ?? []) as VehiculoResumen[];
      setTotalVehiculos(rows.length);
      setVehiculosLista(rows);
    } else {
      setTotalVehiculos(0);
      setVehiculosLista([]);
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
      const suma = rows.reduce((acc, item) => {
        const candidato =
          item.importe ?? item.total ?? item.monto ?? item.base_imponible ?? 0;
        const numero =
          typeof candidato === "number" ? candidato : Number(candidato);
        return acc + (Number.isFinite(numero) ? numero : 0);
      }, 0);
      setTotalFacturacion(suma);
    } else {
      setTotalFacturacion(0);
    }

    if (gastosRes.status === "fulfilled" && !gastosRes.value.error) {
      const rows = (gastosRes.value.data ?? []) as Record<string, unknown>[];
      const sumaGastos = rows.reduce((acc, item) => {
        const candidato = item.importe ?? item.total ?? item.monto ?? 0;
        const numero =
          typeof candidato === "number" ? candidato : Number(candidato);
        return acc + (Number.isFinite(numero) ? numero : 0);
      }, 0);
      setTotalGastosMes(sumaGastos);
    } else {
      setTotalGastosMes(0);
    }

    if (operariosRes.status === "fulfilled" && !operariosRes.value.error) {
      const rows = (operariosRes.value.data ?? []) as Record<string, unknown>[];
      const extraidos = rows
        .map((r) => String(r.nombre || r.operario || r.empleado || "").trim())
        .filter(Boolean);
      setPlantillaNombres(Array.from(new Set(extraidos)));
    } else {
      setPlantillaNombres([]);
    }

    const fichadosHoy = new Set<string>();
    if (fichajesRes.status === "fulfilled" && !fichajesRes.value.error) {
      const rows = (fichajesRes.value.data ?? []) as Record<string, unknown>[];
      for (const r of rows) {
        const fechaFila = String(r.fecha || r.created_at || "").slice(0, 10);
        const nombreFila = String(
          r.operario || r.empleado || r.nombre || ""
        ).trim();
        if (nombreFila && (!fechaFila || fechaFila === fechaConsulta)) {
          fichadosHoy.add(nombreFila.toLowerCase());
        }
      }
    }
    setEmpleadosFichadosHoy(Array.from(fichadosHoy));

    const partesHoy = new Set<string>();
    if (partesRes.status === "fulfilled" && !partesRes.value.error) {
      const rows = (partesRes.value.data ?? []) as Record<string, unknown>[];
      for (const r of rows) {
        const fechaFila = String(r.fecha || r.created_at || "").slice(0, 10);
        const nombreFila = String(
          r.operario || r.empleado || r.nombre || ""
        ).trim();
        if (nombreFila && (!fechaFila || fechaFila === fechaConsulta)) {
          partesHoy.add(nombreFila.toLowerCase());
        }
      }
    }
    setEmpleadosConParteHoy(Array.from(partesHoy));

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarResumen();
  }, [cargarResumen]);

  const faltaPorFicharHoy = useMemo(() => {
    return plantillaNombres.filter(
      (nombre) => !empleadosFichadosHoy.includes(nombre.toLowerCase())
    );
  }, [plantillaNombres, empleadosFichadosHoy]);

  const sinParteDiarioHoy = useMemo(() => {
    return plantillaNombres.filter(
      (nombre) => !empleadosConParteHoy.includes(nombre.toLowerCase())
    );
  }, [plantillaNombres, empleadosConParteHoy]);

  const recordatoriosEnviadosHoy = useMemo(() => {
    return new Set(
      mensajes
        .filter((m) => m.tipo === "recordatorio_fichaje" && m.fecha === hoyIso)
        .map((m) => m.destinatario.toLowerCase())
    );
  }, [mensajes, hoyIso]);

  const mensajesNoLeidosCount = useMemo(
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

  const avisosGestion: AvisoProgramado[] = useMemo(
    () => [
      {
        id: "facturacion-semanal",
        titulo: "Esta semana toca facturar y revisar albaranes",
        detalle:
          "Revisa partes diarios cerrados, albaranes firmados y certificaciones de obra antes del cierre semanal.",
        etiqueta: "Semana",
        href: "/facturacion",
        accionLabel: "Ir a facturación",
        tono: "sky",
      },
      {
        id: "cierre-fin-de-mes",
        titulo: "Fin de mes: revisar gastos, gasóleo y costes",
        detalle: `Comprueba facturas de proveedores, repostajes y costes acumulados (${totalGastosMes.toLocaleString(
          "es-ES",
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        )} € registrados).`,
        etiqueta: "Fin de mes",
        href: "/gastos",
        accionLabel: "Revisar gastos",
        tono: "amber",
      },
      {
        id: "fichajes-y-partes",
        titulo: `Control diario: ${faltaPorFicharHoy.length} sin fichar · ${sinParteDiarioHoy.length} sin parte`,
        detalle:
          "Envía recordatorios a quienes faltan por fichar o revisa los partes pendientes de hoy.",
        etiqueta: "Hoy",
        href: "/fichajes",
        accionLabel: "Ver fichajes",
        tono: "rose",
      },
    ],
    [totalGastosMes, faltaPorFicharHoy.length, sinParteDiarioHoy.length]
  );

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
      if (payload.toast) setAvisoToast(payload.toast);
    },
    [hoyIso, horaActual]
  );

  const enviarRecordatorioFichaje = useCallback(
    (empleado: string) => {
      agregarMensaje({
        destinatario: empleado,
        texto: `Recordatorio de fichaje diario (${hoyIso}): por favor registra tu entrada/jornada en Fichajes.`,
        tipo: "recordatorio_fichaje",
        toast: `Recordatorio de fichaje enviado a ${empleado}.`,
      });
    },
    [agregarMensaje, hoyIso]
  );

  const enviarRecordatorioTodosSinFichar = useCallback(() => {
    if (faltaPorFicharHoy.length === 0) return;
    for (const emp of faltaPorFicharHoy) {
      enviarRecordatorioFichaje(emp);
    }
    setAvisoToast(
      `Recordatorios enviados a ${faltaPorFicharHoy.length} empleado(s) sin fichar.`
    );
  }, [faltaPorFicharHoy, enviarRecordatorioFichaje]);

  function enviarMensajeDirecto(e: React.FormEvent) {
    e.preventDefault();
    const destinoLimpio = destinatarioMensaje.trim();
    const cuerpoLimpio = textoMensaje.trim();
    if (!cuerpoLimpio || !destinoLimpio) return;
    agregarMensaje({
      destinatario: destinoLimpio,
      texto: cuerpoLimpio,
      tipo: tipoMensajeNuevo,
      toast: `Mensaje enviado a ${destinoLimpio}.`,
    });
    setTextoMensaje("");
  }

  function archivarAvisoEnMensajes(aviso: AvisoProgramado) {
    agregarMensaje({
      destinatario: "Administración / Jefatura",
      texto: `[${aviso.etiqueta}] ${aviso.titulo} — ${aviso.detalle}`,
      tipo: "aviso_gestion",
      toast: `Aviso "${aviso.titulo}" guardado en mensajes.`,
    });
  }

  function alternarLeidoMensaje(id: string) {
    setMensajes((prev) => {
      const next = prev.map((m) =>
        m.id === id ? { ...m, leido: !m.leido } : m
      );
      guardarMensajesLocales(next);
      const actualizado = next.find((m) => m.id === id);
      if (actualizado) void sincronizarMensajeSupabase(actualizado);
      return next;
    });
  }

  function marcarTodosLeidos() {
    setMensajes((prev) => {
      const next = prev.map((m) => ({ ...m, leido: true }));
      guardarMensajesLocales(next);
      for (const item of next) {
        void sincronizarMensajeSupabase(item);
      }
      return next;
    });
    setAvisoToast("Todos los mensajes marcados como leídos.");
  }

  function eliminarMensaje(id: string) {
    setMensajes((prev) => {
      const next = prev.filter((m) => m.id !== id);
      guardarMensajesLocales(next);
      return next;
    });
    void borrarMensajeSupabase(id);
  }

  function guardarPlanDiaActual() {
    setEditandoDia(false);
    void sincronizarPlanSemanaSupabase(planSemana);
    setAvisoToast(
      `Planificación del ${
        DIAS_SEMANA.find((d) => d.key === diaSeleccionado)?.nombre ??
        diaSeleccionado
      } guardada.`
    );
  }

  const resumenFlotaPorTipo = useMemo(
    () =>
      vehiculosLista.reduce<Record<string, number>>((acc, v) => {
        const clave = (v.tipo || v.estado || "Vehículo").trim();
        acc[clave] = (acc[clave] || 0) + 1;
        return acc;
      }, {}),
    [vehiculosLista]
  );

  const entradasFlota = Object.entries(resumenFlotaPorTipo);

  const obrasFiltradas = useMemo(() => {
    const q = busquedaObra.trim().toLowerCase();
    if (!q) return obrasRecientes;
    return obrasRecientes.filter((obra) => {
      const titulo = (obra.nombre || obra.titulo || "").toLowerCase();
      const cliente = (obra.cliente || "").toLowerCase();
      const estado = (obra.estado || "").toLowerCase();
      return titulo.includes(q) || cliente.includes(q) || estado.includes(q);
    });
  }, [obrasRecientes, busquedaObra]);

  const diasPlanificadosCount = useMemo(
    () =>
      DIAS_SEMANA.filter((d) => {
        const p = planSemana[d.key];
        return Boolean(p?.obra?.trim() || p?.equipo?.trim() || p?.nota?.trim());
      }).length,
    [planSemana]
  );

  const kpis = [
    {
      titulo: "Obras registradas",
      valor: cargando ? "0" : String(totalObras),
      subtexto: "Estado y seguimiento",
      href: "/obras",
      icono: Shovel,
      badgeClass: "bg-stone-100/90 text-stone-700 border-stone-200/80",
    },
    {
      titulo: "Vehículos y maquinaria",
      valor: cargando ? "0" : String(totalVehiculos),
      subtexto: "Parque móvil y flota",
      href: "/vehiculos",
      icono: Truck,
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200/80",
    },
    {
      titulo: "Facturación acumulada",
      valor: cargando
        ? "0,00 €"
        : `${totalFacturacion.toLocaleString("es-ES", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} €`,
      subtexto: `Gastos: ${totalGastosMes.toLocaleString("es-ES", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })} €`,
      href: "/facturacion",
      icono: Euro,
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    },
    {
      titulo: "Empresas en directorio",
      valor: cargando ? "0" : String(totalClientes),
      subtexto: "Clientes y proveedores",
      href: "/clientes",
      icono: Users,
      badgeClass: "bg-amber-50 text-amber-900 border-amber-200/80",
    },
  ];

  const planDiaActual = planSemana[diaSeleccionado];
  const avisoCarruselActual = avisosGestion[pasoAviso] || avisosGestion[0];

  const renderBloqueMensajes = (compacto = false) => (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-stone-500 mr-0.5">
            Plantillas:
          </span>
          {PLANTILLAS_MENSAJE.map((tpl) => (
            <button
              key={tpl.titulo}
              type="button"
              onClick={() => {
                setTipoMensajeNuevo(tpl.tipo);
                setTextoMensaje(tpl.texto);
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FAF9F6] hover:bg-indigo-50 text-stone-700 hover:text-indigo-950 border border-stone-200/80 transition-colors cursor-pointer"
            >
              {tpl.titulo}
            </button>
          ))}
        </div>

        <Link
          href="/notas-jefe"
          className="text-[11px] font-medium text-indigo-700 hover:underline"
        >
          Abrir agenda completa →
        </Link>
      </div>

      <form
        onSubmit={enviarMensajeDirecto}
        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-3.5"
      >
        <div className="md:col-span-3 space-y-1">
          <label className="block text-[11px] font-medium text-stone-500">
            Destinatario
          </label>
          <input
            type="text"
            list="lista-destinatarios-resumen"
            value={destinatarioMensaje}
            onChange={(e) => setDestinatarioMensaje(e.target.value)}
            placeholder="Empleado o equipo"
            className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900 focus:outline-none focus:border-indigo-500"
          />
          <datalist id="lista-destinatarios-resumen">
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
            className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900 focus:outline-none focus:border-indigo-500"
          >
            <option value="mensaje">Mensaje</option>
            <option value="recordatorio_fichaje">Fichaje</option>
            <option value="aviso_gestion">Aviso gestión</option>
          </select>
        </div>

        <div className="md:col-span-5 space-y-1">
          <label className="block text-[11px] font-medium text-stone-500">
            Contenido
          </label>
          <input
            type="text"
            value={textoMensaje}
            onChange={(e) => setTextoMensaje(e.target.value)}
            placeholder="Escribe el mensaje o recordatorio..."
            className="w-full px-3.5 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="md:col-span-2 flex items-end">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors cursor-pointer"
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
            placeholder="Buscar en mensajes o destinatarios..."
            className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setSoloNoLeidos((prev) => !prev)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              soloNoLeidos
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-[#FAF9F6] text-stone-700 border-stone-200/80 hover:bg-stone-100"
            }`}
          >
            Sin leer ({mensajesNoLeidosCount})
          </button>

          {mensajesNoLeidosCount > 0 && (
            <button
              type="button"
              onClick={marcarTodosLeidos}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 cursor-pointer"
            >
              <Check className="w-3 h-3 text-emerald-700" />
              <span>Marcar leídos</span>
            </button>
          )}
        </div>
      </div>

      {mensajesFiltrados.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-5 text-center space-y-1">
          <Inbox className="w-4 h-4 text-stone-400 mx-auto" />
          <p className="text-xs font-medium text-stone-700">
            {mensajes.length === 0
              ? "No hay mensajes ni recordatorios registrados."
              : "Ningún mensaje coincide con la búsqueda o filtro."}
          </p>
        </div>
      ) : (
        <div
          className={`space-y-2 ${
            compacto ? "max-h-52" : "max-h-72"
          } overflow-y-auto pr-1`}
        >
          {mensajesFiltrados.map((m) => {
            const badgeTipo = estiloTipoMensaje(m.tipo);
            return (
              <div
                key={m.id}
                className={`flex items-start justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs border transition-colors ${
                  m.leido
                    ? "bg-[#FAF9F6] border-stone-200/70 text-stone-600"
                    : "bg-white border-stone-200/90 text-stone-900"
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!m.leido && (
                      <span
                        className="w-2 h-2 rounded-full bg-indigo-600 shrink-0"
                        title="No leído"
                      />
                    )}
                    <span className="font-semibold text-stone-900 truncate">
                      Para: {m.destinatario}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${badgeTipo.cls}`}
                    >
                      {badgeTipo.label}
                    </span>
                  </div>
                  <p className="text-stone-600 break-words">{m.texto}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] text-stone-400 hidden sm:inline mr-1">
                    {m.fecha} · {m.hora}
                  </span>
                  <button
                    type="button"
                    onClick={() => alternarLeidoMensaje(m.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                      m.leido
                        ? "bg-white text-stone-600 border-stone-200/80 hover:bg-stone-100"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100/70"
                    }`}
                  >
                    {m.leido ? "Leído" : "Marcar leído"}
                  </button>
                  <button
                    type="button"
                    onClick={() => eliminarMensaje(m.id)}
                    aria-label="Eliminar mensaje"
                    className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-rose-50 text-stone-500 hover:text-rose-700 border border-stone-200/80 cursor-pointer"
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
  );

  const renderBloqueAvisosOperativos = () => (
    <div className="space-y-4">
      <div className="bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold border ${estiloEtiquetaAviso(
              avisoCarruselActual.tono
            )}`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{avisoCarruselActual.etiqueta}</span>
          </span>
          <span className="text-[11px] text-stone-400">
            Aviso {pasoAviso + 1} de {avisosGestion.length}
          </span>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-stone-900">
            {avisoCarruselActual.titulo}
          </h4>
          <p className="text-xs text-stone-600 mt-1">
            {avisoCarruselActual.detalle}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPasoAviso((prev) =>
                  prev === 0 ? avisosGestion.length - 1 : prev - 1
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
                setPasoAviso((prev) => (prev + 1) % avisosGestion.length)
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
              onClick={() => {
                archivarAvisoEnMensajes(avisoCarruselActual);
                setPestanaAvisos("mensajes");
              }}
              className="px-3.5 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-800 cursor-pointer"
            >
              Pasar a mensajes
            </button>
            <Link
              href={avisoCarruselActual.href}
              className="px-4 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              {avisoCarruselActual.accionLabel}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
        <div className="bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-stone-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-800" />
              <span>Faltan por fichar hoy ({faltaPorFicharHoy.length})</span>
            </p>
            {faltaPorFicharHoy.length > 1 && (
              <button
                type="button"
                onClick={enviarRecordatorioTodosSinFichar}
                className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-medium cursor-pointer"
              >
                Recordar a todos
              </button>
            )}
          </div>
          {faltaPorFicharHoy.length === 0 ? (
            <p className="text-stone-500 text-xs">
              No hay empleados pendientes de fichar hoy.
            </p>
          ) : (
            <div className="space-y-2">
              {faltaPorFicharHoy.map((emp) => {
                const yaRecordado = recordatoriosEnviadosHoy.has(
                  emp.toLowerCase()
                );
                return (
                  <div
                    key={emp}
                    className="flex items-center justify-between gap-2 bg-white border border-stone-200/75 rounded-xl px-3 py-2"
                  >
                    <span className="font-medium text-stone-900">{emp}</span>
                    <button
                      type="button"
                      onClick={() => enviarRecordatorioFichaje(emp)}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        yaRecordado
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                          : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      }`}
                    >
                      <Send className="w-3 h-3" />
                      <span>{yaRecordado ? "Recordado" : "Recordar"}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 space-y-2.5">
          <p className="font-semibold text-stone-900 flex items-center gap-1.5">
            <FileWarning className="w-4 h-4 text-rose-700" />
            <span>Sin parte diario hoy ({sinParteDiarioHoy.length})</span>
          </p>
          {sinParteDiarioHoy.length === 0 ? (
            <p className="text-stone-500 text-xs">
              No hay partes diarios pendientes hoy.
            </p>
          ) : (
            <div className="space-y-2">
              {sinParteDiarioHoy.map((emp) => (
                <div
                  key={emp}
                  className="flex items-center justify-between gap-2 bg-white border border-stone-200/75 rounded-xl px-3 py-2"
                >
                  <span className="font-medium text-stone-900">{emp}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        agregarMensaje({
                          destinatario: emp,
                          texto: `Recordatorio (${hoyIso}): falta el parte diario de hoy.`,
                          tipo: "aviso_gestion",
                          toast: `Aviso de parte enviado a ${emp}.`,
                        })
                      }
                      className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100/70 border border-amber-200/80 text-[11px] font-medium text-amber-950 cursor-pointer"
                    >
                      Avisar
                    </button>
                    <Link
                      href="/partes"
                      className="px-3 py-1 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-[11px] font-medium text-stone-700"
                    >
                      Ir a partes
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-stone-200/75 pt-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-stone-900 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
            <span>Mensajes y recordatorios dentro de avisos</span>
          </span>
          <button
            type="button"
            onClick={() => setPestanaAvisos("mensajes")}
            className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
          >
            Ver pestaña completa
          </button>
        </div>
        {renderBloqueMensajes(true)}
      </div>
    </div>
  );

  const renderBloqueSemana = () => {
    const diaMeta = DIAS_SEMANA.find((d) => d.key === diaSeleccionado);
    return (
      <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/70 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-900 shrink-0">
              <CalendarRange className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Planificación semanal ({diasPlanificadosCount}/7 días con
                actividad)
              </h3>
              <p className="text-xs text-stone-500">
                Organiza obras, equipos y avisos por día de la semana.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (editandoDia) {
                  guardarPlanDiaActual();
                } else {
                  setEditandoDia(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-800 cursor-pointer"
            >
              {editandoDia ? (
                <>
                  <Save className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Guardar {diaMeta?.label}</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar {diaMeta?.label}</span>
                </>
              )}
            </button>
            <Link
              href="/notas-jefe"
              className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              Agenda y avisos
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {DIAS_SEMANA.map((d) => {
            const activa = diaSeleccionado === d.key;
            const infoDia = planSemana[d.key];
            const tieneContenido = Boolean(
              infoDia?.obra?.trim() || infoDia?.equipo?.trim()
            );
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
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-[#FAF9F6] hover:bg-white text-stone-800 border-stone-200/80"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold">{d.label}</span>
                  <span className="flex items-center gap-1">
                    {tieneContenido && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          activa ? "bg-emerald-400" : "bg-indigo-600"
                        }`}
                      />
                    )}
                    {infoDia?.alerta && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    )}
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1 truncate ${
                    activa ? "text-stone-200" : "text-stone-500"
                  }`}
                >
                  {infoDia?.obra?.trim() || "Sin obra asignada"}
                </p>
              </button>
            );
          })}
        </div>

        {planDiaActual.alerta && !editandoDia && (
          <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200/80 text-amber-950 rounded-2xl px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0" />
              <span>{planDiaActual.alerta}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                const actualizado = {
                  ...planSemana,
                  [diaSeleccionado]: {
                    ...planSemana[diaSeleccionado],
                    alerta: undefined,
                  },
                };
                setPlanSemana(actualizado);
                void sincronizarPlanSemanaSupabase(actualizado);
              }}
              className="px-3 py-1 rounded-full bg-white border border-amber-200/80 text-[11px] font-medium text-stone-800 hover:bg-amber-100/60 cursor-pointer shrink-0"
            >
              Resolver
            </button>
          </div>
        )}

        {editandoDia ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 text-xs">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-stone-500">
                Obra o tarea ({diaMeta?.nombre})
              </label>
              <input
                type="text"
                value={planDiaActual.obra}
                onChange={(e) =>
                  setPlanSemana((prev) => ({
                    ...prev,
                    [diaSeleccionado]: {
                      ...prev[diaSeleccionado],
                      obra: e.target.value,
                    },
                  }))
                }
                placeholder="Ej. Excavación y transporte en obra..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-stone-500">
                Equipo / operarios
              </label>
              <input
                type="text"
                value={planDiaActual.equipo}
                onChange={(e) =>
                  setPlanSemana((prev) => ({
                    ...prev,
                    [diaSeleccionado]: {
                      ...prev[diaSeleccionado],
                      equipo: e.target.value,
                    },
                  }))
                }
                placeholder="Ej. Operario 01 + camión..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-stone-500">
                Observaciones del día
              </label>
              <input
                type="text"
                value={planDiaActual.nota}
                onChange={(e) =>
                  setPlanSemana((prev) => ({
                    ...prev,
                    [diaSeleccionado]: {
                      ...prev[diaSeleccionado],
                      nota: e.target.value,
                    },
                  }))
                }
                placeholder="Materiales, permisos o notas..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/85 text-stone-900"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl p-4 text-xs">
            <div>
              <p className="text-[10px] uppercase tracking-wide font-semibold text-stone-400">
                Obra / actividad ({diaMeta?.nombre})
              </p>
              <p className="font-semibold text-stone-900 mt-1">
                {planDiaActual.obra || "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide font-semibold text-stone-400">
                Equipo asignado
              </p>
              <p className="font-semibold text-stone-900 mt-1">
                {planDiaActual.equipo || "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide font-semibold text-stone-400">
                Observaciones
              </p>
              <p className="text-stone-600 mt-1">
                {planDiaActual.nota || "—"}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <ModuloShell
      titulo="Resumen general"
      descripcion="Panel de control de obras, flota, facturación, avisos, mensajes y planificación semanal."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-stone-800 space-y-5`}
      >
        {/* Barra superior de control y navegación interna */}
        <div className="bg-white border border-stone-200/85 rounded-[24px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-900 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-stone-900">
                Transports i Excavacions Llabrés Pocoví S.L.
              </h2>
              <p className="text-xs text-stone-500">
                Fecha: {hoyIso || "—"} · Ejercicio {anioEjercicio || "—"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-full bg-[#FAF9F6] p-1 border border-stone-200/80 text-xs">
              <button
                type="button"
                onClick={() => setVistaActiva("general")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  vistaActiva === "general"
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>General</span>
              </button>
              <button
                type="button"
                onClick={() => setVistaActiva("avisos")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  vistaActiva === "avisos"
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Avisos y mensajes</span>
              </button>
              <button
                type="button"
                onClick={() => setVistaActiva("semana")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                  vistaActiva === "semana"
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Semana</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setPestanaAvisos("operativos");
                setPanelFlotante((prev) =>
                  prev === "avisos" ? "ninguno" : "avisos"
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                panelFlotante === "avisos"
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-amber-50/90 hover:bg-amber-100/80 text-amber-950 border-amber-200/80"
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Avisos</span>
              <span className="px-1.5 py-0.5 rounded-full bg-white text-[10px] font-semibold text-stone-900">
                {avisosGestion.length +
                  faltaPorFicharHoy.length +
                  sinParteDiarioHoy.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPanelFlotante((prev) =>
                  prev === "mensajes" ? "ninguno" : "mensajes"
                )
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                panelFlotante === "mensajes"
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-[#FAF9F6] hover:bg-stone-100 text-stone-800 border-stone-200/80"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
              <span>Mensajes</span>
              <span className="px-1.5 py-0.5 rounded-full bg-white text-[10px] font-semibold text-stone-900 border border-stone-200/70">
                {mensajesNoLeidosCount > 0
                  ? `${mensajesNoLeidosCount}/${mensajes.length}`
                  : mensajes.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void cargarResumen()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {/* Panel desplegable de Avisos o Mensajes */}
        {panelFlotante !== "ninguno" && (
          <div className="bg-white border border-stone-200/90 rounded-[24px] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200/70 pb-3">
              <div className="flex items-center gap-2">
                {panelFlotante === "avisos" ? (
                  <Bell className="w-4 h-4 text-amber-900" />
                ) : (
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                )}
                <h3 className="text-sm font-semibold text-stone-900">
                  {panelFlotante === "avisos"
                    ? `Centro de avisos y mensajes (${hoyIso || "—"})`
                    : "Bandeja de mensajes y recordatorios"}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {panelFlotante === "avisos" && (
                  <div className="inline-flex rounded-full bg-[#FAF9F6] p-0.5 border border-stone-200/80 text-xs">
                    <button
                      type="button"
                      onClick={() => setPestanaAvisos("operativos")}
                      className={`px-3 py-1 rounded-full font-medium cursor-pointer ${
                        pestanaAvisos === "operativos"
                          ? "bg-stone-900 text-white"
                          : "text-stone-600"
                      }`}
                    >
                      Avisos
                    </button>
                    <button
                      type="button"
                      onClick={() => setPestanaAvisos("mensajes")}
                      className={`px-3 py-1 rounded-full font-medium cursor-pointer ${
                        pestanaAvisos === "mensajes"
                          ? "bg-stone-900 text-white"
                          : "text-stone-600"
                      }`}
                    >
                      Mensajes ({mensajes.length})
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPanelFlotante("ninguno")}
                  className="p-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
                  aria-label="Cerrar panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {panelFlotante === "avisos" ? (
              pestanaAvisos === "operativos" ? (
                renderBloqueAvisosOperativos()
              ) : (
                renderBloqueMensajes(false)
              )
            ) : (
              renderBloqueMensajes(false)
            )}
          </div>
        )}

        {avisoToast && (
          <div className="bg-emerald-50 border border-emerald-200/85 text-emerald-900 rounded-2xl px-4 py-2.5 text-xs flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>{avisoToast}</span>
            </span>
            <button
              type="button"
              onClick={() => setAvisoToast(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPIs principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icono = kpi.icono;
            return (
              <Link
                key={kpi.titulo}
                href={kpi.href}
                className="bg-white border border-stone-200/85 hover:bg-[#FAF9F6] rounded-[24px] p-5 flex flex-col justify-between transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-xs font-medium text-stone-500">
                    {kpi.titulo}
                  </span>
                  <span className={`p-2.5 rounded-xl border ${kpi.badgeClass}`}>
                    <Icono className="w-4 h-4" />
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-2xl font-bold tracking-tight text-stone-900">
                    {kpi.valor}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 inline-flex items-center gap-1 font-medium">
                    <ArrowUpRight className="w-3.5 h-3.5 text-amber-800" />
                    <span>{kpi.subtexto}</span>
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Vista dedicada de Avisos y Mensajes */}
        {vistaActiva === "avisos" && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-900" />
                <span>Avisos y control diario</span>
              </h3>
              {renderBloqueAvisosOperativos()}
            </div>
            <div className="xl:col-span-6 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <span>Mensajes y recordatorios ({mensajes.length})</span>
              </h3>
              {renderBloqueMensajes(false)}
            </div>
          </div>
        )}

        {/* Vista dedicada de Semana planificada */}
        {vistaActiva === "semana" && renderBloqueSemana()}

        {/* Vista General */}
        {vistaActiva === "general" && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-800" />
                    <h3 className="text-sm font-semibold text-stone-900">
                      Faltan por fichar hoy ({faltaPorFicharHoy.length})
                    </h3>
                  </div>
                  <Link
                    href="/fichajes"
                    className="text-xs font-medium text-indigo-700 hover:underline"
                  >
                    Abrir fichajes
                  </Link>
                </div>

                {faltaPorFicharHoy.length === 0 ? (
                  <p className="text-xs text-stone-500 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-3.5">
                    0 registros pendientes de fichaje hoy.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {faltaPorFicharHoy.map((emp) => {
                      const yaRecordado = recordatoriosEnviadosHoy.has(
                        emp.toLowerCase()
                      );
                      return (
                        <div
                          key={emp}
                          className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl px-3.5 py-2.5"
                        >
                          <div>
                            <p className="font-semibold text-stone-900">
                              {emp}
                            </p>
                            <p className="text-[11px] text-stone-400">
                              Sin fichaje registrado hoy ({hoyIso})
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => enviarRecordatorioFichaje(emp)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-medium cursor-pointer shrink-0 ${
                              yaRecordado
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                                : "bg-indigo-600 hover:bg-indigo-700 text-white"
                            }`}
                          >
                            <Send className="w-3 h-3" />
                            <span>
                              {yaRecordado
                                ? "Recordatorio enviado"
                                : "Mandar recordatorio"}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileWarning className="w-4 h-4 text-rose-700" />
                    <h3 className="text-sm font-semibold text-stone-900">
                      Sin parte diario hoy ({sinParteDiarioHoy.length})
                    </h3>
                  </div>
                  <Link
                    href="/partes"
                    className="text-xs font-medium text-indigo-700 hover:underline"
                  >
                    Abrir partes
                  </Link>
                </div>

                {sinParteDiarioHoy.length === 0 ? (
                  <p className="text-xs text-stone-500 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-3.5">
                    0 partes diarios pendientes hoy.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {sinParteDiarioHoy.map((emp) => (
                      <div
                        key={emp}
                        className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl px-3.5 py-2.5"
                      >
                        <div>
                          <p className="font-semibold text-stone-900">{emp}</p>
                          <p className="text-[11px] text-stone-400">
                            Parte diario pendiente ({hoyIso})
                          </p>
                        </div>
                        <Link
                          href="/informes-diarios"
                          className="px-3.5 py-1.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-[11px] font-medium text-stone-700 shrink-0"
                        >
                          Ver informes
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {renderBloqueSemana()}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-amber-800" />
                    <h3 className="text-sm font-semibold text-stone-900">
                      Obras registradas en el sistema
                    </h3>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={busquedaObra}
                        onChange={(e) => setBusquedaObra(e.target.value)}
                        placeholder="Filtrar obra o cliente..."
                        className="pl-8 pr-3 py-1 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <Link
                      href="/obras"
                      className="text-xs font-medium text-indigo-700 hover:underline shrink-0"
                    >
                      Ver todas
                    </Link>
                  </div>
                </div>

                {cargando ? (
                  <p className="text-xs text-stone-400 py-6 text-center">
                    Cargando obras desde Supabase...
                  </p>
                ) : obrasFiltradas.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-6 text-center space-y-1">
                    <p className="text-xs font-semibold text-stone-900">
                      {obrasRecientes.length === 0
                        ? "0 obras registradas"
                        : "Sin coincidencias"}
                    </p>
                    <p className="text-xs text-stone-500">
                      {obrasRecientes.length === 0
                        ? "Los registros aparecerán aquí al crearlos en Obras."
                        : "Prueba con otro término de búsqueda."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {obrasFiltradas.map((obra) => {
                      const tituloObra =
                        obra.nombre || obra.titulo || `Obra #${obra.id}`;
                      return (
                        <div
                          key={obra.id}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-2xl bg-[#FAF9F6] border border-stone-200/75"
                        >
                          <div>
                            <p className="font-semibold text-stone-900">
                              {tituloObra}
                            </p>
                            {obra.cliente && (
                              <p className="text-xs text-stone-500 mt-0.5">
                                Cliente: {obra.cliente}
                              </p>
                            )}
                          </div>
                          {obra.estado && (
                            <span
                              className={`self-start sm:self-auto px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeEstadoObra(
                                obra.estado
                              )}`}
                            >
                              {obra.estado}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-stone-200/85 rounded-[24px] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-stone-900">
                    Estado de flota
                  </h3>
                  <Link
                    href="/vehiculos"
                    className="text-xs font-medium text-indigo-700 hover:underline"
                  >
                    Gestionar
                  </Link>
                </div>

                {cargando ? (
                  <p className="text-xs text-stone-400 py-6 text-center">
                    Cargando flota desde Supabase...
                  </p>
                ) : entradasFlota.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-6 text-center space-y-1">
                    <p className="text-xs font-semibold text-stone-900">
                      0 vehículos registrados
                    </p>
                    <p className="text-xs text-stone-500">
                      Añade vehículos o maquinaria en el módulo Vehículos.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {entradasFlota.map(([categoria, cantidad]) => (
                      <div
                        key={categoria}
                        className="flex items-center justify-between text-stone-700 pb-2.5 border-b border-stone-100 last:border-b-0 last:pb-0"
                      >
                        <span>{categoria}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-900 font-semibold text-xs">
                          {cantidad}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </ModuloShell>
  );
}