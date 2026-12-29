"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { createClient } from "@supabase/supabase-js";
import ModuloShell from "../components/ModuloShell";
import {
  NotebookPen,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Calendar,
  CalendarDays,
  ListTodo,
  Clock,
  Share2,
  Lock,
  Users,
  Bell,
  Send,
  Pencil,
  X,
  Search,
  Building2,
  Truck,
  Link2,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type VisibilidadNota = "privada" | "equipo" | "compartida";
type PrioridadNota = "normal" | "urgente" | "recordatorio";
type PestanaAgenda = "mias" | "compartidas";
type ModoVistaAgenda = "lista" | "calendario";

interface SubtareaAgenda {
  id: string;
  texto: string;
  hecha: boolean;
}

interface AvisoNota {
  id: string;
  mensaje: string;
  enviadoA: string;
  enviadoEn: string;
}

interface NotaPersonal {
  id: string;
  autorId: string;
  autorNombre: string;
  titulo: string;
  contenido: string;
  fechaAgenda: string;
  horaAgenda: string;
  duracionMin: number;
  obraVinculada: string;
  vehiculoVinculado: string;
  operarioVinculado: string;
  subtareas: SubtareaAgenda[];
  prioridad: PrioridadNota;
  visibilidad: VisibilidadNota;
  compartidaCon: string[];
  avisoTexto: string;
  avisosEnviados: AvisoNota[];
  fecha: string;
  completada: boolean;
}

const OPCION_SIN_OBRA = "Sin obra vinculada";
const OPCION_SIN_VEHICULO = "Sin vehículo";
const OPCION_SIN_OPERARIO = "Sin asignar";

const STORAGE_COMPARTIDAS_KEY = "nexus_notas_compartidas_v1";
const STORAGE_PARTES_LOCALES_KEY = "partes_horas_locales_v1";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

function formatearFechaIso(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatearFechaCorta(date: Date): string {
  return date.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function leerCompartidasGlobal(): NotaPersonal[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_COMPARTIDAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NotaPersonal[]) : [];
  } catch {
    return [];
  }
}

function guardarCompartidasGlobal(notas: NotaPersonal[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_COMPARTIDAS_KEY,
      JSON.stringify(notas.slice(0, 140))
    );
  } catch {
    // Ignorar errores de cuota
  }
}

function normalizarNota(
  raw: Record<string, unknown>,
  fallbackAutorId: string,
  hoyIsoFallback: string,
  fechaCortaFallback: string
): NotaPersonal {
  const compRaw = raw.compartidaCon;
  const compartidaCon = Array.isArray(compRaw)
    ? compRaw.map((item) => String(item))
    : [];
  const avisosRaw = raw.avisosEnviados;
  const avisosEnviados = Array.isArray(avisosRaw)
    ? (avisosRaw as AvisoNota[])
    : [];
  const subtareasRaw = raw.subtareas;
  const subtareas = Array.isArray(subtareasRaw)
    ? (subtareasRaw as SubtareaAgenda[])
    : [];

  const visRaw = String(raw.visibilidad ?? "privada");
  const visibilidad: VisibilidadNota =
    visRaw === "equipo" || visRaw === "compartida" ? visRaw : "privada";

  const prioRaw = String(raw.prioridad ?? "normal");
  const prioridad: PrioridadNota =
    prioRaw === "urgente" || prioRaw === "recordatorio" ? prioRaw : "normal";

  return {
    id: String(raw.id ?? "nota-item"),
    autorId: String(raw.autorId ?? fallbackAutorId),
    autorNombre: String(raw.autorNombre ?? "Usuario"),
    titulo: String(raw.titulo ?? "Anotación de agenda"),
    contenido: String(raw.contenido ?? ""),
    fechaAgenda: String(raw.fechaAgenda ?? hoyIsoFallback),
    horaAgenda: String(raw.horaAgenda ?? "09:00"),
    duracionMin: Number(raw.duracionMin) > 0 ? Number(raw.duracionMin) : 60,
    obraVinculada: String(raw.obraVinculada ?? OPCION_SIN_OBRA),
    vehiculoVinculado: String(raw.vehiculoVinculado ?? OPCION_SIN_VEHICULO),
    operarioVinculado: String(raw.operarioVinculado ?? OPCION_SIN_OPERARIO),
    subtareas,
    prioridad,
    visibilidad,
    compartidaCon,
    avisoTexto: String(raw.avisoTexto ?? ""),
    avisosEnviados,
    fecha: String(raw.fecha ?? fechaCortaFallback),
    completada: Boolean(raw.completada),
  };
}

function construirCeldasMes(anio: number, mesIdx0: number) {
  const primerDia = new Date(anio, mesIdx0, 1);
  const offsetLunes = (primerDia.getDay() + 6) % 7;
  const diasEnMes = new Date(anio, mesIdx0 + 1, 0).getDate();
  const celdas: Array<{ iso: string | null; dia: number | null }> = [];

  for (let i = 0; i < offsetLunes; i++) {
    celdas.push({ iso: null, dia: null });
  }
  for (let d = 1; d <= diasEnMes; d++) {
    const iso = `${anio}-${String(mesIdx0 + 1).padStart(2, "0")}-${String(
      d
    ).padStart(2, "0")}`;
    celdas.push({ iso, dia: d });
  }
  while (celdas.length % 7 !== 0) {
    celdas.push({ iso: null, dia: null });
  }
  return celdas;
}

