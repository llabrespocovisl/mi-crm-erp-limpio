"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Clock,
  Plus,
  Search,
  Calendar,
  Coffee,
  Sparkles,
  X,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Users,
  Camera,
  FileImage,
  Eye,
  Download,
  ChevronDown,
  ChevronUp,
  Database,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";
type VistaPartes = "diario" | "mensual";

interface ParteHoras {
  id: string;
  operario?: string | null;
  empleado?: string | null;
  obra?: string | null;
  fecha?: string | null;
  created_at?: string | null;
  horas?: number | string | null;
  horas_extra?: number | string | null;
  pausas_salidas?: string | null;
  tarea?: string | null;
  descripcion?: string | null;
  notas?: string | null;
  foto_parte?: string | null;
  nombre_archivo_foto?: string | null;
}

const STORAGE_PARTES_KEY = "partes_horas_locales_v1";
const STORAGE_AVISOS_ERROR_KEY = "avisos_error_partes_v1";

const SQL_TABLA_PARTES = `create table if not exists public.partes (
  id uuid primary key default gen_random_uuid(),
  operario text not null,
  empleado text,
  fecha date not null default current_date,
  obra text,
  tarea text,
  descripcion text,
  horas numeric(6,2) not null default 8,
  horas_extra numeric(6,2) not null default 0,
  pausas_salidas text,
  notas text,
  nombre_archivo_foto text,
  created_at timestamptz not null default now()
);`;

