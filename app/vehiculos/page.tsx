"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Truck,
  Plus,
  Search,
  CalendarCheck2,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Download,
  Wrench,
  ShieldAlert,
  LayoutGrid,
  LayoutList,
  Copy,
  FileText,
  Fuel,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ESTADOS_LOCAL_KEY = "vehiculos_estados_fallback_v1";

type TipoGasoleo = "GASOIL_A" | "GASOIL_B";
type FiltroGasoleoFicha = "TODOS" | "GASOIL_A" | "GASOIL_B";

interface Vehiculo {
  id: string;
  origen?: "vehiculos" | "equipos";
  nombre?: string | null;
  denominacion?: string | null;
  codigo_o_matricula?: string | null;
  modelo?: string | null;
  marca?: string | null;
  vehiculo?: string | null;
  descripcion?: string | null;
  alias?: string | null;
  matricula?: string | null;
  tipo?: string | null;
  categoria?: string | null;
  tipo_gasoleo?: string | null;
  estado?: string | null;
  situacion?: string | null;
  disponibilidad?: string | null;
  activo?: boolean | null;
  itv?: string | null;
  proxima_itv?: string | null;
  notas?: string | null;
}

interface DepositoGasoil {
  id: string;
  codigo?: string | null;
  nombre?: string | null;
  tipo_gasoleo?: string | null;
}

interface RepostajeVehiculo {
  id: string;
  deposito_id?: string | null;
  fecha?: string | null;
  matricula_o_equipo?: string | null;
  operario_nombre?: string | null;
  obra_nombre?: string | null;
  litros?: number | null;
  precio_litro?: number | null;
  importe_total?: number | null;
  notas?: string | null;
}

const ESTADOS_VEHICULO = ["OPERATIVO", "TALLER", "BAJA"];

function obtenerMatriculaClave(v: Vehiculo): string {
  return String(v.matricula || v.codigo_o_matricula || "")
    .trim()
    .toUpperCase();
}

function obtenerEstadoVehiculo(v: Vehiculo): string {
  if (v.estado || v.situacion || v.disponibilidad) {
    return String(
      v.estado ?? v.situacion ?? v.disponibilidad
    ).toUpperCase();
  }
  if (v.activo === false) return "BAJA";
  return "OPERATIVO";
}

function obtenerNombreVehiculo(v: Vehiculo): string {
  const directo = (
    v.nombre ||
    v.denominacion ||
    v.alias ||
    v.vehiculo ||
    v.modelo ||
    v.marca ||
    v.descripcion ||
    ""
  ).trim();

  if (directo) return directo;
  const mat = obtenerMatriculaClave(v);
  if (mat) return mat;
  return `Vehículo #${v.id.slice(0, 8)}`;
}

function obtenerTipoVisibleVehiculo(v: Vehiculo): string {
  return String(v.tipo || v.categoria || "").trim().toUpperCase();
}

function resolverTipoGasoleo(
  tipoCampo?: string | null,
  dep?: DepositoGasoil,
  matricula?: string
): TipoGasoleo {
  const candidato = String(tipoCampo || dep?.tipo_gasoleo || "")
    .trim()
    .toUpperCase();
  if (
    candidato === "B" ||
    candidato === "GASOIL_B" ||
    candidato === "GASOIL B"
  ) {
    return "GASOIL_B";
  }
  if (
    candidato === "A" ||
    candidato === "GASOIL_A" ||
    candidato === "GASOIL A"
  ) {
    return "GASOIL_A";
  }

  const textoDep = `${dep?.codigo || ""} ${dep?.nombre || ""}`
    .trim()
    .toUpperCase();
  if (
    textoDep.includes("GASOIL_B") ||
    textoDep.includes("GASOIL B") ||
    textoDep.endsWith("_B") ||
    textoDep.endsWith(" B")
  ) {
    return "GASOIL_B";
  }

  const mat = String(matricula || "").toUpperCase();
  if (
    mat.includes("BOBCAT") ||
    mat.includes("TAKEUCHI") ||
    mat.includes("TRACTOR")
  ) {
    return "GASOIL_B";
  }
  return "GASOIL_A";
}

function etiquetaGasoleo(tipo: TipoGasoleo): string {
  return tipo === "GASOIL_B" ? "Gasoil B" : "Gasoil A";
}

function formatearFechaCorta(raw: string | null | undefined): string {
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearLitros(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0 L";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} L`;
}

function formatearCoste(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0,00 €";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function estiloEstadoVehiculo(estado: string | null | undefined) {
  const texto = (estado || "").toLowerCase();
  if (
    texto.includes("operativo") ||
    texto.includes("activo") ||
    texto.includes("disponible")
  ) {
    return "bg-emerald-50/90 text-emerald-800 border-emerald-200/80";
  }
  if (
    texto.includes("revisión") ||
    texto.includes("revision") ||
    texto.includes("taller") ||
    texto.includes("mantenimiento")
  ) {
    return "bg-amber-50/90 text-amber-800 border-amber-200/80";
  }
  if (
    texto.includes("baja") ||
    texto.includes("averiado") ||
    texto.includes("inactivo")
  ) {
    return "bg-rose-50/90 text-rose-800 border-rose-200/80";
  }
  return "bg-[#FAF9F6] text-stone-700 border-stone-200/80";
}

function estiloTipoVehiculo(tipo: string | null | undefined) {
  const texto = (tipo || "").toLowerCase();
  if (
    texto.includes("camión") ||
    texto.includes("camion") ||
    texto.includes("bañera") ||
    texto.includes("ejes") ||
    texto.includes("trailer")
  ) {
    return "bg-sky-50/90 text-sky-800 border-sky-200/80";
  }
  if (
    texto.includes("furgoneta") ||
    texto.includes("furgón") ||
    texto.includes("furgon")
  ) {
    return "bg-indigo-50/85 text-indigo-800 border-indigo-200/80";
  }
  if (
    texto.includes("bobcat") ||
    texto.includes("excavadora") ||
    texto.includes("pala") ||
    texto.includes("maquinaria")
  ) {
    return "bg-amber-50/90 text-amber-800 border-amber-200/80";
  }
  return "bg-[#FAF9F6] text-stone-700 border-stone-200/80";
}

function parsearFechaItv(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const limpio = String(valor).trim();
  if (!limpio) return null;
  const isoMatch = limpio.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const fecha = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    );
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }
  const parsed = new Date(limpio);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatearItv(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const limpio = String(valor).trim();
  if (!limpio) return null;
  const fecha = parsearFechaItv(limpio);
  return fecha ? fecha.toLocaleDateString("es-ES") : limpio;
}

