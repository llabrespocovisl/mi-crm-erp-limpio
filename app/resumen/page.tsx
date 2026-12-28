"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@supabase/supabase-js";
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
  Plus,
  Receipt,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const FECHA_BASE_ISO = "2026-12-27";
const ANIO_BASE = 2026;
const STORAGE_MENSAJES_KEY = "nexus_resumen_mensajes_v2";
const STORAGE_SEMANA_KEY = "nexus_resumen_semana_v2";

const PLANTILLA_BASE = [
  "Fran",
  "Hibra",
  "Joan D. Orell Moreno",
  "Juan Fernandez",
  "Tomeu Ponce",
  "Toni Ramis",
  "Pedro Chofer",
];

const DIAS_SEMANA = [
  { key: "lunes", label: "Lun" },
  { key: "martes", label: "Mar" },
  { key: "miercoles", label: "Mié" },
  { key: "jueves", label: "Jue" },
  { key: "viernes", label: "Vie" },
  { key: "sabado", label: "Sáb" },
  { key: "domingo", label: "Dom" },
] as const;

type DiaSemanaKey = (typeof DIAS_SEMANA)[number]["key"];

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
}

function formatearFechaISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function badgeEstadoObra(estado: string | null | undefined) {
  switch ((estado || "").toLowerCase()) {
    case "en curso":
    case "activa":
    case "activo":
      return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
    case "planificado":
    case "pendiente":
      return "bg-sky-50/90 text-sky-800 border-sky-200/80";
    case "finalizada":
    case "completada":
      return "bg-[#FAF9F6] text-stone-700 border-stone-200/80";
    default:
      return "bg-amber-50/90 text-amber-900 border-amber-200/80";
  }
}

function leerMensajesLocales(): MensajeRecordatorio[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_MENSAJES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MensajeRecordatorio[]) : [];
  } catch {
    return [];
  }
}

function guardarMensajesLocales(items: MensajeRecordatorio[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_MENSAJES_KEY,
      JSON.stringify(items.slice(0, 60))
    );
  } catch {
    // Ignorar errores de almacenamiento
  }
}

function leerPlanSemanaLocal(): Record<DiaSemanaKey, PlanDiaSemana> {
  const porDefecto: Record<DiaSemanaKey, PlanDiaSemana> = {
    lunes: {
      obra: "Excavación y Rebaje Solar Son Vida",
      equipo: "Fran · Excavadora",
      nota: "Rebaje zona norte y carga de áridos",
    },
    martes: {
      obra: "Transporte Áridos Variante Inca",
      equipo: "Pedro Chofer · Joan D.",
      nota: "Ciclos de transporte y revisión de balanzas",
    },
    miercoles: {
      obra: "COD.23 · FELANITX",
      equipo: "Juan Fernandez · Tomeu",
      nota: "Acondicionamiento de acceso y zanja",
      alerta: "Revisar albaranes pendientes antes de certificar",
    },
    jueves: {
      obra: "COD.24 · ALGAIDA",
      equipo: "Toni Ramis · Hibra",
      nota: "Compactación y nivelación de plataforma",
    },
    viernes: {
      obra: "Cierre semanal y repaso flota",
      equipo: "Todo el equipo",
      nota: "Entrega de partes diarios, facturación semanal y revisión de máquinas",
    },
    sabado: {
      obra: "Retén / incidencias",
      equipo: "A confirmar",
      nota: "Disponible para urgencias de obra",
    },
    domingo: {
      obra: "Descanso semanal",
      equipo: "—",
      nota: "Sin actividad programada",
    },
  };

  if (typeof window === "undefined") return porDefecto;
  try {
    const raw = window.localStorage.getItem(STORAGE_SEMANA_KEY);
    if (!raw) return porDefecto;
    const parsed = JSON.parse(raw) as Partial<Record<DiaSemanaKey, PlanDiaSemana>>;
    const merged = { ...porDefecto };
    for (const d of DIAS_SEMANA) {
      if (parsed[d.key]) {
        merged[d.key] = {
          obra: String(parsed[d.key]?.obra || porDefecto[d.key].obra),
          equipo: String(parsed[d.key]?.equipo || porDefecto[d.key].equipo),
          nota: String(parsed[d.key]?.nota || porDefecto[d.key].nota),
          alerta: parsed[d.key]?.alerta ? String(parsed[d.key]?.alerta) : undefined,
        };
      }
    }
    return merged;
  } catch {
    return porDefecto;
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

/** Tarjeta con inclinación 3D sutil e iluminación reactiva al puntero */
function Tarjeta3D({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [tilt, setTilt] = useState<{ rx: number; ry: number; mx: number; my: number }>({
    rx: 0,
    ry: 0,
    mx: 50,
    my: 50,
  });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 9;
    const rx = (0.5 - y) * 9;
    setTilt({
      rx,
      ry,
      mx: Math.round(x * 100),
      my: Math.round(y * 100),
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50 });
  }

  return (
    <div style={{ perspective: "1100px" }} className="h-full">
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
          transformStyle: "preserve-3d",
          backgroundImage: `radial-gradient(circle at ${tilt.mx}% ${tilt.my}%, rgba(255,255,255,0.65), rgba(255,255,255,0) 60%)`,
        }}
        className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      >
        {children}
      </div>
    </div>
  );
}