export default function PaginaNotasJefe() {
  const [usuarioId, setUsuarioId] = useState("general");
  const [usuarioNombre, setUsuarioNombre] = useState("Usuario");
  const [claveStorage, setClaveStorage] = useState("nexus_notas_agenda_general");
  const [hoyIso, setHoyIso] = useState<string>("");
  const [fechaCortaHoy, setFechaCortaHoy] = useState<string>("");

  const [obrasConectadas, setObrasConectadas] = useState<string[]>([
    OPCION_SIN_OBRA,
  ]);
  const [vehiculosConectados, setVehiculosConectados] = useState<string[]>([
    OPCION_SIN_VEHICULO,
  ]);
  const [operariosConectados, setOperariosConectados] = useState<string[]>([
    OPCION_SIN_OPERARIO,
  ]);
  const [miembrosEquipo, setMiembrosEquipo] = useState<string[]>([]);

  const [pestana, setPestana] = useState<PestanaAgenda>("mias");
  const [modoVista, setModoVista] = useState<ModoVistaAgenda>("lista");
  const [soloHoy, setSoloHoy] = useState(false);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [fechaCalendarioActiva, setFechaCalendarioActiva] =
    useState<string>("");

  const [mesCalendario, setMesCalendario] = useState({
    anio: 2026,
    mesIdx0: 0,
  });

  const [notas, setNotas] = useState<NotaPersonal[]>([]);
  const [notasCompartidasGlobales, setNotasCompartidasGlobales] = useState<
    NotaPersonal[]
  >([]);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [tituloNota, setTituloNota] = useState("");
  const [contenidoNota, setContenidoNota] = useState("");
  const [fechaAgenda, setFechaAgenda] = useState("");
  const [horaAgenda, setHoraAgenda] = useState("09:00");
  const [duracionMin, setDuracionMin] = useState("60");
  const [obraVinculada, setObraVinculada] = useState(OPCION_SIN_OBRA);
  const [vehiculoVinculado, setVehiculoVinculado] = useState(
    OPCION_SIN_VEHICULO
  );
  const [operarioVinculado, setOperarioVinculado] = useState(
    OPCION_SIN_OPERARIO
  );
  const [subtareasForm, setSubtareasForm] = useState<SubtareaAgenda[]>([]);
  const [nuevaSubtareaTexto, setNuevaSubtareaTexto] = useState("");

  const [prioridad, setPrioridad] = useState<PrioridadNota>("normal");
  const [visibilidad, setVisibilidad] = useState<VisibilidadNota>("privada");
  const [compartidaCon, setCompartidaCon] = useState<string[]>([]);
  const [avisoTexto, setAvisoTexto] = useState("");
  const [enviarAvisoAlGuardar, setEnviarAvisoAlGuardar] = useState(true);

  const [cargado, setCargado] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<string | null>(null);

  const cargarCatalogosSupabase = useCallback(async () => {
    if (!supabase) return;

    const [obrasRes, vehiculosRes, operariosRes, profilesRes] =
      await Promise.allSettled([
        supabase.from("obras").select("*").limit(200),
        supabase.from("vehiculos").select("*").limit(200),
        supabase.from("operarios").select("*").limit(200),
        supabase.from("profiles").select("*").limit(200),
      ]);

    const nombresObras = new Set<string>();
    if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
      for (const row of (obrasRes.value.data ?? []) as Record<
        string,
        unknown
      >[]) {
        const codigo = String(row.codigo || "").trim();
        const nombre = String(row.nombre || row.titulo || "").trim();
        const etiqueta =
          codigo && nombre && !nombre.includes(codigo)
            ? `${codigo} · ${nombre}`
            : nombre || codigo;
        if (etiqueta) nombresObras.add(etiqueta);
      }
    }
    setObrasConectadas([OPCION_SIN_OBRA, ...Array.from(nombresObras)]);

    const nombresVehiculos = new Set<string>();
    if (vehiculosRes.status === "fulfilled" && !vehiculosRes.value.error) {
      for (const row of (vehiculosRes.value.data ?? []) as Record<
        string,
        unknown
      >[]) {
        const matricula = String(row.matricula || "").trim();
        const modelo = String(
          row.nombre || row.tipo || row.modelo || ""
        ).trim();
        const etiqueta = matricula || modelo;
        if (etiqueta) nombresVehiculos.add(etiqueta);
      }
    }
    setVehiculosConectados([
      OPCION_SIN_VEHICULO,
      ...Array.from(nombresVehiculos),
    ]);

    const nombresOperarios = new Set<string>();
    if (operariosRes.status === "fulfilled" && !operariosRes.value.error) {
      for (const row of (operariosRes.value.data ?? []) as Record<
        string,
        unknown
      >[]) {
        const nombre = String(
          row.nombre || row.operario || row.empleado || ""
        ).trim();
        const codigo = String(row.codigo || "").trim();
        const etiqueta =
          nombre && codigo && !nombre.includes(codigo)
            ? `${nombre} (${codigo})`
            : nombre || codigo;
        if (etiqueta) nombresOperarios.add(etiqueta);
      }
    }

    if (profilesRes.status === "fulfilled" && !profilesRes.value.error) {
      for (const row of (profilesRes.value.data ?? []) as Record<
        string,
        unknown
      >[]) {
        const nombre = String(row.nombre || row.email || "").trim();
        const codigo = String(row.codigo || "").trim();
        const etiqueta =
          nombre && codigo && !nombre.includes(codigo)
            ? `${nombre} (${codigo})`
            : nombre || codigo;
        if (etiqueta) nombresOperarios.add(etiqueta);
      }
    }

    const listaPersonas = Array.from(nombresOperarios);
    setOperariosConectados([OPCION_SIN_OPERARIO, ...listaPersonas]);
    setMiembrosEquipo(listaPersonas);
  }, []);

  useEffect(() => {
    const ahora = new Date();
    const isoActual = formatearFechaIso(ahora);
    const cortaActual = formatearFechaCorta(ahora);
    setHoyIso(isoActual);
    setFechaCortaHoy(cortaActual);
    setFechaAgenda(isoActual);
    setFechaCalendarioActiva(isoActual);
    setMesCalendario({
      anio: ahora.getFullYear(),
      mesIdx0: ahora.getMonth(),
    });
    void cargarCatalogosSupabase();
  }, [cargarCatalogosSupabase]);

  useEffect(() => {
    let activo = true;
    const ahoraRef = new Date();
    const isoRef = formatearFechaIso(ahoraRef);
    const cortaRef = formatearFechaCorta(ahoraRef);

    async function iniciarAgenda() {
      let idActual = "general";
      let nombreActual = "Usuario";

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (user?.id) {
          idActual = user.id;
          nombreActual =
            String(
              user.user_metadata?.full_name || user.email || "Usuario"
            ).trim() || "Usuario";
        }
      }

      if (!activo) return;
      const clave = `nexus_notas_agenda_${idActual}`;
      setUsuarioId(idActual);
      setUsuarioNombre(nombreActual);
      setClaveStorage(clave);

      const globales = leerCompartidasGlobal().map((n) =>
        normalizarNota(
          n as unknown as Record<string, unknown>,
          idActual,
          isoRef,
          cortaRef
        )
      );
      setNotasCompartidasGlobales(globales);

      try {
        const guardadas = window.localStorage.getItem(clave);
        if (guardadas) {
          const parsed = JSON.parse(guardadas);
          if (Array.isArray(parsed)) {
            setNotas(
              parsed.map((item) =>
                normalizarNota(
                  (item ?? {}) as Record<string, unknown>,
                  idActual,
                  isoRef,
                  cortaRef
                )
              )
            );
          }
        }
      } catch {
        // Ignorar errores de lectura local
      }

      if (activo) {
        setCargado(true);
      }
    }

    void iniciarAgenda();
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    if (!cargado) return;
    try {
      window.localStorage.setItem(claveStorage, JSON.stringify(notas));
    } catch {
      // Ignorar errores de escritura local
    }

    setNotasCompartidasGlobales((prevGlobal) => {
      const sinMias = prevGlobal.filter((n) => n.autorId !== usuarioId);
      const misCompartibles = notas.filter(
        (n) => n.visibilidad === "equipo" || n.visibilidad === "compartida"
      );
      const combinadas = [...misCompartibles, ...sinMias];
      guardarCompartidasGlobal(combinadas);
      return combinadas;
    });
  }, [notas, claveStorage, cargado, usuarioId]);

  function alternarDestinatario(miembro: string) {
    setCompartidaCon((prev) =>
      prev.includes(miembro)
        ? prev.filter((m) => m !== miembro)
        : [...prev, miembro]
    );
  }

  function agregarSubtareaForm() {
    const limpio = nuevaSubtareaTexto.trim();
    if (!limpio) return;
    setSubtareasForm((prev) => [
      ...prev,
      {
        id: `sub-${prev.length}-${limpio.slice(0, 8)}`,
        texto: limpio,
        hecha: false,
      },
    ]);
    setNuevaSubtareaTexto("");
  }

  function limpiarFormulario() {
    setEditandoId(null);
    setTituloNota("");
    setContenidoNota("");
    setHoraAgenda("09:00");
    setDuracionMin("60");
    setObraVinculada(OPCION_SIN_OBRA);
    setVehiculoVinculado(OPCION_SIN_VEHICULO);
    setOperarioVinculado(OPCION_SIN_OPERARIO);
    setSubtareasForm([]);
    setNuevaSubtareaTexto("");
    setPrioridad("normal");
    setVisibilidad("privada");
    setCompartidaCon([]);
    setAvisoTexto("");
  }

  function cargarNotaParaEditar(nota: NotaPersonal) {
    setEditandoId(nota.id);
    setTituloNota(nota.titulo);
    setContenidoNota(nota.contenido);
    setFechaAgenda(nota.fechaAgenda);
    setHoraAgenda(nota.horaAgenda);
    setDuracionMin(String(nota.duracionMin || 60));
    setObraVinculada(nota.obraVinculada || OPCION_SIN_OBRA);
    setVehiculoVinculado(nota.vehiculoVinculado || OPCION_SIN_VEHICULO);
    setOperarioVinculado(nota.operarioVinculado || OPCION_SIN_OPERARIO);
    setSubtareasForm(nota.subtareas || []);
    setPrioridad(nota.prioridad);
    setVisibilidad(nota.visibilidad);
    setCompartidaCon(nota.compartidaCon || []);
    setAvisoTexto(nota.avisoTexto || "");
    setPestana("mias");
  }

  function importarDesdePartesYModulos() {
    if (typeof window === "undefined") return;
    const importadas: NotaPersonal[] = [];
    const fechaReferencia = hoyIso || formatearFechaIso(new Date());
    const cortaReferencia = fechaCortaHoy || formatearFechaCorta(new Date());

    try {
      const rawPartes = window.localStorage.getItem(STORAGE_PARTES_LOCALES_KEY);
      if (rawPartes) {
        const parsed = JSON.parse(rawPartes);
        if (Array.isArray(parsed)) {
          parsed.slice(0, 10).forEach((p, idx) => {
            const rec = p as Record<string, unknown>;
            const empleado = String(
              rec.operario || rec.empleado || ""
            ).trim();
            const obra = String(rec.obra || OPCION_SIN_OBRA).trim();
            const extra = Number(rec.horas_extra || 0);
            const fecha = String(rec.fecha || fechaReferencia).slice(0, 10);
            if (!empleado) return;
            const yaExiste = notas.some((n) =>
              n.titulo.includes(`Parte ${empleado} (${fecha})`)
            );
            if (!yaExiste) {
              importadas.push({
                id: `imp-parte-${fecha}-${empleado}-${idx}`,
                autorId: usuarioId,
                autorNombre: usuarioNombre,
                titulo: `Revisar parte ${empleado} (${fecha})`,
                contenido: `Horas: ${Number(rec.horas || 0)}h · Extra: ${extra}h${
                  rec.pausas_salidas
                    ? ` · Pausas: ${String(rec.pausas_salidas)}`
                    : ""
                }`,
                fechaAgenda: fecha,
                horaAgenda: "18:00",
                duracionMin: 30,
                obraVinculada: obrasConectadas.includes(obra)
                  ? obra
                  : OPCION_SIN_OBRA,
                vehiculoVinculado: OPCION_SIN_VEHICULO,
                operarioVinculado: operariosConectados.includes(empleado)
                  ? empleado
                  : OPCION_SIN_OPERARIO,
                subtareas: [],
                prioridad: extra > 0 ? "urgente" : "recordatorio",
                visibilidad: "privada",
                compartidaCon: [],
                avisoTexto: "",
                avisosEnviados: [],
                fecha: cortaReferencia,
                completada: false,
              });
            }
          });
        }
      }
    } catch {
      // Ignorar errores de lectura
    }

    if (importadas.length === 0) {
      setMensajeEstado(
        "No hay partes adicionales pendientes de importar desde los módulos conectados."
      );
      return;
    }

    setNotas((prev) => [...importadas, ...prev]);
    setMensajeEstado(
      `Se añadieron ${importadas.length} entrada(s) conectadas desde Partes.`
    );
  }

  function agregarNota(e: React.FormEvent) {
    e.preventDefault();
    const tituloLimpio = tituloNota.trim();
    const contenidoLimpio = contenidoNota.trim();
    const avisoLimpio = avisoTexto.trim();
    const fechaFinal = fechaAgenda || hoyIso || formatearFechaIso(new Date());
    const cortaFinal = fechaCortaHoy || formatearFechaCorta(new Date());

    if (!tituloLimpio && !contenidoLimpio) return;

    const horaEnvio = new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const destinosAviso =
      visibilidad === "equipo"
        ? "Todo el equipo"
        : compartidaCon.length > 0
        ? compartidaCon.join(", ")
        : "Equipo / Selección";

    const nuevoAviso: AvisoNota | null =
      (visibilidad === "equipo" || visibilidad === "compartida") &&
      enviarAvisoAlGuardar &&
      (avisoLimpio || tituloLimpio)
        ? {
            id: `av-${fechaFinal}-${horaEnvio}-${tituloLimpio.slice(0, 8)}`,
            mensaje:
              avisoLimpio || `Aviso de agenda: ${tituloLimpio || "Nueva nota"}`,
            enviadoA: destinosAviso,
            enviadoEn: horaEnvio,
          }
        : null;

    const durNum = Number(duracionMin) > 0 ? Number(duracionMin) : 60;

    if (editandoId) {
      setNotas((prev) =>
        prev.map((n) => {
          if (n.id !== editandoId) return n;
          return {
            ...n,
            titulo: tituloLimpio || "Anotación de agenda",
            contenido: contenidoLimpio,
            fechaAgenda: fechaFinal,
            horaAgenda,
            duracionMin: durNum,
            obraVinculada,
            vehiculoVinculado,
            operarioVinculado,
            subtareas: subtareasForm,
            prioridad,
            visibilidad,
            compartidaCon: visibilidad === "compartida" ? compartidaCon : [],
            avisoTexto: avisoLimpio,
            avisosEnviados: nuevoAviso
              ? [nuevoAviso, ...(n.avisosEnviados || [])]
              : n.avisosEnviados || [],
          };
        })
      );
      setMensajeEstado("Entrada de agenda actualizada.");
      limpiarFormulario();
      return;
    }

    const nuevaNota: NotaPersonal = {
      id: `nota-${fechaFinal}-${horaAgenda.replace(":", "")}-${
        notas.length + 1
      }`,
      autorId: usuarioId,
      autorNombre: usuarioNombre,
      titulo: tituloLimpio || "Anotación de agenda",
      contenido: contenidoLimpio,
      fechaAgenda: fechaFinal,
      horaAgenda,
      duracionMin: durNum,
      obraVinculada,
      vehiculoVinculado,
      operarioVinculado,
      subtareas: subtareasForm,
      prioridad,
      visibilidad,
      compartidaCon: visibilidad === "compartida" ? compartidaCon : [],
      avisoTexto: avisoLimpio,
      avisosEnviados: nuevoAviso ? [nuevoAviso] : [],
      fecha: cortaFinal,
      completada: false,
    };

    setNotas((prev) => [nuevaNota, ...prev]);
    setMensajeEstado(
      nuevoAviso
        ? `Guardado en agenda y aviso enviado a ${destinosAviso}.`
        : "Guardado en tu agenda."
    );
    limpiarFormulario();
  }

  function alternarSubtarea(notaId: string, subId: string) {
    setNotas((prev) =>
      prev.map((n) => {
        if (n.id !== notaId) return n;
        return {
          ...n,
          subtareas: (n.subtareas || []).map((s) =>
            s.id === subId ? { ...s, hecha: !s.hecha } : s
          ),
        };
      })
    );
  }

  function mandarAvisoDirecto(
    nota: NotaPersonal,
    canal: "interno" | "whatsapp" | "correo"
  ) {
    const textoBase =
      nota.avisoTexto.trim() ||
      `Aviso de agenda (${nota.fechaAgenda} ${nota.horaAgenda}): ${nota.titulo}${
        nota.obraVinculada !== OPCION_SIN_OBRA
          ? ` · ${nota.obraVinculada}`
          : ""
      }${nota.contenido ? ` — ${nota.contenido}` : ""}`;

    if (canal === "whatsapp") {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(textoBase)}`,
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }

    if (canal === "correo") {
      window.location.href = `mailto:?subject=${encodeURIComponent(
        `Aviso agenda: ${nota.titulo}`
      )}&body=${encodeURIComponent(textoBase)}`;
      return;
    }

    const horaEnvio = new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const destinos =
      nota.visibilidad === "equipo"
        ? "Todo el equipo"
        : nota.compartidaCon.length > 0
        ? nota.compartidaCon.join(", ")
        : "Equipo";

    const evento: AvisoNota = {
      id: `av-${nota.id}-${horaEnvio}`,
      mensaje: textoBase,
      enviadoA: destinos,
      enviadoEn: horaEnvio,
    };

    setNotas((prev) =>
      prev.map((n) =>
        n.id === nota.id
          ? { ...n, avisosEnviados: [evento, ...(n.avisosEnviados || [])] }
          : n
      )
    );
    setNotasCompartidasGlobales((prev) => {
      const next = prev.map((n) =>
        n.id === nota.id
          ? { ...n, avisosEnviados: [evento, ...(n.avisosEnviados || [])] }
          : n
      );
      guardarCompartidasGlobal(next);
      return next;
    });
    setMensajeEstado(`Aviso enviado a ${destinos}.`);
  }

  function alternarCompletada(id: string) {
    setNotas((prev) =>
      prev.map((nota) =>
        nota.id === id ? { ...nota, completada: !nota.completada } : nota
      )
    );
  }

  function eliminarNota(id: string) {
    setNotas((prev) => prev.filter((nota) => nota.id !== id));
    if (editandoId === id) {
      limpiarFormulario();
    }
  }

  const notasCompartidasVisibles = useMemo(() => {
    return notasCompartidasGlobales.filter((n) => {
      if (n.autorId === usuarioId) return true;
      if (n.visibilidad === "equipo") return true;
      if (n.visibilidad === "compartida") {
        return (
          n.compartidaCon.length === 0 ||
          n.compartidaCon.some((c) =>
            c.toLowerCase().includes(usuarioNombre.toLowerCase())
          )
        );
      }
      return false;
    });
  }, [notasCompartidasGlobales, usuarioId, usuarioNombre]);

  const fuenteActual = pestana === "mias" ? notas : notasCompartidasVisibles;

  const notasMostradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return [...fuenteActual]
      .filter((n) => {
        if (soloHoy && hoyIso && n.fechaAgenda !== hoyIso) return false;
        if (soloPendientes && n.completada) return false;
        if (!q) return true;
        return (
          n.titulo.toLowerCase().includes(q) ||
          n.contenido.toLowerCase().includes(q) ||
          n.obraVinculada.toLowerCase().includes(q) ||
          n.vehiculoVinculado.toLowerCase().includes(q) ||
          n.operarioVinculado.toLowerCase().includes(q) ||
          n.autorNombre.toLowerCase().includes(q) ||
          n.compartidaCon.join(" ").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const keyA = `${a.fechaAgenda || "9999-99-99"} ${
          a.horaAgenda || "99:99"
        }`;
        const keyB = `${b.fechaAgenda || "9999-99-99"} ${
          b.horaAgenda || "99:99"
        }`;
        return keyA.localeCompare(keyB);
      });
  }, [fuenteActual, soloHoy, soloPendientes, busqueda, hoyIso]);

  const notasPorFecha = useMemo(() => {
    const mapa = new Map<string, NotaPersonal[]>();
    for (const n of fuenteActual) {
      const clave = n.fechaAgenda || hoyIso;
      if (!clave) continue;
      const lista = mapa.get(clave) || [];
      lista.push(n);
      mapa.set(clave, lista);
    }
    return mapa;
  }, [fuenteActual, hoyIso]);

  const celdasCalendario = useMemo(
    () => construirCeldasMes(mesCalendario.anio, mesCalendario.mesIdx0),
    [mesCalendario]
  );

  const etiquetaMesCalendario = useMemo(() => {
    return new Date(
      mesCalendario.anio,
      mesCalendario.mesIdx0,
      1
    ).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  }, [mesCalendario]);

  const notasDiaSeleccionadoCalendario = useMemo(() => {
    return (notasPorFecha.get(fechaCalendarioActiva) || []).sort((a, b) =>
      (a.horaAgenda || "99:99").localeCompare(b.horaAgenda || "99:99")
    );
  }, [notasPorFecha, fechaCalendarioActiva]);

  const totalAvisosRecibidos = useMemo(() => {
    return notasCompartidasVisibles.reduce(
      (acc, n) => acc + (n.avisosEnviados?.length || 0),
      0
    );
  }, [notasCompartidasVisibles]);

  return (
    <ModuloShell
      titulo="Notas y agenda personal"
      descripcion="Agenda literal por usuario con calendario, subtareas, conexión con obras/vehículos/partes y envío de avisos."
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-stone-800 space-y-5`}
      >
        {mensajeEstado && (
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 text-xs font-medium">
            <span>{mensajeEstado}</span>
            <button
              type="button"
              onClick={() => setMensajeEstado(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={agregarNota}
            className="lg:col-span-5 bg-white/95 border border-stone-200/75 rounded-[28px] p-5 sm:p-6 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900">
                  <NotebookPen className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-stone-900">
                    {editandoId ? "Editar entrada" : "Nueva entrada en agenda"}
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Agenda de {usuarioNombre}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={importarDesdePartesYModulos}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/70 px-2.5 py-1 rounded-full cursor-pointer"
                  title="Traer revisiones desde Partes"
                >
                  <Link2 className="w-3 h-3" />
                  <span>Conectar partes</span>
                </button>
                {editandoId && (
                  <button
                    type="button"
                    onClick={limpiarFormulario}
                    className="text-[11px] text-stone-500 hover:text-stone-900 px-2.5 py-1 rounded-full bg-[#FAF9F6] border border-stone-200/80 cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">
                Título / cita / tarea de agenda
              </label>
              <input
                type="text"
                value={tituloNota}
                onChange={(e) => setTituloNota(e.target.value)}
                placeholder="Título o tarea"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Fecha
                </label>
                <input
                  type="date"
                  value={fechaAgenda}
                  onChange={(e) => setFechaAgenda(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Hora
                </label>
                <input
                  type="time"
                  value={horaAgenda}
                  onChange={(e) => setHoraAgenda(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Duración (min)
                </label>
                <input
                  type="number"
                  step="15"
                  min="15"
                  value={duracionMin}
                  onChange={(e) => setDuracionMin(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Prioridad
                </label>
                <select
                  value={prioridad}
                  onChange={(e) => setPrioridad(e.target.value as PrioridadNota)}
                  className="w-full px-3 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                >
                  <option value="normal">Normal</option>
                  <option value="urgente">Urgente</option>
                  <option value="recordatorio">Recordatorio</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Vincular a Obra
                </label>
                <select
                  value={obraVinculada}
                  onChange={(e) => setObraVinculada(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                >
                  {obrasConectadas.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Vehículo / máquina
                </label>
                <select
                  value={vehiculoVinculado}
                  onChange={(e) => setVehiculoVinculado(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                >
                  {vehiculosConectados.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-stone-500">
                  Operario / responsable
                </label>
                <select
                  value={operarioVinculado}
                  onChange={(e) => setOperarioVinculado(e.target.value)}
                  className="w-full px-3 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-stone-900"
                >
                  {operariosConectados.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-700">
                Detalle / notas de agenda
              </label>
              <textarea
                rows={2}
                value={contenidoNota}
                onChange={(e) => setContenidoNota(e.target.value)}
                placeholder="Apuntes de agenda..."
                className="w-full px-3.5 py-2 rounded-2xl border border-stone-200/80 bg-[#FAF9F6] text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-3 space-y-2 text-xs">
              <span className="font-semibold text-stone-800 block">
                Checklist de pasos
              </span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={nuevaSubtareaTexto}
                  onChange={(e) => setNuevaSubtareaTexto(e.target.value)}
                  placeholder="Añadir paso..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs text-stone-900"
                />
                <button
                  type="button"
                  onClick={agregarSubtareaForm}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200/80 text-[11px] font-medium text-stone-800 cursor-pointer"
                >
                  Añadir
                </button>
              </div>
              {subtareasForm.length > 0 && (
                <ul className="space-y-1">
                  {subtareasForm.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1 rounded-xl border border-stone-200/60"
                    >
                      <span className="text-stone-700">{s.texto}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSubtareasForm((prev) =>
                            prev.filter((item) => item.id !== s.id)
                          )
                        }
                        className="text-stone-400 hover:text-rose-700 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-[#FAF9F6] border border-stone-200/75 rounded-2xl p-3.5 space-y-3 text-xs">
              <span className="font-semibold text-stone-800 inline-flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-indigo-600" />
                Visibilidad y avisos
              </span>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "privada", label: "Solo yo", icon: Lock },
                    { id: "equipo", label: "Equipo", icon: Users },
                    { id: "compartida", label: "Personas", icon: Share2 },
                  ] as const
                ).map((op) => {
                  const Icono = op.icon;
                  const activa = visibilidad === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setVisibilidad(op.id)}
                      className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                        activa
                          ? "bg-stone-900 text-white border-stone-900"
                          : "bg-white text-stone-700 border-stone-200/80 hover:bg-stone-100"
                      }`}
                    >
                      <Icono className="w-3 h-3 shrink-0" />
                      <span>{op.label}</span>
                    </button>
                  );
                })}
              </div>

              {visibilidad === "compartida" && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] text-stone-500 block">
                    Compartir con:
                  </span>
                  {miembrosEquipo.length === 0 ? (
                    <p className="text-[11px] text-stone-400">
                      0 personas cargadas desde el directorio/perfiles.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {miembrosEquipo.map((miembro) => {
                        const marcada = compartidaCon.includes(miembro);
                        return (
                          <button
                            key={miembro}
                            type="button"
                            onClick={() => alternarDestinatario(miembro)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                              marcada
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white text-stone-700 border-stone-200/80 hover:bg-stone-100"
                            }`}
                          >
                            {miembro}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {(visibilidad === "equipo" || visibilidad === "compartida") && (
                <div className="space-y-2 pt-2 border-t border-stone-200/70">
                  <label className="text-[11px] font-medium text-stone-700 inline-flex items-center gap-1">
                    <Bell className="w-3.5 h-3.5 text-amber-700" />
                    <span>Mensaje de aviso</span>
                  </label>
                  <input
                    type="text"
                    value={avisoTexto}
                    onChange={(e) => setAvisoTexto(e.target.value)}
                    placeholder="Escribe un aviso..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200/80 text-xs text-stone-900"
                  />
                  <label className="inline-flex items-center gap-2 text-[11px] text-stone-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enviarAvisoAlGuardar}
                      onChange={(e) => setEnviarAvisoAlGuardar(e.target.checked)}
                    />
                    <span>Enviar aviso al guardar</span>
                  </label>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {editandoId ? "Guardar cambios" : "Añadir a la agenda"}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setPestana("mias")}
                    className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      pestana === "mias"
                        ? "bg-stone-900 text-white"
                        : "bg-[#FAF9F6] text-stone-600 border border-stone-200/80 hover:bg-stone-100"
                    }`}
                  >
                    Mi agenda ({notas.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPestana("compartidas")}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      pestana === "compartidas"
                        ? "bg-stone-900 text-white"
                        : "bg-[#FAF9F6] text-stone-600 border border-stone-200/80 hover:bg-stone-100"
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>
                      Compartidas y avisos ({notasCompartidasVisibles.length} ·{" "}
                      {totalAvisosRecibidos} avisos)
                    </span>
                  </button>
                </div>

                <div className="inline-flex items-center bg-[#FAF9F6] p-1 rounded-full border border-stone-200/80 text-[11px] self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setModoVista("lista")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-medium cursor-pointer ${
                      modoVista === "lista"
                        ? "bg-stone-900 text-white"
                        : "text-stone-600"
                    }`}
                  >
                    <ListTodo className="w-3 h-3" />
                    <span>Agenda</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoVista("calendario")}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-medium cursor-pointer ${
                      modoVista === "calendario"
                        ? "bg-stone-900 text-white"
                        : "text-stone-600"
                    }`}
                  >
                    <CalendarDays className="w-3 h-3" />
                    <span>Calendario</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por título, obra, vehículo, persona o aviso..."
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSoloHoy((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                      soloHoy
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-[#FAF9F6] border-stone-200/80 text-stone-600"
                    }`}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoloPendientes((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                      soloPendientes
                        ? "bg-amber-100 border-amber-300 text-amber-950"
                        : "bg-[#FAF9F6] border-stone-200/80 text-stone-600"
                    }`}
                  >
                    Pendientes
                  </button>
                </div>
              </div>
            </div>

            {modoVista === "calendario" && (
              <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-stone-900 capitalize">
                    {etiquetaMesCalendario}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setMesCalendario((prev) => {
                          const d = new Date(prev.anio, prev.mesIdx0 - 1, 1);
                          return { anio: d.getFullYear(), mesIdx0: d.getMonth() };
                        })
                      }
                      className="p-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const h = new Date();
                        const isoH = formatearFechaIso(h);
                        setMesCalendario({
                          anio: h.getFullYear(),
                          mesIdx0: h.getMonth(),
                        });
                        setFechaCalendarioActiva(isoH);
                      }}
                      className="px-3 py-1 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-[11px] font-medium text-stone-700 cursor-pointer"
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMesCalendario((prev) => {
                          const d = new Date(prev.anio, prev.mesIdx0 + 1, 1);
                          return { anio: d.getFullYear(), mesIdx0: d.getMonth() };
                        })
                      }
                      className="p-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-stone-400">
                  {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-xs">
                  {celdasCalendario.map((c, idx) => {
                    if (!c.iso || !c.dia) {
                      return <div key={`empty-${idx}`} className="h-12" />;
                    }
                    const itemsDia = notasPorFecha.get(c.iso) || [];
                    const esSeleccionado = fechaCalendarioActiva === c.iso;
                    const esHoy = hoyIso && c.iso === hoyIso;
                    return (
                      <button
                        key={c.iso}
                        type="button"
                        onClick={() => {
                          setFechaCalendarioActiva(c.iso!);
                          setFechaAgenda(c.iso!);
                        }}
                        className={`h-14 rounded-2xl border p-1.5 flex flex-col items-start justify-between transition-colors cursor-pointer ${
                          esSeleccionado
                            ? "bg-stone-900 text-white border-stone-900"
                            : esHoy
                            ? "bg-indigo-50/70 text-stone-900 border-indigo-200"
                            : "bg-[#FAF9F6] text-stone-800 border-stone-200/70 hover:bg-white"
                        }`}
                      >
                        <span className="text-[11px] font-semibold">{c.dia}</span>
                        {itemsDia.length > 0 && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                              esSeleccionado
                                ? "bg-white/20 text-white"
                                : "bg-amber-100 text-amber-950"
                            }`}
                          >
                            {itemsDia.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-stone-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">
                      Agenda del {fechaCalendarioActiva || "—"} (
                      {notasDiaSeleccionadoCalendario.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (fechaCalendarioActiva) {
                          setFechaAgenda(fechaCalendarioActiva);
                        }
                        setModoVista("lista");
                      }}
                      className="text-[11px] font-medium text-indigo-700 hover:underline cursor-pointer"
                    >
                      Ver en lista
                    </button>
                  </div>
                  {notasDiaSeleccionadoCalendario.length === 0 ? (
                    <p className="text-xs text-stone-400">
                      Sin entradas programadas este día.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {notasDiaSeleccionadoCalendario.map((n) => (
                        <div
                          key={n.id}
                          className="flex items-center justify-between gap-2 bg-[#FAF9F6] px-3 py-2 rounded-2xl border border-stone-200/70 text-xs"
                        >
                          <span>
                            <strong>{n.horaAgenda}</strong> · {n.titulo}
                          </span>
                          <span className="text-[11px] text-stone-500">
                            {n.obraVinculada !== OPCION_SIN_OBRA
                              ? n.obraVinculada
                              : n.autorNombre}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {modoVista === "lista" && (
              <>
                {notasMostradas.length === 0 ? (
                  <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-10 text-center space-y-1">
                    <p className="text-sm font-semibold text-stone-900">
                      {pestana === "mias"
                        ? "Aún no tienes entradas en tu agenda"
                        : "No hay notas compartidas ni avisos con este filtro"}
                    </p>
                    <p className="text-xs text-stone-400">
                      Crea una cita o tarea a la izquierda, conecta con partes/obras o comparte con el equipo.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notasMostradas.map((nota) => {
                      const esPropia = nota.autorId === usuarioId;
                      const badgePrioridad =
                        nota.prioridad === "urgente"
                          ? "bg-rose-50 text-rose-800 border-rose-200/80"
                          : nota.prioridad === "recordatorio"
                          ? "bg-amber-50 text-amber-900 border-amber-200/80"
                          : "bg-[#FAF9F6] text-stone-600 border-stone-200/80";

                      return (
                        <div
                          key={nota.id}
                          className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 sm:p-5 space-y-3 hover:bg-[#FAF9F6] transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {esPropia ? (
                                <button
                                  type="button"
                                  onClick={() => alternarCompletada(nota.id)}
                                  className="mt-0.5 text-amber-800 hover:text-stone-950 cursor-pointer shrink-0"
                                  aria-label="Marcar entrada"
                                >
                                  {nota.completada ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                                  ) : (
                                    <Circle className="w-4 h-4" />
                                  )}
                                </button>
                              ) : (
                                <Users className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                              )}

                              <div className="min-w-0 space-y-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3
                                    className={`text-xs sm:text-sm font-semibold ${
                                      nota.completada
                                        ? "line-through text-stone-400"
                                        : "text-stone-900"
                                    }`}
                                  >
                                    {nota.titulo}
                                  </h3>

                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border capitalize ${badgePrioridad}`}
                                  >
                                    {nota.prioridad}
                                  </span>

                                  {nota.visibilidad !== "privada" && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 text-indigo-800 border border-indigo-200/70">
                                      {nota.visibilidad === "equipo"
                                        ? "Visible equipo"
                                        : `Compartida (${nota.compartidaCon.length})`}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3 text-[11px] text-stone-500 flex-wrap">
                                  {nota.fechaAgenda && (
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="w-3 h-3 text-stone-400" />
                                      {nota.fechaAgenda}
                                    </span>
                                  )}
                                  {nota.horaAgenda && (
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-stone-400" />
                                      {nota.horaAgenda} ({nota.duracionMin} min)
                                    </span>
                                  )}
                                  <span>De: {nota.autorNombre}</span>
                                </div>

                                {(nota.obraVinculada !== OPCION_SIN_OBRA ||
                                  nota.vehiculoVinculado !==
                                    OPCION_SIN_VEHICULO ||
                                  nota.operarioVinculado !==
                                    OPCION_SIN_OPERARIO) && (
                                  <div className="flex items-center gap-2 flex-wrap text-[11px]">
                                    {nota.obraVinculada !== OPCION_SIN_OBRA && (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700">
                                        <Building2 className="w-3 h-3 text-stone-400" />
                                        {nota.obraVinculada}
                                      </span>
                                    )}
                                    {nota.vehiculoVinculado !==
                                      OPCION_SIN_VEHICULO && (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700">
                                        <Truck className="w-3 h-3 text-stone-400" />
                                        {nota.vehiculoVinculado}
                                      </span>
                                    )}
                                    {nota.operarioVinculado !==
                                      OPCION_SIN_OPERARIO && (
                                      <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-600">
                                        {nota.operarioVinculado}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {nota.contenido && (
                                  <p
                                    className={`text-xs leading-relaxed whitespace-pre-line ${
                                      nota.completada
                                        ? "text-stone-400"
                                        : "text-stone-600"
                                    }`}
                                  >
                                    {nota.contenido}
                                  </p>
                                )}

                                {nota.subtareas && nota.subtareas.length > 0 && (
                                  <ul className="space-y-1 pt-1">
                                    {nota.subtareas.map((st) => (
                                      <li key={st.id} className="text-[11px]">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            esPropia &&
                                            alternarSubtarea(nota.id, st.id)
                                          }
                                          className={`inline-flex items-center gap-1.5 text-left ${
                                            esPropia ? "cursor-pointer" : ""
                                          }`}
                                        >
                                          <span
                                            className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                              st.hecha
                                                ? "bg-emerald-600 border-emerald-600 text-white"
                                                : "bg-white border-stone-300"
                                            }`}
                                          >
                                            {st.hecha && (
                                              <Check className="w-2.5 h-2.5" />
                                            )}
                                          </span>
                                          <span
                                            className={
                                              st.hecha
                                                ? "line-through text-stone-400"
                                                : "text-stone-700"
                                            }
                                          >
                                            {st.texto}
                                          </span>
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}

                                {nota.compartidaCon.length > 0 && (
                                  <p className="text-[11px] text-stone-500">
                                    Compartida con:{" "}
                                    <strong className="text-stone-700">
                                      {nota.compartidaCon.join(", ")}
                                    </strong>
                                  </p>
                                )}

                                {nota.avisosEnviados &&
                                  nota.avisosEnviados.length > 0 && (
                                    <div className="pt-1 space-y-1">
                                      {nota.avisosEnviados
                                        .slice(0, 2)
                                        .map((av) => (
                                          <div
                                            key={av.id}
                                            className="text-[11px] bg-amber-50/90 text-amber-950 border border-amber-200/70 rounded-2xl px-3 py-1.5 flex items-center justify-between gap-2"
                                          >
                                            <span>
                                              <strong>
                                                Aviso ({av.enviadoA}):
                                              </strong>{" "}
                                              {av.mensaje}
                                            </span>
                                            <span className="text-[10px] text-amber-800 shrink-0">
                                              {av.enviadoEn}
                                            </span>
                                          </div>
                                        ))}
                                    </div>
                                  )}
                              </div>
                            </div>

                            {esPropia && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => cargarNotaParaEditar(nota)}
                                  className="p-1.5 rounded-full text-stone-400 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
                                  aria-label="Editar entrada"
                                  title="Editar"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => eliminarNota(nota.id)}
                                  className="p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                  aria-label="Eliminar entrada"
                                  title="Eliminar"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>

                          {esPropia && nota.visibilidad !== "privada" && (
                            <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2 flex-wrap text-[11px]">
                              <span className="text-stone-400">
                                Mandar aviso:
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    mandarAvisoDirecto(nota, "interno")
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200/70 font-medium cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>Aviso interno</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mandarAvisoDirecto(nota, "whatsapp")
                                  }
                                  className="px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/70 font-medium cursor-pointer"
                                >
                                  WhatsApp
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mandarAvisoDirecto(nota, "correo")
                                  }
                                  className="px-3 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/70 font-medium cursor-pointer"
                                >
                                  Correo
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </ModuloShell>
  );
}