function estadoAlertaItv(valor: string | null | undefined): {
  tipo: "vencida" | "proxima" | "ok";
  etiqueta: string;
} | null {
  const fecha = parsearFechaItv(valor);
  if (!fecha) return null;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const objetivo = new Date(fecha);
  objetivo.setHours(0, 0, 0, 0);

  const diffDias = Math.round(
    (objetivo.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDias < 0) return { tipo: "vencida", etiqueta: "ITV caducada" };
  if (diffDias <= 30) {
    return {
      tipo: "proxima",
      etiqueta: diffDias === 0 ? "ITV hoy" : `ITV en ${diffDias}d`,
    };
  }
  return { tipo: "ok", etiqueta: "ITV al día" };
}

function exportarCsvFlota(nombreArchivo: string, filas: string[][]) {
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

function leerEstadosFallback(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ESTADOS_LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function guardarEstadosFallback(mapa: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ESTADOS_LOCAL_KEY, JSON.stringify(mapa));
  } catch {
    // Ignorar
  }
}

export default function VehiculosPage() {
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [repostajes, setRepostajes] = useState<RepostajeVehiculo[]>([]);
  const [depositos, setDepositos] = useState<DepositoGasoil[]>([]);

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("TODOS");
  const [filtroTipo, setFiltroTipo] = useState<string>("TODOS");
  const [soloAlertasItv, setSoloAlertasItv] = useState(false);
  const [vista, setVista] = useState<"tarjetas" | "lista">("tarjetas");

  const [fichaVehiculo, setFichaVehiculo] = useState<Vehiculo | null>(null);
  const [filtroGasoleoFicha, setFiltroGasoleoFicha] =
    useState<FiltroGasoleoFicha>("TODOS");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editandoOrigen, setEditandoOrigen] = useState<
    "vehiculos" | "equipos"
  >("vehiculos");
  const [nombreForm, setNombreForm] = useState("");
  const [matriculaForm, setMatriculaForm] = useState("");
  const [tipoForm, setTipoForm] = useState("");
  const [estadoForm, setEstadoForm] = useState("OPERATIVO");
  const [itvForm, setItvForm] = useState("");
  const [notasForm, setNotasForm] = useState("");

  const [guardando, setGuardando] = useState(false);
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  const cargarVehiculos = useCallback(async (mostrarCargando = true) => {
    if (!supabase) {
      setErrorCarga("No se ha configurado la conexión con Supabase.");
      setCargando(false);
      return;
    }

    if (mostrarCargando) setCargando(true);
    setErrorCarga(null);

    const [
      { data: vehData, error: vehError },
      { data: eqData },
      { data: repData },
      { data: depData },
    ] = await Promise.all([
      supabase.from("vehiculos").select("*"),
      supabase.from("equipos").select("*"),
      supabase
        .from("repostajes_gasoil")
        .select("*")
        .order("fecha", { ascending: false })
        .limit(500),
      supabase.from("depositos_gasoil").select("*"),
    ]);

    if (vehError) {
      setErrorCarga(vehError.message);
      setVehiculos([]);
    } else {
      const estadosLocal = leerEstadosFallback();

      const desdeVehiculos = ((vehData ?? []) as Vehiculo[]).map(
        (item): Vehiculo => {
          const estadoBd = item.estado ?? item.situacion ?? item.disponibilidad;
          const estadoFinal = (
            estadoBd ||
            estadosLocal[String(item.id)] ||
            "OPERATIVO"
          ).toUpperCase();
          return {
            ...item,
            origen: "vehiculos",
            estado: estadoFinal,
          };
        }
      );

      const matriculasExistentes = new Set(
        desdeVehiculos.map((v) => obtenerMatriculaClave(v)).filter(Boolean)
      );

      const desdeEquipos = ((eqData ?? []) as Vehiculo[])
        .filter((eq) => {
          const clave = obtenerMatriculaClave(eq);
          return !clave || !matriculasExistentes.has(clave);
        })
        .map((eq): Vehiculo => {
          const estadoBd = eq.estado ?? eq.situacion ?? eq.disponibilidad;
          const estadoFinal = (
            estadoBd ||
            estadosLocal[String(eq.id)] ||
            (eq.activo === false ? "BAJA" : "OPERATIVO")
          ).toUpperCase();
          return {
            ...eq,
            origen: "equipos",
            estado: estadoFinal,
          };
        });

      const lista = [...desdeVehiculos, ...desdeEquipos].sort((a, b) =>
        obtenerNombreVehiculo(a).localeCompare(obtenerNombreVehiculo(b), "es", {
          sensitivity: "base",
        })
      );

      setVehiculos(lista);
    }

    setRepostajes((repData ?? []) as RepostajeVehiculo[]);
    setDepositos((depData ?? []) as DepositoGasoil[]);

    if (mostrarCargando) setCargando(false);
  }, []);

  useEffect(() => {
    void cargarVehiculos(true);
  }, [cargarVehiculos]);

  const mapaDepositos = useMemo(() => {
    const map = new Map<string, DepositoGasoil>();
    depositos.forEach((d) => map.set(d.id, d));
    return map;
  }, [depositos]);

  const resumenGasoleoPorMatricula = useMemo(() => {
    const map = new Map<
      string,
      {
        litros: number;
        importe: number;
        count: number;
        movimientos: Array<{
          id: string;
          fecha: string;
          litros: number;
          precioLitro: number;
          importe: number;
          conductor: string;
          obra: string;
          tipoGas: TipoGasoleo;
          notas: string;
        }>;
      }
    >();

    for (const r of repostajes) {
      const clave = String(r.matricula_o_equipo || "")
        .trim()
        .toUpperCase();
      if (!clave) continue;

      const dep = r.deposito_id ? mapaDepositos.get(r.deposito_id) : undefined;
      const tipoGas = resolverTipoGasoleo(undefined, dep, clave);
      const litros = Number(r.litros || 0);
      const precio = Number(r.precio_litro || 0);
      const importe =
        r.importe_total !== undefined && r.importe_total !== null
          ? Number(r.importe_total)
          : litros * precio;

      const actual = map.get(clave) || {
        litros: 0,
        importe: 0,
        count: 0,
        movimientos: [],
      };

      actual.litros += Number.isFinite(litros) ? litros : 0;
      actual.importe += Number.isFinite(importe) ? importe : 0;
      actual.count += 1;
      actual.movimientos.push({
        id: r.id,
        fecha: formatearFechaCorta(r.fecha),
        litros: Number.isFinite(litros) ? litros : 0,
        precioLitro: Number.isFinite(precio) ? precio : 0,
        importe: Number.isFinite(importe) ? importe : 0,
        conductor: String(r.operario_nombre || "").trim() || "—",
        obra: String(r.obra_nombre || "").trim() || "Reparto horas",
        tipoGas,
        notas: String(r.notas || "").trim(),
      });

      map.set(clave, actual);
    }

    return map;
  }, [repostajes, mapaDepositos]);

  function construirPayload(
    datos: {
      nombre: string;
      matricula: string;
      tipo: string;
      estado: string;
      itv: string;
      notas: string;
    },
    origen: "vehiculos" | "equipos",
    referencia?: Vehiculo
  ) {
    if (origen === "equipos") {
      const payloadEq: Record<string, string | boolean | null> = {
        nombre: datos.nombre,
        codigo_o_matricula: datos.matricula || null,
        categoria: datos.tipo || null,
        activo: datos.estado !== "BAJA",
      };
      if (referencia && "estado" in referencia) {
        payloadEq.estado = datos.estado;
      }
      return payloadEq;
    }

    const muestra = referencia || vehiculos.find((v) => v.origen !== "equipos");
    const payload: Record<string, string | null> = {};

    if (!muestra || "nombre" in muestra) payload.nombre = datos.nombre;
    if (muestra && "denominacion" in muestra && !("nombre" in muestra)) {
      payload.denominacion = datos.nombre;
    }
    if (!muestra || "matricula" in muestra) {
      payload.matricula = datos.matricula || null;
    }
    if (!muestra || "tipo" in muestra) payload.tipo = datos.tipo || null;
    if (muestra && "estado" in muestra) payload.estado = datos.estado;
    else if (muestra && "situacion" in muestra) payload.situacion = datos.estado;
    else if (muestra && "disponibilidad" in muestra) {
      payload.disponibilidad = datos.estado;
    }
    if (!muestra || "itv" in muestra) payload.itv = datos.itv || null;
    if (muestra && "proxima_itv" in muestra && !("itv" in muestra)) {
      payload.proxima_itv = datos.itv || null;
    }
    if (muestra && "notas" in muestra) payload.notas = datos.notas || null;

    return payload;
  }

  function abrirNuevoVehiculo() {
    setFichaVehiculo(null);
    setEditandoId(null);
    setEditandoOrigen("vehiculos");
    setNombreForm("");
    setMatriculaForm("");
    setTipoForm("");
    setEstadoForm("OPERATIVO");
    setItvForm("");
    setNotasForm("");
    setAviso(null);
    setModalAbierto(true);
  }

  function abrirEditarVehiculo(v: Vehiculo) {
    setFichaVehiculo(null);
    setEditandoId(v.id);
    setEditandoOrigen(v.origen || "vehiculos");
    setNombreForm(
      (
        v.nombre ||
        v.denominacion ||
        v.alias ||
        v.vehiculo ||
        v.modelo ||
        ""
      ).trim()
    );
    setMatriculaForm(obtenerMatriculaClave(v));
    setTipoForm(obtenerTipoVisibleVehiculo(v));
    setEstadoForm(obtenerEstadoVehiculo(v));
    const rawItv = (v.itv ?? v.proxima_itv ?? "").trim();
    const fechaItv = parsearFechaItv(rawItv);
    setItvForm(fechaItv && rawItv.includes("-") ? rawItv.slice(0, 10) : rawItv);
    setNotasForm((v.notas || "").trim());
    setAviso(null);
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;
    setModalAbierto(false);
    setEditandoId(null);
  }

  async function guardarVehiculo(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    const nombreLimpio = nombreForm.trim();
    if (!nombreLimpio) {
      setAviso({
        tipo: "error",
        texto: "Escribe la denominación o nombre del vehículo.",
      });
      return;
    }

    setGuardando(true);
    setAviso(null);

    const existente = editandoId
      ? vehiculos.find((item) => item.id === editandoId)
      : undefined;

    const estadoFinal = estadoForm.trim().toUpperCase() || "OPERATIVO";
    const payload = construirPayload(
      {
        nombre: nombreLimpio,
        matricula: matriculaForm.trim().toUpperCase(),
        tipo: tipoForm.trim(),
        estado: estadoFinal,
        itv: itvForm.trim(),
        notas: notasForm.trim(),
      },
      editandoOrigen,
      existente
    );

    if (editandoId) {
      const tablaDestino = editandoOrigen === "equipos" ? "equipos" : "vehiculos";
      const { error } = await supabase
        .from(tablaDestino)
        .update(payload)
        .eq("id", editandoId);

      if (error && error.message.toLowerCase().includes("schema cache")) {
        const sinEstado = { ...payload };
        delete sinEstado.estado;
        delete sinEstado.situacion;
        delete sinEstado.disponibilidad;

        const retry = await supabase
          .from(tablaDestino)
          .update(sinEstado)
          .eq("id", editandoId);

        if (retry.error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo actualizar: ${retry.error.message}`,
          });
          setGuardando(false);
          return;
        }

        const mapa = leerEstadosFallback();
        mapa[String(editandoId)] = estadoFinal;
        guardarEstadosFallback(mapa);
      } else if (error) {
        setAviso({
          tipo: "error",
          texto: `No se pudo actualizar: ${error.message}`,
        });
        setGuardando(false);
        return;
      }

      setAviso({ tipo: "exito", texto: "Vehículo actualizado." });
    } else {
      const { data: insertData, error } = await supabase
        .from("vehiculos")
        .insert(payload)
        .select();

      if (error && error.message.toLowerCase().includes("schema cache")) {
        const sinEstado = { ...payload };
        delete sinEstado.estado;
        delete sinEstado.situacion;
        delete sinEstado.disponibilidad;

        const retry = await supabase
          .from("vehiculos")
          .insert(sinEstado)
          .select();

        if (retry.error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo añadir: ${retry.error.message}`,
          });
          setGuardando(false);
          return;
        }

        const creado = Array.isArray(retry.data) ? retry.data[0] : null;
        if (creado && (creado as Vehiculo).id) {
          const mapa = leerEstadosFallback();
          mapa[String((creado as Vehiculo).id)] = estadoFinal;
          guardarEstadosFallback(mapa);
        }
      } else if (error) {
        setAviso({
          tipo: "error",
          texto: `No se pudo añadir: ${error.message}`,
        });
        setGuardando(false);
        return;
      } else if (Array.isArray(insertData) && insertData[0]) {
        const mapa = leerEstadosFallback();
        mapa[String((insertData[0] as Vehiculo).id)] = estadoFinal;
        guardarEstadosFallback(mapa);
      }

      setAviso({ tipo: "exito", texto: "Vehículo añadido a la flota." });
    }

    await cargarVehiculos(false);
    setGuardando(false);
    setModalAbierto(false);
    setEditandoId(null);
  }

  async function cambiarEstadoRapido(v: Vehiculo, nuevoEstado: string) {
    if (!supabase) return;
    const estadoNorm = nuevoEstado.toUpperCase();
    if (obtenerEstadoVehiculo(v) === estadoNorm) return;

    setOcupadoId(v.id);
    setAviso(null);

    const tablaDestino = v.origen === "equipos" ? "equipos" : "vehiculos";
    const campoEstado =
      v.origen === "equipos"
        ? { activo: estadoNorm !== "BAJA" }
        : "situacion" in v
        ? { situacion: estadoNorm }
        : "disponibilidad" in v
        ? { disponibilidad: estadoNorm }
        : { estado: estadoNorm };

    const { error } = await supabase
      .from(tablaDestino)
      .update(campoEstado)
      .eq("id", v.id);

    if (error && error.message.toLowerCase().includes("schema cache")) {
      const mapa = leerEstadosFallback();
      mapa[String(v.id)] = estadoNorm;
      guardarEstadosFallback(mapa);
    } else if (error) {
      setAviso({
        tipo: "error",
        texto: `No se pudo cambiar el estado: ${error.message}`,
      });
      setOcupadoId(null);
      return;
    }

    setVehiculos((prev) =>
      prev.map((item) =>
        item.id === v.id ? { ...item, estado: estadoNorm } : item
      )
    );
    if (fichaVehiculo?.id === v.id) {
      setFichaVehiculo((prev) =>
        prev ? { ...prev, estado: estadoNorm } : null
      );
    }
    setAviso({
      tipo: "exito",
      texto: `${obtenerNombreVehiculo(v)} → ${estadoNorm}.`,
    });
    setOcupadoId(null);
  }

  async function eliminarVehiculo(v: Vehiculo) {
    if (!supabase) return;
    const nombre = obtenerNombreVehiculo(v);
    if (!window.confirm(`¿Eliminar ${nombre}?`)) return;

    setOcupadoId(v.id);
    setAviso(null);

    const tablaDestino = v.origen === "equipos" ? "equipos" : "vehiculos";
    const { error } = await supabase
      .from(tablaDestino)
      .delete()
      .eq("id", v.id);

    if (error) {
      setAviso({
        tipo: "error",
        texto: `No se pudo eliminar: ${error.message}`,
      });
    } else {
      const mapa = leerEstadosFallback();
      delete mapa[String(v.id)];
      guardarEstadosFallback(mapa);

      setVehiculos((prev) => prev.filter((item) => item.id !== v.id));
      if (fichaVehiculo?.id === v.id) setFichaVehiculo(null);
      setAviso({ tipo: "exito", texto: `${nombre} eliminado.` });
    }

    setOcupadoId(null);
  }

  async function copiarDato(texto: string, etiqueta: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso({ tipo: "exito", texto: `${etiqueta} (${texto}) copiado.` });
    } catch {
      setAviso({ tipo: "error", texto: "No se pudo copiar al portapapeles." });
    }
  }

  const tiposDisponibles = useMemo(() => {
    const setTipos = new Set<string>();
    for (const v of vehiculos) {
      const t = obtenerTipoVisibleVehiculo(v);
      if (t) setTipos.add(t);
    }
    return Array.from(setTipos).sort((a, b) =>
      a.localeCompare(b, "es", { sensitivity: "base" })
    );
  }, [vehiculos]);

  const resumenFlota = useMemo(() => {
    let operativos = 0;
    let taller = 0;
    let alertasItv = 0;

    for (const v of vehiculos) {
      const st = obtenerEstadoVehiculo(v).toLowerCase();
      if (
        st.includes("operativo") ||
        st.includes("activo") ||
        st.includes("disponible")
      ) {
        operativos += 1;
      } else if (
        st.includes("revisión") ||
        st.includes("revision") ||
        st.includes("taller") ||
        st.includes("mantenimiento")
      ) {
        taller += 1;
      }

      const alerta = estadoAlertaItv(v.itv ?? v.proxima_itv);
      if (alerta && (alerta.tipo === "vencida" || alerta.tipo === "proxima")) {
        alertasItv += 1;
      }
    }

    return { total: vehiculos.length, operativos, taller, alertasItv };
  }, [vehiculos]);

  const vehiculosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return vehiculos.filter((v) => {
      const estadoUpper = obtenerEstadoVehiculo(v);
      const tipoUpper = obtenerTipoVisibleVehiculo(v);

      if (filtroEstado !== "TODOS" && estadoUpper !== filtroEstado) return false;
      if (filtroTipo !== "TODOS" && tipoUpper !== filtroTipo) return false;

      if (soloAlertasItv) {
        const alerta = estadoAlertaItv(v.itv ?? v.proxima_itv);
        if (
          !alerta ||
          (alerta.tipo !== "vencida" && alerta.tipo !== "proxima")
        ) {
          return false;
        }
      }

      if (!texto) return true;

      const nombre = obtenerNombreVehiculo(v).toLowerCase();
      const matricula = obtenerMatriculaClave(v).toLowerCase();
      const tipo = tipoUpper.toLowerCase();
      const estado = estadoUpper.toLowerCase();
      const notas = (v.notas || "").toLowerCase();

      return (
        nombre.includes(texto) ||
        matricula.includes(texto) ||
        tipo.includes(texto) ||
        estado.includes(texto) ||
        notas.includes(texto)
      );
    });
  }, [vehiculos, busqueda, filtroEstado, filtroTipo, soloAlertasItv]);

  const detalleGasoleoFicha = useMemo(() => {
    if (!fichaVehiculo) {
      return {
        litros: 0,
        importe: 0,
        count: 0,
        movimientos: [] as Array<{
          id: string;
          fecha: string;
          litros: number;
          precioLitro: number;
          importe: number;
          conductor: string;
          obra: string;
          tipoGas: TipoGasoleo;
          notas: string;
        }>,
      };
    }

    const clave = obtenerMatriculaClave(fichaVehiculo);
    const datos = clave ? resumenGasoleoPorMatricula.get(clave) : undefined;
    if (!datos) {
      return { litros: 0, importe: 0, count: 0, movimientos: [] };
    }

    const filtrados =
      filtroGasoleoFicha === "TODOS"
        ? datos.movimientos
        : datos.movimientos.filter((m) => m.tipoGas === filtroGasoleoFicha);

    const litros = filtrados.reduce((acc, m) => acc + m.litros, 0);
    const importe = filtrados.reduce((acc, m) => acc + m.importe, 0);

    return {
      litros,
      importe,
      count: filtrados.length,
      movimientos: filtrados,
    };
  }, [fichaVehiculo, resumenGasoleoPorMatricula, filtroGasoleoFicha]);

  function descargarCsvFlota() {
    const hoy = new Date().toISOString().slice(0, 10);
    exportarCsvFlota(`vehiculos-${hoy}.csv`, [
      [
        "Denominación",
        "Matrícula",
        "Tipo",
        "Estado",
        "ITV",
        "Litros gasóleo",
        "Importe gasóleo",
        "Notas",
      ],
      ...vehiculosFiltrados.map((v) => {
        const clave = obtenerMatriculaClave(v);
        const gas = clave ? resumenGasoleoPorMatricula.get(clave) : undefined;
        return [
          obtenerNombreVehiculo(v),
          clave,
          obtenerTipoVisibleVehiculo(v),
          obtenerEstadoVehiculo(v),
          formatearItv(v.itv ?? v.proxima_itv) || "",
          String(gas?.litros ?? 0),
          String(gas?.importe ?? 0),
          v.notas || "",
        ];
      }),
    ]);
  }

  const hayFiltrosActivos =
    busqueda.trim() !== "" ||
    filtroEstado !== "TODOS" ||
    filtroTipo !== "TODOS" ||
    soloAlertasItv;

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroEstado("TODOS");
    setFiltroTipo("TODOS");
    setSoloAlertasItv(false);
  }

  return (
    <ModuloShell
      titulo="Vehículos y maquinaria"
      descripcion="Control de flota de camiones, excavadoras, maquinaria, revisiones, ITV y consumos de gasóleo."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-4 tabular-nums text-stone-800`}
      >
        {/* KPIs interactivos */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setFiltroEstado("TODOS");
              setSoloAlertasItv(false);
            }}
            className={`text-left rounded-[26px] border px-4 py-4 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              filtroEstado === "TODOS" && !soloAlertasItv
                ? "bg-white border-indigo-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-stone-400 block">Flota</span>
              <strong className="text-lg font-semibold text-stone-900 mt-0.5 block">
                {resumenFlota.total}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-[#FAF9F6] text-indigo-600">
              <Truck className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFiltroEstado("OPERATIVO");
              setSoloAlertasItv(false);
            }}
            className={`text-left rounded-[26px] border px-4 py-4 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              filtroEstado === "OPERATIVO"
                ? "bg-emerald-50/70 border-emerald-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-emerald-700/80 block">
                Operativos
              </span>
              <strong className="text-lg font-semibold text-emerald-700 mt-0.5 block">
                {resumenFlota.operativos}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-emerald-50/90 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFiltroEstado("TALLER");
              setSoloAlertasItv(false);
            }}
            className={`text-left rounded-[26px] border px-4 py-4 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              filtroEstado === "TALLER"
                ? "bg-amber-50/70 border-amber-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-amber-800/80 block">Taller</span>
              <strong className="text-lg font-semibold text-amber-800 mt-0.5 block">
                {resumenFlota.taller}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-amber-50/90 text-amber-700">
              <Wrench className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSoloAlertasItv((prev) => !prev)}
            className={`text-left rounded-[26px] border px-4 py-4 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              soloAlertasItv
                ? "bg-rose-50/80 border-rose-300"
                : "bg-white/95 border-stone-200/75 hover:bg-[#FAF9F6]"
            }`}
          >
            <div>
              <span className="text-[11px] text-rose-700/80 block">
                Avisos ITV
              </span>
              <strong className="text-lg font-semibold text-rose-700 mt-0.5 block">
                {resumenFlota.alertasItv}
              </strong>
            </div>
            <span className="p-2.5 rounded-2xl bg-rose-50/90 text-rose-600">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </button>
        </section>

        {/* Controles y filtros */}
        <section className="bg-white/95 border border-stone-200/75 rounded-[28px] p-4 space-y-3 text-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar vehículo, matrícula, tipo o notas..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
              <div className="inline-flex rounded-full border border-stone-200/80 bg-[#FAF9F6] p-1">
                <button
                  type="button"
                  onClick={() => setVista("tarjetas")}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    vista === "tarjetas"
                      ? "bg-white text-stone-900 border border-stone-200/70"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" />
                  Tarjetas
                </button>
                <button
                  type="button"
                  onClick={() => setVista("lista")}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    vista === "lista"
                      ? "bg-white text-stone-900 border border-stone-200/70"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <LayoutList className="w-3 h-3" />
                  Lista
                </button>
              </div>

              <button
                type="button"
                onClick={descargarCsvFlota}
                className="inline-flex items-center gap-1 bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 px-3 py-1.5 rounded-full text-[11px] font-medium cursor-pointer"
              >
                <Download className="w-3 h-3 text-stone-500" />
                CSV
              </button>

              <button
                type="button"
                onClick={abrirNuevoVehiculo}
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Añadir vehículo
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["TODOS", ...ESTADOS_VEHICULO] as const).map((est) => (
                <button
                  key={est}
                  type="button"
                  onClick={() => setFiltroEstado(est)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                    filtroEstado === est
                      ? "bg-stone-900 border-stone-900 text-white"
                      : "bg-[#FAF9F6] border-stone-200/80 text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {est === "TODOS" ? "Todos" : est}
                </button>
              ))}

              {tiposDisponibles.length > 0 && (
                <select
                  aria-label="Filtrar por tipo"
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                  className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 focus:outline-none cursor-pointer"
                >
                  <option value="TODOS">Todos los tipos</option>
                  {tiposDisponibles.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              )}

              {hayFiltrosActivos && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="px-2.5 py-1 rounded-full text-[11px] text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>

            <span className="text-[11px] text-stone-400">
              {vehiculosFiltrados.length} de {vehiculos.length} vehículos
            </span>
          </div>
        </section>

        {aviso && (
          <div
            className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-xs font-medium border ${
              aviso.tipo === "exito"
                ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                : "bg-rose-50/90 text-rose-800 border-rose-200/80"
            }`}
          >
            <div className="flex items-center gap-2">
              {aviso.tipo === "exito" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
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

        {/* Contenido principal en tarjetas o lista */}
        {cargando ? (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-10 text-center text-xs text-stone-400">
            Cargando vehículos y maquinaria...
          </div>
        ) : errorCarga ? (
          <div className="bg-rose-50/60 border border-rose-200/80 rounded-[28px] p-10 text-center text-xs text-rose-700">
            No se pudo cargar la flota: {errorCarga}
          </div>
        ) : vehiculosFiltrados.length === 0 ? (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] p-10 text-center space-y-1">
            <p className="text-xs font-semibold text-stone-900">
              No hay vehículos que coincidan con los filtros
            </p>
            <p className="text-xs text-stone-400">
              Añade un vehículo o limpia los filtros para ver los registros.
            </p>
          </div>
        ) : vista === "tarjetas" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {vehiculosFiltrados.map((v) => {
              const nombreVisible = obtenerNombreVehiculo(v);
              const matriculaVisible = obtenerMatriculaClave(v);
              const tipoVisible = obtenerTipoVisibleVehiculo(v);
              const mostrarMatricula =
                matriculaVisible &&
                nombreVisible.toUpperCase() !== matriculaVisible;

              const rawItv = v.itv ?? v.proxima_itv;
              const itvTexto = formatearItv(rawItv);
              const alertaItv = estadoAlertaItv(rawItv);
              const estadoActual = obtenerEstadoVehiculo(v);
              const ocupado = ocupadoId === v.id;
              const resumenGas = matriculaVisible
                ? resumenGasoleoPorMatricula.get(matriculaVisible)
                : undefined;

              return (
                <article
                  key={`${v.origen || "veh"}-${v.id}`}
                  className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 flex flex-col justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setFiltroGasoleoFicha("TODOS");
                            setFichaVehiculo(v);
                          }}
                          className="font-semibold text-stone-900 hover:text-indigo-700 text-sm text-left truncate block max-w-full cursor-pointer"
                        >
                          {nombreVisible}
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {tipoVisible && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-medium ${estiloTipoVehiculo(
                                tipoVisible
                              )}`}
                            >
                              {tipoVisible}
                            </span>
                          )}
                          {mostrarMatricula && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 font-semibold text-[10px]">
                              {matriculaVisible}
                            </span>
                          )}
                        </div>
                      </div>

                      <select
                        aria-label={`Estado de ${nombreVisible}`}
                        value={estadoActual}
                        disabled={ocupado}
                        onChange={(e) =>
                          cambiarEstadoRapido(v, e.target.value)
                        }
                        className={`px-2.5 py-1 rounded-full text-[10px] font-medium border cursor-pointer focus:outline-none shrink-0 ${estiloEstadoVehiculo(
                          estadoActual
                        )}`}
                      >
                        {ESTADOS_VEHICULO.map((est) => (
                          <option key={est} value={est}>
                            {est}
                          </option>
                        ))}
                        {!ESTADOS_VEHICULO.includes(estadoActual) && (
                          <option value={estadoActual}>{estadoActual}</option>
                        )}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarCheck2 className="w-3.5 h-3.5 text-indigo-600" />
                        ITV: {itvTexto || "Sin registrar"}
                      </span>

                      <span className="inline-flex items-center gap-1 text-stone-700 font-medium">
                        <Fuel className="w-3.5 h-3.5 text-amber-600" />
                        {formatearLitros(resumenGas?.litros ?? 0)}
                      </span>
                    </div>

                    {alertaItv &&
                      (alertaItv.tipo === "vencida" ||
                        alertaItv.tipo === "proxima") && (
                        <div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              alertaItv.tipo === "vencida"
                                ? "bg-rose-50/90 text-rose-800 border-rose-200/80"
                                : "bg-amber-50/90 text-amber-800 border-amber-200/80"
                            }`}
                          >
                            {alertaItv.etiqueta}
                          </span>
                        </div>
                      )}

                    {v.notas && (
                      <p className="text-[11px] text-stone-600 bg-[#FAF9F6] border border-stone-200/60 rounded-2xl px-3 py-2 line-clamp-2">
                        {v.notas}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroGasoleoFicha("TODOS");
                        setFichaVehiculo(v);
                      }}
                      className="px-3 py-1 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-stone-700 font-medium cursor-pointer"
                    >
                      Ficha y gasóleo
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => abrirEditarVehiculo(v)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-stone-200/80 bg-white hover:bg-stone-100 text-stone-700 font-medium cursor-pointer disabled:opacity-60"
                      >
                        <Pencil className="w-3 h-3 text-indigo-600" />
                        Editar
                      </button>

                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => eliminarVehiculo(v)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100/80 text-rose-800 font-medium cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3 h-3" />
                        Borrar
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white/95 border border-stone-200/75 rounded-[28px] overflow-hidden">
            <div className="divide-y divide-stone-100">
              {vehiculosFiltrados.map((v) => {
                const nombreVisible = obtenerNombreVehiculo(v);
                const matriculaVisible = obtenerMatriculaClave(v);
                const tipoVisible = obtenerTipoVisibleVehiculo(v);
                const rawItv = v.itv ?? v.proxima_itv;
                const itvTexto = formatearItv(rawItv);
                const estadoActual = obtenerEstadoVehiculo(v);
                const ocupado = ocupadoId === v.id;
                const resumenGas = matriculaVisible
                  ? resumenGasoleoPorMatricula.get(matriculaVisible)
                  : undefined;

                return (
                  <div
                    key={`${v.origen || "veh"}-${v.id}`}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs hover:bg-[#FAF9F6] transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setFiltroGasoleoFicha("TODOS");
                          setFichaVehiculo(v);
                        }}
                        className="font-semibold text-stone-900 hover:text-indigo-700 truncate cursor-pointer"
                      >
                        {nombreVisible}
                      </button>
                      {tipoVisible && (
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${estiloTipoVehiculo(
                            tipoVisible
                          )}`}
                        >
                          {tipoVisible}
                        </span>
                      )}
                      {matriculaVisible &&
                        nombreVisible.toUpperCase() !== matriculaVisible && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-stone-700 text-[10px] font-semibold">
                            {matriculaVisible}
                          </span>
                        )}
                      {itvTexto && (
                        <span className="text-[11px] text-stone-500">
                          ITV: {itvTexto}
                        </span>
                      )}
                      <span className="text-[11px] text-stone-700 font-medium">
                        Gasóleo: {formatearLitros(resumenGas?.litros ?? 0)}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <select
                        aria-label={`Estado de ${nombreVisible}`}
                        value={estadoActual}
                        disabled={ocupado}
                        onChange={(e) =>
                          cambiarEstadoRapido(v, e.target.value)
                        }
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer focus:outline-none ${estiloEstadoVehiculo(
                          estadoActual
                        )}`}
                      >
                        {ESTADOS_VEHICULO.map((est) => (
                          <option key={est} value={est}>
                            {est}
                          </option>
                        ))}
                        {!ESTADOS_VEHICULO.includes(estadoActual) && (
                          <option value={estadoActual}>{estadoActual}</option>
                        )}
                      </select>

                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => abrirEditarVehiculo(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-stone-200/80 bg-white hover:bg-stone-100 text-stone-700 text-[11px] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-indigo-600" />
                        Editar
                      </button>

                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => eliminarVehiculo(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-rose-200/80 bg-rose-50/70 hover:bg-rose-100/80 text-rose-800 text-[11px] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Borrar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Modal de ficha rápida del vehículo + historial de gasóleo */}
      {fichaVehiculo && (
        <div className="fixed inset-0 z-50 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
              <div>
                <span className="text-[11px] text-indigo-600 font-medium block">
                  Ficha del vehículo y gasóleo
                </span>
                <h3 className="text-base font-semibold text-stone-900">
                  {obtenerNombreVehiculo(fichaVehiculo)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFichaVehiculo(null)}
                className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-[26px] border border-stone-200/75 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-stone-400">Estado</span>
                <span
                  className={`px-3 py-0.5 rounded-full text-[11px] font-medium border ${estiloEstadoVehiculo(
                    obtenerEstadoVehiculo(fichaVehiculo)
                  )}`}
                >
                  {obtenerEstadoVehiculo(fichaVehiculo)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-stone-400">Tipo</span>
                <strong className="text-stone-900 font-medium">
                  {obtenerTipoVisibleVehiculo(fichaVehiculo) ||
                    "No especificado"}
                </strong>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-400">Matrícula / código</span>
                {obtenerMatriculaClave(fichaVehiculo) ? (
                  <div className="flex items-center gap-1.5">
                    <strong className="text-stone-900 font-semibold">
                      {obtenerMatriculaClave(fichaVehiculo)}
                    </strong>
                    <button
                      type="button"
                      onClick={() =>
                        void copiarDato(
                          obtenerMatriculaClave(fichaVehiculo),
                          "Matrícula"
                        )
                      }
                      className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-stone-600 cursor-pointer"
                      title="Copiar matrícula"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-stone-400">Sin matrícula</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-stone-400">Próxima ITV</span>
                <strong className="text-stone-900 font-medium">
                  {formatearItv(
                    fichaVehiculo.itv ?? fichaVehiculo.proxima_itv
                  ) || "Sin registrar"}
                </strong>
              </div>

              {fichaVehiculo.notas && (
                <div className="pt-2 border-t border-stone-100 space-y-1">
                  <span className="text-stone-400 inline-flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    Notas de taller / seguro
                  </span>
                  <p className="text-stone-700 bg-[#FAF9F6] rounded-2xl p-3">
                    {fichaVehiculo.notas}
                  </p>
                </div>
              )}
            </div>

            {/* Historial y resumen de gasóleo del vehículo */}
            <div className="bg-white rounded-[26px] border border-stone-200/75 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-stone-900 inline-flex items-center gap-1.5">
                  <Fuel className="w-4 h-4 text-amber-600" />
                  Historial de gasóleo
                </span>

                <div className="inline-flex rounded-full border border-stone-200/80 bg-[#FAF9F6] p-0.5 text-[11px]">
                  {(["TODOS", "GASOIL_A", "GASOIL_B"] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => setFiltroGasoleoFicha(tp)}
                      className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                        filtroGasoleoFicha === tp
                          ? "bg-white text-stone-900 font-medium border border-stone-200/70"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      {tp === "TODOS"
                        ? "Todos"
                        : tp === "GASOIL_A"
                        ? "Gasoil A"
                        : "Gasoil B"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="bg-[#FAF9F6] rounded-2xl px-3 py-2.5 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 block">
                    Repostajes
                  </span>
                  <strong className="text-sm font-semibold text-stone-900">
                    {detalleGasoleoFicha.count}
                  </strong>
                </div>
                <div className="bg-[#FAF9F6] rounded-2xl px-3 py-2.5 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 block">
                    Litros consumidos
                  </span>
                  <strong className="text-sm font-semibold text-stone-900">
                    {formatearLitros(detalleGasoleoFicha.litros)}
                  </strong>
                </div>
                <div className="bg-[#FAF9F6] rounded-2xl px-3 py-2.5 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 block">
                    Coste acumulado
                  </span>
                  <strong className="text-sm font-semibold text-stone-900">
                    {formatearCoste(detalleGasoleoFicha.importe)}
                  </strong>
                </div>
              </div>

              {detalleGasoleoFicha.movimientos.length === 0 ? (
                <p className="text-xs text-stone-400 py-2">
                  No hay repostajes registrados para este vehículo con el filtro
                  actual.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead>
                      <tr className="text-stone-400 border-b border-stone-100">
                        <th className="py-1.5 pr-2 font-medium">Fecha</th>
                        <th className="py-1.5 px-2 font-medium">Gasoil</th>
                        <th className="py-1.5 px-2 font-medium">Conductor</th>
                        <th className="py-1.5 px-2 font-medium">Obra</th>
                        <th className="py-1.5 px-2 text-right font-medium">
                          Litros
                        </th>
                        <th className="py-1.5 pl-2 text-right font-medium">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {detalleGasoleoFicha.movimientos.map((m) => (
                        <tr key={m.id}>
                          <td className="py-1.5 pr-2 text-stone-600 whitespace-nowrap">
                            {m.fecha}
                          </td>
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                m.tipoGas === "GASOIL_B"
                                  ? "bg-indigo-50 text-indigo-800"
                                  : "bg-sky-50 text-sky-800"
                              }`}
                            >
                              {etiquetaGasoleo(m.tipoGas)}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-stone-800 whitespace-nowrap">
                            {m.conductor}
                          </td>
                          <td className="py-1.5 px-2 text-stone-600 whitespace-nowrap">
                            {m.obra}
                          </td>
                          <td className="py-1.5 px-2 text-right font-medium text-stone-900 whitespace-nowrap">
                            {formatearLitros(m.litros)}
                          </td>
                          <td className="py-1.5 pl-2 text-right font-medium text-stone-900 whitespace-nowrap">
                            {formatearCoste(m.importe)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => abrirEditarVehiculo(fichaVehiculo)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de alta / edición */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] w-full max-w-md p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
              <h3 className="text-base font-semibold text-stone-900">
                {editandoId ? "Editar vehículo" : "Añadir vehículo"}
              </h3>
              <button
                type="button"
                onClick={cerrarModal}
                className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={guardarVehiculo} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Denominación o nombre
                </label>
                <input
                  type="text"
                  required
                  value={nombreForm}
                  onChange={(e) => setNombreForm(e.target.value)}
                  placeholder="Ej. Camión bañera, Excavadora 20T..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Matrícula / código
                  </label>
                  <input
                    type="text"
                    value={matriculaForm}
                    onChange={(e) => setMatriculaForm(e.target.value)}
                    placeholder="Ej. 1234ABC"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Tipo
                  </label>
                  <input
                    type="text"
                    value={tipoForm}
                    onChange={(e) => setTipoForm(e.target.value)}
                    placeholder="Ej. Camión, Furgoneta..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Estado
                  </label>
                  <select
                    value={estadoForm}
                    onChange={(e) => setEstadoForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    {ESTADOS_VEHICULO.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Próxima ITV
                  </label>
                  <input
                    type="date"
                    value={itvForm}
                    onChange={(e) => setItvForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notasForm}
                  onChange={(e) => setNotasForm(e.target.value)}
                  placeholder="Revisiones, seguro o obra asignada..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-stone-200/80 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="px-4 py-2 rounded-full bg-white border border-stone-200/80 text-stone-600 font-medium hover:bg-stone-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer disabled:opacity-60"
                >
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModuloShell>
  );
}