export default function ResumenPage() {
  const [cargando, setCargando] = useState(true);
  const [hoyIso, setHoyIso] = useState<string>(FECHA_BASE_ISO);
  const [anioEjercicio, setAnioEjercicio] = useState<number>(ANIO_BASE);
  const [horaActual, setHoraActual] = useState<string>("09:00");

  const [totalObras, setTotalObras] = useState<number>(0);
  const [totalVehiculos, setTotalVehiculos] = useState<number>(0);
  const [totalClientes, setTotalClientes] = useState<number>(0);
  const [totalFacturacion, setTotalFacturacion] = useState<number>(0);
  const [totalGastosMes, setTotalGastosMes] = useState<number>(0);
  const [obrasRecientes, setObrasRecientes] = useState<ObraResumen[]>([]);
  const [vehiculosLista, setVehiculosLista] = useState<VehiculoResumen[]>([]);

  const [empleadosFichadosHoy, setEmpleadosFichadosHoy] = useState<string[]>([]);
  const [empleadosConParteHoy, setEmpleadosConParteHoy] = useState<string[]>([]);
  const [plantillaNombres, setPlantillaNombres] =
    useState<string[]>(PLANTILLA_BASE);

  // Tarjetas emergentes de Avisos y Mensajes
  const [popupActivo, setPopupActivo] = useState<
    "ninguno" | "avisos" | "mensajes"
  >("ninguno");
  const [pasoAviso, setPasoAviso] = useState<number>(0);
  const [mensajes, setMensajes] = useState<MensajeRecordatorio[]>([]);
  const [destinatarioMensaje, setDestinatarioMensaje] =
    useState<string>(PLANTILLA_BASE[0]);
  const [textoMensaje, setTextoMensaje] = useState<string>("");

  // Semana planificada
  const [diaSeleccionado, setDiaSeleccionado] = useState<DiaSemanaKey>("lunes");
  const [planSemana, setPlanSemana] = useState<
    Record<DiaSemanaKey, PlanDiaSemana>
  >(() => leerPlanSemanaLocal());
  const [editandoDia, setEditandoDia] = useState<boolean>(false);

  const [avisoToast, setAvisoToast] = useState<string | null>(null);

  useEffect(() => {
    const ahora = new Date();
    setHoyIso(formatearFechaISO(ahora));
    setAnioEjercicio(ahora.getFullYear());
    setHoraActual(
      ahora.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
    );
    setMensajes(leerMensajesLocales());
  }, []);

  useEffect(() => {
    guardarPlanSemanaLocal(planSemana);
  }, [planSemana]);

  const cargarResumen = useCallback(async () => {
    setCargando(true);

    if (!supabase) {
      setCargando(false);
      return;
    }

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
      supabase.from("obras").select("*").limit(20),
      supabase.from("vehiculos").select("*").limit(50),
      supabase.from("clientes").select("id").limit(100),
      supabase.from("facturacion").select("*").limit(100),
      supabase.from("gastos").select("*").limit(100),
      supabase.from("fichajes").select("*").limit(100),
      supabase.from("partes").select("*").limit(100),
      supabase.from("operarios").select("*").limit(100),
    ]);

    if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
      const rows = (obrasRes.value.data ?? []) as ObraResumen[];
      setTotalObras(rows.length);
      setObrasRecientes(rows.slice(0, 5));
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
      if (extraidos.length > 0) {
        setPlantillaNombres(Array.from(new Set(extraidos)));
      }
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
      },
      {
        id: "fichajes-y-partes",
        titulo: `Control diario: ${faltaPorFicharHoy.length} sin fichar · ${sinParteDiarioHoy.length} sin parte`,
        detalle:
          "Envía recordatorios a quienes faltan por fichar o revisa los partes pendientes de hoy.",
        etiqueta: "Hoy",
        href: "/fichajes",
        accionLabel: "Ver fichajes",
      },
    ],
    [totalGastosMes, faltaPorFicharHoy.length, sinParteDiarioHoy.length]
  );

  const enviarRecordatorioFichaje = useCallback(
    (empleado: string) => {
      const nuevo: MensajeRecordatorio = {
        id: `rec-${empleado}-${mensajes.length + 1}`,
        destinatario: empleado,
        texto: `Recordatorio de fichaje diario (${hoyIso}): por favor registra tu entrada/jornada en Fichajes.`,
        tipo: "recordatorio_fichaje",
        hora: horaActual,
        fecha: hoyIso,
      };
      setMensajes((prev) => {
        const next = [nuevo, ...prev];
        guardarMensajesLocales(next);
        return next;
      });
      setAvisoToast(`Recordatorio de fichaje enviado a ${empleado}.`);
      setPopupActivo("mensajes");
    },
    [hoyIso, horaActual, mensajes.length]
  );

  function enviarMensajeDirecto(e: React.FormEvent) {
    e.preventDefault();
    if (!textoMensaje.trim()) return;
    const nuevo: MensajeRecordatorio = {
      id: `msg-${mensajes.length + 1}`,
      destinatario: destinatarioMensaje,
      texto: textoMensaje.trim(),
      tipo: "mensaje",
      hora: horaActual,
      fecha: hoyIso,
    };
    setMensajes((prev) => {
      const next = [nuevo, ...prev];
      guardarMensajesLocales(next);
      return next;
    });
    setTextoMensaje("");
    setAvisoToast(`Mensaje enviado a ${destinatarioMensaje}.`);
  }

  function archivarAvisoEnMensajes(aviso: AvisoProgramado) {
    const nuevo: MensajeRecordatorio = {
      id: `aviso-${aviso.id}-${mensajes.length + 1}`,
      destinatario: "Administración / Jefatura",
      texto: `[${aviso.etiqueta}] ${aviso.titulo} — ${aviso.detalle}`,
      tipo: "aviso_gestion",
      hora: horaActual,
      fecha: hoyIso,
    };
    setMensajes((prev) => {
      const next = [nuevo, ...prev];
      guardarMensajesLocales(next);
      return next;
    });
    setAvisoToast(`Aviso "${aviso.titulo}" guardado en mensajes.`);
    setPopupActivo("mensajes");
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

  const kpis = [
    {
      titulo: "Obras registradas",
      valor: cargando ? "—" : String(totalObras),
      subtexto: "Datos en tiempo real",
      href: "/obras",
      icono: Shovel,
      badgeClass: "bg-[#FAF9F6] text-stone-700 border-stone-200/80",
    },
    {
      titulo: "Vehículos y maquinaria",
      valor: cargando ? "—" : String(totalVehiculos),
      subtexto: "Control de flota",
      href: "/vehiculos",
      icono: Truck,
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200/80",
    },
    {
      titulo: "Facturación acumulada",
      valor: cargando
        ? "—"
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
      valor: cargando ? "—" : String(totalClientes),
      subtexto: "Clientes y proveedores",
      href: "/clientes",
      icono: Users,
      badgeClass: "bg-amber-50/90 text-amber-900 border-amber-200/80",
    },
  ];

  const planDiaActual = planSemana[diaSeleccionado];
  const avisoCarruselActual = avisosGestion[pasoAviso] || avisosGestion[0];

  return (
    <ModuloShell
      titulo="Resumen general"
      descripcion="Panel ejecutivo con avisos emergentes (facturación semanal, fin de mes, fichajes y partes), mensajes, semana planificada y vista 3D interactiva."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-stone-800 space-y-5`}
      >
        {/* Cabecera ejecutiva con interacción 3D + botones emergentes */}
        <Tarjeta3D className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-900 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-semibold text-stone-900">
                  Transports i Excavacions Llabrés Pocoví S.L.
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#FAF9F6] text-stone-600 border border-stone-200/80">
                  <Sparkles className="w-3 h-3 text-indigo-600" />
                  <span>3D interactivo</span>
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Fecha: {hoyIso} · Ejercicio {anioEjercicio} · Mueve el cursor sobre las tarjetas para ver profundidad 3D
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                setPopupActivo((prev) =>
                  prev === "avisos" ? "ninguno" : "avisos"
                )
              }
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                popupActivo === "avisos"
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-amber-50/90 hover:bg-amber-100/80 text-amber-950 border-amber-200/80"
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Avisos</span>
              <span className="px-2 py-0.5 rounded-full bg-white/85 text-[10px] font-semibold text-stone-900">
                {avisosGestion.length +
                  faltaPorFicharHoy.length +
                  sinParteDiarioHoy.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setPopupActivo((prev) =>
                  prev === "mensajes" ? "ninguno" : "mensajes"
                )
              }
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                popupActivo === "mensajes"
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-[#FAF9F6] hover:bg-stone-100 text-stone-800 border-stone-200/80"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
              <span>Mensajes</span>
              <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-semibold text-stone-900 border border-stone-200/70">
                {mensajes.length}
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
        </Tarjeta3D>

        {/* Tarjeta emergente de AVISOS (facturación semanal, fin de mes, fichajes y partes) */}
        {popupActivo === "avisos" && (
          <div className="bg-[#F7F5F0] border border-stone-200/90 rounded-[34px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200/70 pb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-900" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Avisos emergentes de gestión y control diario ({hoyIso})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPopupActivo("ninguno")}
                className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
                aria-label="Cerrar tarjeta de avisos"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tarjeta emergente destacada tipo paso/recordatorio (facturación semanal / fin de mes) */}
            <div className="bg-white/95 border border-amber-200/80 rounded-[28px] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-950 border border-amber-200/80">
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
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-700 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPasoAviso((prev) => (prev + 1) % avisosGestion.length)
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-700 cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => archivarAvisoEnMensajes(avisoCarruselActual)}
                    className="px-3.5 py-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-800 cursor-pointer"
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 space-y-2.5">
                <p className="font-semibold text-stone-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-800" />
                  <span>Faltan por fichar hoy ({faltaPorFicharHoy.length})</span>
                </p>
                {faltaPorFicharHoy.length === 0 ? (
                  <p className="text-emerald-800 text-xs">
                    Todos los empleados han fichado hoy.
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
                          className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3 py-2"
                        >
                          <span className="font-medium text-stone-900">
                            {emp}
                          </span>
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
                            <span>
                              {yaRecordado ? "Recordado" : "Recordar"}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 space-y-2.5">
                <p className="font-semibold text-stone-900 flex items-center gap-1.5">
                  <FileWarning className="w-4 h-4 text-rose-700" />
                  <span>Sin parte diario hoy ({sinParteDiarioHoy.length})</span>
                </p>
                {sinParteDiarioHoy.length === 0 ? (
                  <p className="text-emerald-800 text-xs">
                    Todos los partes diarios están registrados.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sinParteDiarioHoy.map((emp) => (
                      <div
                        key={emp}
                        className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3 py-2"
                      >
                        <span className="font-medium text-stone-900">
                          {emp}
                        </span>
                        <Link
                          href="/partes"
                          className="px-3 py-1 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-[11px] font-medium text-stone-700"
                        >
                          Ir a partes
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tarjeta emergente de MENSAJES y RECORDATORIOS */}
        {popupActivo === "mensajes" && (
          <div className="bg-[#F7F5F0] border border-stone-200/90 rounded-[34px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200/70 pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Tarjeta emergente de mensajes y recordatorios
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/notas-jefe"
                  className="text-xs font-medium text-stone-700 hover:text-stone-900 px-3 py-1 rounded-full bg-white border border-stone-200/80"
                >
                  Abrir agenda completa
                </Link>
                <button
                  type="button"
                  onClick={() => setPopupActivo("ninguno")}
                  className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
                  aria-label="Cerrar tarjeta de mensajes"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <form
              onSubmit={enviarMensajeDirecto}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs bg-white/95 border border-stone-200/75 rounded-[28px] p-4"
            >
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Empleado / destinatario
                </label>
                <select
                  value={destinatarioMensaje}
                  onChange={(e) => setDestinatarioMensaje(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                >
                  {plantillaNombres.map((emp) => (
                    <option key={emp} value={emp}>
                      {emp}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Mensaje o recordatorio
                </label>
                <input
                  type="text"
                  value={textoMensaje}
                  onChange={(e) => setTextoMensaje(e.target.value)}
                  placeholder="Ej. Recuerda fichar, entregar parte diario o revisar facturación..."
                  className="w-full px-3.5 py-2 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 text-stone-900"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                </button>
              </div>
            </form>

            {mensajes.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-3">
                No hay mensajes ni recordatorios enviados aún.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {mensajes.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 bg-white/95 border border-stone-200/75 rounded-2xl px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-stone-900">
                        Para: {m.destinatario}
                      </p>
                      <p className="text-stone-600">{m.texto}</p>
                    </div>
                    <span className="text-[11px] text-stone-400 shrink-0">
                      {m.fecha} · {m.hora}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {avisoToast && (
          <div className="bg-emerald-50/90 border border-emerald-200/80 text-emerald-900 rounded-full px-4 py-2.5 text-xs flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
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

        {/* KPIs principales con efecto 3D */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icono = kpi.icono;
            return (
              <Tarjeta3D key={kpi.titulo}>
                <Link
                  href={kpi.href}
                  className="bg-white/95 border border-stone-200/75 hover:bg-[#FAF9F6] rounded-[28px] p-5 flex flex-col justify-between transition-colors h-full"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-medium text-stone-500">
                      {kpi.titulo}
                    </span>
                    <span
                      className={`p-2.5 rounded-2xl border ${kpi.badgeClass}`}
                    >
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
              </Tarjeta3D>
            );
          })}
        </div>

        {/* Control diario: Quién falta por fichar + Quién no ha puesto su parte diario */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Tarjeta3D className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 space-y-3 h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-800" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Faltan por fichar hoy ({faltaPorFicharHoy.length})
                </h3>
              </div>
              <Link
                href="/fichajes"
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Abrir fichajes
              </Link>
            </div>

            {faltaPorFicharHoy.length === 0 ? (
              <p className="text-xs text-emerald-800 bg-emerald-50/80 border border-emerald-200/70 rounded-2xl p-3.5">
                Todo el personal ha fichado hoy.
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
                      className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3.5 py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-stone-900">{emp}</p>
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
          </Tarjeta3D>

          <Tarjeta3D className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 space-y-3 h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-rose-700" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Sin parte diario hoy ({sinParteDiarioHoy.length})
                </h3>
              </div>
              <Link
                href="/partes"
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Abrir partes
              </Link>
            </div>

            {sinParteDiarioHoy.length === 0 ? (
              <p className="text-xs text-emerald-800 bg-emerald-50/80 border border-emerald-200/70 rounded-2xl p-3.5">
                Todos los partes diarios están completados hoy.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {sinParteDiarioHoy.map((emp) => (
                  <div
                    key={emp}
                    className="flex items-center justify-between gap-2 bg-[#FAF9F6] border border-stone-200/70 rounded-2xl px-3.5 py-2.5"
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
          </Tarjeta3D>
        </div>

        {/* Semana planificada */}
        <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-amber-800" />
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Semana planificada
                </h3>
                <p className="text-[11px] text-stone-400">
                  Selecciona un día para consultar o ajustar la planificación semanal de obras y equipos.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setEditandoDia((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-xs font-medium text-stone-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editandoDia ? "Listo" : "Editar día"}</span>
              </button>
              <Link
                href="/notas-jefe"
                className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
              >
                Agenda y avisos
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {DIAS_SEMANA.map((d) => {
              const activa = diaSeleccionado === d.key;
              const tieneAlerta = Boolean(planSemana[d.key]?.alerta);
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => {
                    setDiaSeleccionado(d.key);
                    setEditandoDia(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    activa
                      ? "bg-stone-900 text-white"
                      : "bg-[#FAF9F6] hover:bg-stone-100 text-stone-600 border border-stone-200/80"
                  }`}
                >
                  <span>{d.label}</span>
                  {tieneAlerta && (
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>

          {planDiaActual.alerta && !editandoDia && (
            <div className="flex items-center justify-between gap-2 bg-amber-50/90 border border-amber-200/80 text-amber-950 rounded-2xl px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0" />
                <span>{planDiaActual.alerta}</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setPlanSemana((prev) => ({
                    ...prev,
                    [diaSeleccionado]: {
                      ...prev[diaSeleccionado],
                      alerta: undefined,
                    },
                  }))
                }
                className="px-3 py-1 rounded-full bg-white border border-amber-200/80 text-[11px] font-medium text-stone-800 hover:bg-amber-100/60 cursor-pointer shrink-0"
              >
                Resolver
              </button>
            </div>
          )}

          {editandoDia ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-4 text-xs">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Obra / tarea planificada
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
                  className="w-full px-3 py-2 rounded-2xl bg-white border border-stone-200/80 text-stone-900"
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
                  className="w-full px-3 py-2 rounded-2xl bg-white border border-stone-200/80 text-stone-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Nota operativa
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
                  className="w-full px-3 py-2 rounded-2xl bg-white border border-stone-200/80 text-stone-900"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-4 text-xs">
              <div>
                <p className="text-[10px] uppercase font-semibold text-stone-400">
                  Obra / actividad
                </p>
                <p className="font-semibold text-stone-900 mt-0.5">
                  {planDiaActual.obra}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-semibold text-stone-400">
                  Equipo asignado
                </p>
                <p className="font-semibold text-stone-900 mt-0.5">
                  {planDiaActual.equipo}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-semibold text-stone-400">
                  Observaciones
                </p>
                <p className="text-stone-600 mt-0.5">{planDiaActual.nota}</p>
              </div>
            </div>
          )}
        </div>

        {/* Bloques inferiores: Obras recientes y Estado de flota */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-amber-800" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Obras registradas en el sistema
                </h3>
              </div>
              <Link
                href="/obras"
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Ver todas
              </Link>
            </div>

            {cargando ? (
              <p className="text-xs text-stone-400 py-6 text-center">
                Cargando obras desde Supabase...
              </p>
            ) : obrasRecientes.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF9F6] border border-stone-200/75 p-6 text-center space-y-1">
                <p className="text-xs font-semibold text-stone-900">
                  No hay obras registradas todavía
                </p>
                <p className="text-xs text-stone-500">
                  Los registros aparecerán aquí automáticamente al crearlos en Obras.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {obrasRecientes.map((obra) => {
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

          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-stone-900">
                Estado de flota
              </h3>
              <Link
                href="/vehiculos"
                className="text-xs font-medium text-indigo-600 hover:underline"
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
                  Sin vehículos registrados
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
      </div>
    </ModuloShell>
  );
}