const EMPLEADOS_SUGERIDOS = [
  "MONICA HEREDIA CORTES",
  "NOELIA CONTRERAS CARRION",
  "ANTONIO RAMIS NADAL",
  "PEDRO CANTERO MEDINA",
  "JEAN GBAYORO",
  "JOAN DIDAD ORELL MORENO",
  "JUNIOR",
  "MARCELL",
  "MARCK",
  "BARTOLOME DIEGOPONCE GARCIA",
  "JUAN DAVID LEON ZAMBRANO",
];

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function aNumero(valor: number | string | null | undefined): number {
  if (valor === null || valor === undefined || valor === "") return 0;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const num = Number(String(valor).replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(num) ? num : 0;
}

function formatearHorasCorta(valor: number): string {
  return `${valor.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} h`;
}

function extraerClaveMes(parte: ParteHoras): string {
  const raw = parte.fecha || parte.created_at || "";
  const match = String(raw).match(/^(\d{4}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  return "2026-12";
}

function formatearFechaParte(parte: ParteHoras): string | null {
  const raw = parte.fecha || parte.created_at;
  if (!raw) return null;
  const isoMatch = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function leerPartesLocales(): ParteHoras[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_PARTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ParteHoras[]) : [];
  } catch {
    return [];
  }
}

function guardarPartesLocales(lista: ParteHoras[]) {
  if (typeof window === "undefined") return;
  try {
    const recortada = lista.slice(0, 40);
    window.localStorage.setItem(STORAGE_PARTES_KEY, JSON.stringify(recortada));
  } catch {
    try {
      const sinFotoPesada = lista.slice(0, 40).map((item) => ({
        ...item,
        foto_parte:
          item.foto_parte && item.foto_parte.length > 250000
            ? null
            : item.foto_parte,
      }));
      window.localStorage.setItem(
        STORAGE_PARTES_KEY,
        JSON.stringify(sinFotoPesada)
      );
    } catch {
      // Ignorar
    }
  }
}

function guardarAvisoErrorLocal(payload: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_AVISOS_ERROR_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
    const next = [payload, ...(Array.isArray(prev) ? prev : [])].slice(0, 60);
    window.localStorage.setItem(STORAGE_AVISOS_ERROR_KEY, JSON.stringify(next));
  } catch {
    // Ignorar
  }
}

function exportarCsv(nombreArchivo: string, filas: string[][]) {
  const csv = filas
    .map((r) =>
      r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
    )
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  URL.revokeObjectURL(url);
}

function esErrorTablaInexistente(mensaje: string, codigo?: string): boolean {
  const m = mensaje.toLowerCase();
  return (
    codigo === "PGRST205" ||
    (m.includes("could not find the table") && m.includes("partes")) ||
    (m.includes("relation") && m.includes("partes") && m.includes("does not exist"))
  );
}

export default function PartesPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("admin");
  const [usuarioEmail, setUsuarioEmail] = useState<string>("");
  const [vista, setVista] = useState<VistaPartes>("diario");
  const [partes, setPartes] = useState<ParteHoras[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [modoLocalTablaPendiente, setModoLocalTablaPendiente] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [mesFiltro, setMesFiltro] = useState("2026-12");
  const [soloExtras, setSoloExtras] = useState(false);
  const [soloConPausas, setSoloConPausas] = useState(false);
  const [soloConFoto, setSoloConFoto] = useState(false);
  const [empleadoExpandido, setEmpleadoExpandido] = useState<string | null>(
    null
  );

  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [formEmpleado, setFormEmpleado] = useState(EMPLEADOS_SUGERIDOS[0]);
  const [formFecha, setFormFecha] = useState("");
  const [formObra, setFormObra] = useState("");
  const [formTarea, setFormTarea] = useState("");
  const [formHoras, setFormHoras] = useState("8");
  const [formHorasExtra, setFormHorasExtra] = useState("0");
  const [formPausasSalidas, setFormPausasSalidas] = useState("");
  const [formNotas, setFormNotas] = useState("");
  const [formFotoUrl, setFormFotoUrl] = useState<string | null>(null);
  const [formFotoNombre, setFormFotoNombre] = useState<string>("");

  const [itemAvisoError, setItemAvisoError] = useState<ParteHoras | null>(null);
  const [motivoError, setMotivoError] = useState("");

  const [visorFoto, setVisorFoto] = useState<{
    titulo: string;
    url: string;
    subtitulo?: string;
  } | null>(null);

  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const puedeGestionar = rolActual === "admin" || rolActual === "jefe";
  const esOperario = rolActual === "operario";

  useEffect(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    setFormFecha((prev) => prev || hoy);
    setMesFiltro((prev) => prev || hoy.slice(0, 7));
  }, []);

  useEffect(() => {
    if (esOperario && usuarioEmail) setFormEmpleado(usuarioEmail);
    if (esOperario && vista !== "diario") setVista("diario");
  }, [esOperario, usuarioEmail, vista]);

  const cargarPartes = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);
    const locales = leerPartesLocales();

    if (!supabase) {
      setPartes(locales);
      setCargando(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    let rolDetectado: RolInterno = "admin";
    let emailDetectado = "";
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("rol, email")
        .eq("id", user.id)
        .single();
      rolDetectado = normalizarRol(profile?.rol);
      emailDetectado = String(profile?.email || user.email || "")
        .trim()
        .toLowerCase();
      setRolActual(rolDetectado);
      setUsuarioEmail(emailDetectado);
    }

    const { data, error } = await supabase
      .from("partes")
      .select("*")
      .order("fecha", { ascending: false });

    if (!error) {
      setModoLocalTablaPendiente(false);
      const remotas = (data ?? []) as ParteHoras[];
      const mapaFotosLocales = new Map(
        locales
          .filter((l) => l.foto_parte)
          .map((l) => [l.id, { foto: l.foto_parte, nombre: l.nombre_archivo_foto }])
      );
      const alias = emailDetectado.split("@")[0];
      const remotasFiltradas =
        rolDetectado === "operario" && emailDetectado
          ? remotas.filter((r) => {
              const nom = String(r.operario || r.empleado || "").toLowerCase();
              return (
                nom === emailDetectado ||
                nom.includes(emailDetectado) ||
                (alias && nom.includes(alias))
              );
            })
          : remotas;
      const combinadas = remotasFiltradas.map((r) => {
        const extraFoto = mapaFotosLocales.get(r.id);
        return extraFoto && !r.foto_parte
          ? {
              ...r,
              foto_parte: extraFoto.foto,
              nombre_archivo_foto: extraFoto.nombre,
            }
          : r;
      });
      setPartes(combinadas);
      guardarPartesLocales(combinadas);
      setCargando(false);
      return;
    }

    if (esErrorTablaInexistente(error.message || "", error.code)) {
      setModoLocalTablaPendiente(true);
      setPartes(locales);
      setCargando(false);
      return;
    }

    const fallback = await supabase.from("partes").select("*");
    if (!fallback.error) {
      setModoLocalTablaPendiente(false);
      const remotas = (fallback.data ?? []) as ParteHoras[];
      setPartes(remotas);
      guardarPartesLocales(remotas);
    } else if (
      esErrorTablaInexistente(fallback.error.message || "", fallback.error.code)
    ) {
      setModoLocalTablaPendiente(true);
      setPartes(locales);
    } else {
      setErrorCarga(fallback.error.message);
      setPartes(locales);
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarPartes();
  }, [cargarPartes]);

  function handleSeleccionarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setFormFotoNombre(archivo.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFormFotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(archivo);
  }

  const partesVisibles = useMemo(() => {
    if (rolActual !== "operario" || !usuarioEmail) return partes;
    const alias = usuarioEmail.split("@")[0].toLowerCase();
    return partes.filter((p) => {
      const nom = String(p.operario || p.empleado || "").toLowerCase();
      return (
        nom === usuarioEmail ||
        nom.includes(usuarioEmail) ||
        (alias && nom.includes(alias))
      );
    });
  }, [partes, rolActual, usuarioEmail]);

  const partesDelMes = useMemo(() => {
    if (!mesFiltro) return partesVisibles;
    return partesVisibles.filter((p) => extraerClaveMes(p) === mesFiltro);
  }, [partesVisibles, mesFiltro]);

  const partesFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return partesDelMes.filter((parte) => {
      const extraNum = aNumero(parte.horas_extra);
      const pausasTexto = String(parte.pausas_salidas || "").trim();
      const tieneFoto = Boolean(parte.foto_parte || parte.nombre_archivo_foto);

      if (soloExtras && extraNum <= 0) return false;
      if (soloConPausas && !pausasTexto) return false;
      if (soloConFoto && !tieneFoto) return false;
      if (!texto) return true;

      const operario = (parte.operario || parte.empleado || "").toLowerCase();
      const obra = (parte.obra || "").toLowerCase();
      const tarea = (parte.tarea || parte.descripcion || "").toLowerCase();
      const notas = (parte.notas || "").toLowerCase();

      return (
        operario.includes(texto) ||
        obra.includes(texto) ||
        tarea.includes(texto) ||
        pausasTexto.toLowerCase().includes(texto) ||
        notas.includes(texto)
      );
    });
  }, [partesDelMes, busqueda, soloExtras, soloConPausas, soloConFoto]);

  const resumenMensualPorEmpleado = useMemo(() => {
    const mapa = new Map<
      string,
      {
        empleado: string;
        partesCount: number;
        horasBase: number;
        horasExtra: number;
        conPausasCount: number;
        conFotoCount: number;
        partes: ParteHoras[];
      }
    >();

    for (const p of partesDelMes) {
      const nombre = (p.operario || p.empleado || "Sin nombre").trim();
      const actual = mapa.get(nombre) || {
        empleado: nombre,
        partesCount: 0,
        horasBase: 0,
        horasExtra: 0,
        conPausasCount: 0,
        conFotoCount: 0,
        partes: [],
      };
      actual.partesCount += 1;
      actual.horasBase += aNumero(p.horas);
      actual.horasExtra += aNumero(p.horas_extra);
      if (String(p.pausas_salidas || "").trim()) {
        actual.conPausasCount += 1;
      }
      if (p.foto_parte || p.nombre_archivo_foto) {
        actual.conFotoCount += 1;
      }
      actual.partes.push(p);
      mapa.set(nombre, actual);
    }

    const texto = busqueda.trim().toLowerCase();
    return Array.from(mapa.values())
      .filter((item) => {
        if (soloExtras && item.horasExtra <= 0) return false;
        if (soloConFoto && item.conFotoCount <= 0) return false;
        if (!texto) return true;
        return item.empleado.toLowerCase().includes(texto);
      })
      .sort((a, b) => b.horasExtra - a.horasExtra || b.horasBase - a.horasBase);
  }, [partesDelMes, busqueda, soloExtras, soloConFoto]);

  async function handleCrearParte(e: React.FormEvent) {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setAviso(null);

    const horasNum = aNumero(formHoras);
    const extraNum = aNumero(formHorasExtra);
    const fechaFinal = formFecha || new Date().toISOString().slice(0, 10);

    const registroCompleto: ParteHoras = {
      id: `parte-${Date.now()}`,
      operario: formEmpleado.trim(),
      empleado: formEmpleado.trim(),
      fecha: fechaFinal,
      obra: formObra.trim() || null,
      tarea: formTarea.trim() || null,
      descripcion: formTarea.trim() || null,
      horas: horasNum,
      horas_extra: extraNum,
      pausas_salidas: formPausasSalidas.trim() || null,
      notas: formNotas.trim() || null,
      foto_parte: formFotoUrl,
      nombre_archivo_foto: formFotoNombre || null,
    };

    try {
      let idCreado = registroCompleto.id;
      if (supabase && !modoLocalTablaPendiente) {
        const dbPayload = {
          operario: registroCompleto.operario,
          empleado: registroCompleto.empleado,
          fecha: registroCompleto.fecha,
          obra: registroCompleto.obra,
          tarea: registroCompleto.tarea,
          descripcion: registroCompleto.descripcion,
          horas: registroCompleto.horas,
          horas_extra: registroCompleto.horas_extra,
          pausas_salidas: registroCompleto.pausas_salidas,
          notas: registroCompleto.notas,
          nombre_archivo_foto: registroCompleto.nombre_archivo_foto,
        };

        let res = await supabase
          .from("partes")
          .insert(dbPayload)
          .select("*")
          .single();
        if (res.error) {
          if (esErrorTablaInexistente(res.error.message || "", res.error.code)) {
            setModoLocalTablaPendiente(true);
          } else {
            const basePayload = {
              operario: registroCompleto.operario,
              fecha: registroCompleto.fecha,
              obra: registroCompleto.obra,
              tarea: registroCompleto.tarea,
              horas: registroCompleto.horas,
            };
            res = await supabase
              .from("partes")
              .insert(basePayload)
              .select("*")
              .single();
            if (
              res.error &&
              !esErrorTablaInexistente(res.error.message || "", res.error.code)
            ) {
              setAviso({
                tipo: "error",
                texto: `No se pudo guardar en Supabase: ${res.error.message}`,
              });
              return;
            }
          }
        }
        if (res?.data?.id) idCreado = String(res.data.id);
      }

      const guardadoFinal = { ...registroCompleto, id: idCreado };
      setPartes((prev) => {
        const next = [guardadoFinal, ...prev];
        guardarPartesLocales(next);
        return next;
      });

      setModalAbierto(false);
      setFormObra("");
      setFormTarea("");
      setFormHoras("8");
      setFormHorasExtra("0");
      setFormPausasSalidas("");
      setFormNotas("");
      setFormFotoUrl(null);
      setFormFotoNombre("");
      setAviso({
        tipo: "ok",
        texto: `Parte diario guardado para ${guardadoFinal.operario}.`,
      });
    } finally {
      setGuardando(false);
    }
  }

  async function handleEliminarParte(id: string) {
    if (!puedeGestionar || guardando) return;
    setGuardando(true);
    setAviso(null);
    try {
      if (supabase && !modoLocalTablaPendiente) {
        const { error } = await supabase.from("partes").delete().eq("id", id);
        if (error && !esErrorTablaInexistente(error.message || "", error.code)) {
          setAviso({
            tipo: "error",
            texto: `No se pudo eliminar: ${error.message}`,
          });
          return;
        }
      }
      setPartes((prev) => {
        const next = prev.filter((p) => p.id !== id);
        guardarPartesLocales(next);
        return next;
      });
      setAviso({ tipo: "ok", texto: "Parte eliminado." });
    } finally {
      setGuardando(false);
    }
  }

  async function handleEnviarAvisoError(e: React.FormEvent) {
    e.preventDefault();
    if (!itemAvisoError || guardando) return;
    setGuardando(true);
    setAviso(null);

    const nombreOp =
      itemAvisoError.operario || itemAvisoError.empleado || "Operario";
    const fechaTxt = formatearFechaParte(itemAvisoError) || "Sin fecha";
    const resumen = `Parte de ${nombreOp} (${fechaTxt} · ${
      itemAvisoError.obra || "Sin obra"
    } · ${formatearHorasCorta(aNumero(itemAvisoError.horas))})`;
    const motivoLimpio =
      motivoError.trim() ||
      "Parte anotado por error; solicito revisión o borrado.";

    const payloadAviso: Record<string, unknown> = {
      id: `err-par-${Date.now()}`,
      solicitado_por: usuarioEmail || nombreOp || "Operario",
      tabla_origen: "partes",
      registro_id: String(itemAvisoError.id),
      resumen,
      motivo: motivoLimpio,
      estado: "Pendiente",
      creado_en: new Date().toISOString(),
    };

    guardarAvisoErrorLocal(payloadAviso);
    if (supabase) {
      await supabase.from("solicitudes_borrado").insert(payloadAviso);
    }

    setItemAvisoError(null);
    setMotivoError("");
    setAviso({
      tipo: "ok",
      texto: `Aviso de error enviado para: ${resumen}.`,
    });
    setGuardando(false);
  }

  async function copiarSqlTabla() {
    try {
      await navigator.clipboard.writeText(SQL_TABLA_PARTES);
      setAviso({
        tipo: "ok",
        texto: "SQL de la tabla public.partes copiado para pegarlo en Supabase.",
      });
    } catch {
      setAviso({
        tipo: "error",
        texto: "No se pudo copiar el SQL al portapapeles.",
      });
    }
  }

  function descargarCsv() {
    if (vista === "mensual") {
      exportarCsv(`cierre-partes-${mesFiltro}.csv`, [
        [
          "Empleado",
          "Partes",
          "Horas jornada",
          "Horas extra",
          "Registros con pausas/salidas",
          "Partes con foto/escáner",
        ],
        ...resumenMensualPorEmpleado.map((item) => [
          item.empleado,
          String(item.partesCount),
          String(item.horasBase),
          String(item.horasExtra),
          String(item.conPausasCount),
          String(item.conFotoCount),
        ]),
      ]);
      return;
    }

    exportarCsv(`partes-diarios-${mesFiltro}.csv`, [
      [
        "Empleado",
        "Fecha",
        "Obra",
        "Trabajo realizado",
        "Horas jornada",
        "Horas extra",
        "Pausas / Salidas",
        "Notas",
        "Foto/Escáner",
      ],
      ...partesFiltradas.map((p) => [
        String(p.operario || p.empleado || ""),
        String(p.fecha || p.created_at || ""),
        String(p.obra || ""),
        String(p.tarea || p.descripcion || ""),
        String(aNumero(p.horas)),
        String(aNumero(p.horas_extra)),
        String(p.pausas_salidas || ""),
        String(p.notas || ""),
        p.foto_parte || p.nombre_archivo_foto ? "Sí" : "No",
      ]),
    ]);
  }

  return (
    <ModuloShell
      titulo="Partes de horas"
      descripcion="Registro diario interno de jornada, pausas, salidas, foto de parte en papel y cierre mensual por persona."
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
                La tabla <strong>public.partes</strong> aún no existe en Supabase:
                estás guardando en este navegador sin bloquear el trabajo.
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

        {aviso && (
          <div
            className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-xs font-medium border ${
              aviso.tipo === "ok"
                ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                : aviso.tipo === "info"
                ? "bg-[#FAF9F6] text-stone-700 border-stone-200/80"
                : "bg-rose-50/90 text-rose-800 border-rose-200/80"
            }`}
          >
            <div className="flex items-center gap-2">
              {aviso.tipo === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{aviso.texto}</span>
            </div>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVista("diario")}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  vista === "diario"
                    ? "bg-stone-900 text-white"
                    : "bg-[#FAF9F6] text-stone-600 border border-stone-200/80 hover:bg-stone-100"
                }`}
              >
                Partes diarios
              </button>
              {!esOperario && (
                <button
                  type="button"
                  onClick={() => setVista("mensual")}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    vista === "mensual"
                      ? "bg-stone-900 text-white"
                      : "bg-[#FAF9F6] text-stone-600 border border-stone-200/80 hover:bg-stone-100"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Resumen por persona</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 bg-[#FAF9F6] border border-stone-200/80 rounded-full px-3.5 py-1.5 text-xs text-stone-600">
                <span>Mes:</span>
                <input
                  type="month"
                  value={mesFiltro}
                  onChange={(e) => setMesFiltro(e.target.value)}
                  className="bg-transparent text-stone-900 font-medium focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={descargarCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-stone-200/80 bg-[#FAF9F6] hover:bg-stone-100 text-xs font-medium text-stone-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={() => setModalAbierto(true)}
                className="inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo parte</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
            <div className="relative w-full md:max-w-md">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por empleado, obra, tarea o pausa..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setSoloExtras((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-medium border cursor-pointer ${
                  soloExtras
                    ? "bg-amber-100 border-amber-300 text-amber-900"
                    : "bg-[#FAF9F6] border-stone-200/80 text-stone-600"
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Con horas extra</span>
              </button>

              {vista === "diario" && (
                <button
                  type="button"
                  onClick={() => setSoloConPausas((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-medium border cursor-pointer ${
                    soloConPausas
                      ? "bg-sky-100 border-sky-300 text-sky-900"
                      : "bg-[#FAF9F6] border-stone-200/80 text-stone-600"
                  }`}
                >
                  <Coffee className="w-3 h-3" />
                  <span>Con pausas/salidas</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSoloConFoto((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-medium border cursor-pointer ${
                  soloConFoto
                    ? "bg-indigo-100 border-indigo-300 text-indigo-900"
                    : "bg-[#FAF9F6] border-stone-200/80 text-stone-600"
                }`}
              >
                <Camera className="w-3 h-3" />
                <span>Con foto/escáner</span>
              </button>
            </div>
          </div>
        </div>

        {vista === "diario" && (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] overflow-hidden">
            {cargando ? (
              <div className="p-10 text-center text-xs text-stone-500">
                Cargando partes diarios...
              </div>
            ) : errorCarga ? (
              <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
                No se pudieron cargar los partes: {errorCarga}
              </div>
            ) : partesFiltradas.length === 0 ? (
              <div className="p-12 text-center space-y-1">
                <p className="text-xs font-semibold text-stone-800">
                  No hay partes registrados para este filtro
                </p>
                <p className="text-xs text-stone-400">
                  Pulsa en &ldquo;Nuevo parte&rdquo; para anotar la jornada o adjuntar foto/escáner de un parte en papel.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {partesFiltradas.map((parte) => {
                  const nombreOperario =
                    parte.operario || parte.empleado || `Parte #${parte.id}`;
                  const tareaTexto = parte.tarea || parte.descripcion || null;
                  const horasBaseNum = aNumero(parte.horas);
                  const horasExtraNum = aNumero(parte.horas_extra);
                  const pausasTexto = parte.pausas_salidas || null;
                  const notasTexto = parte.notas || null;
                  const fechaTexto = formatearFechaParte(parte);

                  return (
                    <div
                      key={parte.id}
                      className="p-4 md:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-xs hover:bg-[#FAF9F6] transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-stone-900 text-sm">
                            {nombreOperario}
                          </span>
                          {parte.obra && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 font-medium text-stone-700">
                              {parte.obra}
                            </span>
                          )}
                          {fechaTexto && (
                            <span className="inline-flex items-center gap-1 text-stone-500">
                              <Calendar className="w-3.5 h-3.5 text-stone-400" />
                              {fechaTexto}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                          {tareaTexto && (
                            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50/80 text-indigo-800 border border-indigo-200/70 font-medium">
                              {tareaTexto}
                            </span>
                          )}
                          {pausasTexto && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50/90 text-sky-800 border border-sky-200/80">
                              <Coffee className="w-3 h-3" />
                              {pausasTexto}
                            </span>
                          )}
                          {(parte.foto_parte || parte.nombre_archivo_foto) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (parte.foto_parte) {
                                  setVisorFoto({
                                    titulo: nombreOperario,
                                    subtitulo: `${fechaTexto || ""} · ${parte.nombre_archivo_foto || "Parte en papel"}`,
                                    url: parte.foto_parte,
                                  });
                                } else {
                                  setAviso({
                                    tipo: "info",
                                    texto: `Archivo registrado: ${parte.nombre_archivo_foto}.`,
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-100 hover:bg-stone-200/80 text-stone-700 font-medium cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>
                                {parte.nombre_archivo_foto || "Ver foto/escáner"}
                              </span>
                            </button>
                          )}
                          {notasTexto && (
                            <span className="text-stone-500">{notasTexto}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          {formatearHorasCorta(horasBaseNum)}
                        </span>

                        {horasExtraNum > 0 && (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50/90 text-amber-900 border border-amber-200/80 font-semibold">
                            +{formatearHorasCorta(horasExtraNum)} extra
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setItemAvisoError(parte);
                            setMotivoError("");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/80 text-[11px] font-medium cursor-pointer"
                          title="Avisar error o solicitar revisión/borrado"
                        >
                          <AlertTriangle className="w-3 h-3 text-amber-800" />
                          <span>Avisar error</span>
                        </button>

                        {puedeGestionar && (
                          <button
                            type="button"
                            onClick={() => void handleEliminarParte(parte.id)}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                            title="Eliminar parte"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {vista === "mensual" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {resumenMensualPorEmpleado.length === 0 ? (
              <div className="col-span-full bg-white/95 border border-stone-200/75 rounded-[28px] p-10 text-center text-xs text-stone-500">
                No hay partes registrados en {mesFiltro} para mostrar resúmenes por persona.
              </div>
            ) : (
              resumenMensualPorEmpleado.map((item) => {
                const estaExpandido = empleadoExpandido === item.empleado;
                return (
                  <div
                    key={item.empleado}
                    className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 space-y-3 hover:bg-[#FAF9F6] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-stone-900 text-sm">
                          {item.empleado}
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {item.partesCount} parte(s) en {mesFiltro} ·{" "}
                          {item.conPausasCount} con pausas
                          {item.conFotoCount > 0
                            ? ` · ${item.conFotoCount} foto/escáner`
                            : ""}
                        </p>
                      </div>
                      {item.horasExtra > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50/90 text-amber-900 border border-amber-200/80 text-[11px] font-semibold shrink-0">
                          +{formatearHorasCorta(item.horasExtra)} extra
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100 text-xs">
                      <div>
                        <span className="text-stone-400 text-[11px] block">
                          Horas jornada
                        </span>
                        <strong className="text-stone-900">
                          {formatearHorasCorta(item.horasBase)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-stone-400 text-[11px] block">
                          Horas extra mes
                        </span>
                        <strong className="text-indigo-700 font-semibold">
                          {formatearHorasCorta(item.horasExtra)}
                        </strong>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          setEmpleadoExpandido(
                            estaExpandido ? null : item.empleado
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-700 hover:text-indigo-700 cursor-pointer"
                      >
                        {estaExpandido ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Ocultar partes de {item.empleado.split(" ")[0]}</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Ver partes de {item.empleado.split(" ")[0]}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {estaExpandido && (
                      <div className="space-y-2 pt-2 border-t border-stone-100 text-[11px]">
                        {item.partes.map((p) => (
                          <div
                            key={p.id}
                            className="p-2.5 rounded-2xl bg-[#FAF9F6] border border-stone-200/70 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 font-medium text-stone-800">
                              <span>{formatearFechaParte(p) || "Sin fecha"}</span>
                              <span>
                                {formatearHorasCorta(aNumero(p.horas))}
                                {aNumero(p.horas_extra) > 0
                                  ? ` (+${formatearHorasCorta(aNumero(p.horas_extra))} extra)`
                                  : ""}
                              </span>
                            </div>
                            {(p.tarea || p.descripcion || p.pausas_salidas) && (
                              <p className="text-stone-500">
                                {[p.tarea || p.descripcion, p.pausas_salidas]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                            {p.foto_parte && (
                              <button
                                type="button"
                                onClick={() =>
                                  setVisorFoto({
                                    titulo: item.empleado,
                                    subtitulo: formatearFechaParte(p) || "",
                                    url: p.foto_parte!,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-indigo-700 font-medium cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Ver parte en papel</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {modalAbierto && (
          <div className="fixed inset-0 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] max-w-lg w-full p-6 sm:p-7 space-y-4 my-auto">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Registrar parte diario
                  </h3>
                  <p className="text-xs text-stone-500">
                    Cierre interno de jornada, pausas/salidas, horas extra o foto de parte en papel.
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

              <form onSubmit={handleCrearParte} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Empleado
                    </label>
                    {esOperario ? (
                      <input
                        type="text"
                        disabled
                        value={formEmpleado || usuarioEmail}
                        className="w-full px-3.5 py-2.5 bg-[#FAF9F6] text-stone-600 border border-stone-200/80 rounded-2xl font-medium cursor-not-allowed"
                      />
                    ) : (
                      <select
                        value={formEmpleado}
                        onChange={(e) => setFormEmpleado(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                      >
                        {EMPLEADOS_SUGERIDOS.map((nombre) => (
                          <option key={nombre} value={nombre}>
                            {nombre}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">Fecha</label>
                    <input
                      type="date"
                      required
                      value={formFecha}
                      onChange={(e) => setFormFecha(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Obra / Ubicación
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Obra Palma Norte"
                      value={formObra}
                      onChange={(e) => setFormObra(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Trabajo realizado
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Remates, carga o instalación"
                      value={formTarea}
                      onChange={(e) => setFormTarea(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Horas jornada
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={formHoras}
                      onChange={(e) => setFormHoras(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Horas extra del día
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={formHorasExtra}
                      onChange={(e) => setFormHorasExtra(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-stone-700">
                    Pausas / Salidas
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 13:30-14:00 pausa · salida 17:15 a por material"
                    value={formPausasSalidas}
                    onChange={(e) => setFormPausasSalidas(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                  />
                </div>

                <div className="space-y-2">
                  <label className="font-medium text-stone-700 block">
                    Foto o escáner de parte en papel (opcional)
                  </label>
                  <input
                    ref={inputFotoRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleSeleccionarFoto}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => inputFotoRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white border border-stone-200/80 hover:bg-stone-100 text-stone-800 font-medium cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-indigo-600" />
                      <span>
                        {formFotoUrl
                          ? "Cambiar foto / escáner"
                          : "Subir foto o escanear parte"}
                      </span>
                    </button>
                    {formFotoNombre && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-stone-600">
                        <FileImage className="w-3.5 h-3.5 text-stone-400" />
                        {formFotoNombre}
                      </span>
                    )}
                    {formFotoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormFotoUrl(null);
                          setFormFotoNombre("");
                        }}
                        className="text-[11px] text-rose-700 hover:underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                  {formFotoUrl && (
                    <img
                      src={formFotoUrl}
                      alt="Vista previa del parte en papel"
                      className="mt-2 max-h-36 rounded-2xl border border-stone-200/80 object-contain bg-white p-1"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-stone-700">
                    Notas internas
                  </label>
                  <input
                    type="text"
                    placeholder="Observaciones del cierre diario"
                    value={formNotas}
                    onChange={(e) => setFormNotas(e.target.value)}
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
                    disabled={guardando}
                    className="px-5 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-full cursor-pointer"
                  >
                    {guardando ? "Guardando..." : "Guardar parte"}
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
                    Avisar de error en parte
                  </h3>
                  <p className="text-xs text-stone-500">
                    Se enviará el aviso de revisión o borrado.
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
                  <strong className="font-semibold text-stone-900">
                    {itemAvisoError.operario ||
                      itemAvisoError.empleado ||
                      "Operario"}{" "}
                    · {formatearFechaParte(itemAvisoError) || "Sin fecha"} (
                    {formatearHorasCorta(aNumero(itemAvisoError.horas))})
                  </strong>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-stone-700">
                    Motivo del error
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={motivoError}
                    onChange={(e) => setMotivoError(e.target.value)}
                    placeholder="Ej. Horas equivocadas, obra incorrecta o parte duplicado..."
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
                    disabled={guardando}
                    className="px-5 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-full cursor-pointer"
                  >
                    {guardando ? "Enviando..." : "Enviar aviso"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {visorFoto && (
          <div
            onClick={() => setVisorFoto(null)}
            className="fixed inset-0 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#F7F5F0] border border-stone-200/80 rounded-[32px] max-w-2xl w-full p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    {visorFoto.titulo}
                  </h3>
                  {visorFoto.subtitulo && (
                    <p className="text-[11px] text-stone-500">
                      {visorFoto.subtitulo}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setVisorFoto(null)}
                  className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200/75 p-2 flex items-center justify-center max-h-[70vh] overflow-auto">
                <img
                  src={visorFoto.url}
                  alt={visorFoto.titulo}
                  className="max-h-[65vh] w-auto object-contain rounded-xl"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}