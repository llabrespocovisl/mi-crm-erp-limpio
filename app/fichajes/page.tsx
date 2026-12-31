"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Play,
  Pause,
  Square,
  MapPin,
  Download,
  ShieldCheck,
  Clock,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";

interface UsuarioSesion {
  id: string;
  email: string;
  nombre: string;
  codigo: string;
  rol: RolInterno;
}

interface RegistroFichaje {
  id: string;
  user_id?: string | null;
  operario?: string | null;
  fecha?: string | null;
  entrada?: string | null;
  pausa_inicio?: string | null;
  pausa_total?: string | null;
  pausa_segundos?: number | null;
  salida?: string | null;
  total_efectivo?: string | null;
  ubicacion?: string | null;
  estado?: string | null;
  created_at?: string | null;
}

const STORAGE_AVISOS_ERROR_KEY = "avisos_error_fichajes_v1";

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function guardarAvisoErrorLocal(payload: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_AVISOS_ERROR_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
    const next = [payload, ...(Array.isArray(prev) ? prev : [])].slice(0, 60);
    window.localStorage.setItem(STORAGE_AVISOS_ERROR_KEY, JSON.stringify(next));
  } catch {
    // Ignorar errores de cuota
  }
}

function formatearDuracion(segundosTotales: number): string {
  const seg = Math.max(0, Math.floor(segundosTotales));
  const horas = Math.floor(seg / 3600);
  const minutos = Math.floor((seg % 3600) / 60);
  const restoSeg = seg % 60;
  return [
    String(horas).padStart(2, "0"),
    String(minutos).padStart(2, "0"),
    String(restoSeg).padStart(2, "0"),
  ].join(":");
}

function formatearHorasEfectivas(segundosEfectivos: number): string {
  const minTotales = Math.max(0, Math.floor(segundosEfectivos / 60));
  const horas = Math.floor(minTotales / 60);
  const minutos = minTotales % 60;
  return `${String(horas).padStart(2, "0")}h ${String(minutos).padStart(
    2,
    "0"
  )}m`;
}

function parsearHoraAFechaHoy(horaStr: string | null | undefined): Date | null {
  if (!horaStr) return null;
  const partes = horaStr.trim().split(":").map(Number);
  if (partes.length < 2 || partes.some((n) => Number.isNaN(n))) return null;
  const hoy = new Date();
  hoy.setHours(partes[0], partes[1], partes[2] || 0, 0);
  return hoy;
}

function calcularEfectivoTexto(
  reg: RegistroFichaje,
  ahora: Date | null
): string {
  if (reg.total_efectivo) return reg.total_efectivo;
  if (!ahora) return "—";
  const inicio = parsearHoraAFechaHoy(reg.entrada);
  if (!inicio) return "—";

  const fin =
    reg.salida && reg.salida !== "En curso"
      ? parsearHoraAFechaHoy(reg.salida) || ahora
      : ahora;

  const pausaActualSeg =
    reg.estado === "En pausa" && reg.pausa_inicio
      ? Math.max(
          0,
          Math.floor(
            (ahora.getTime() -
              (parsearHoraAFechaHoy(reg.pausa_inicio)?.getTime() ||
                ahora.getTime())) /
              1000
          )
        )
      : 0;

  const pausaAcumulada = (reg.pausa_segundos || 0) + pausaActualSeg;
  const brutoSeg = Math.max(
    0,
    Math.floor((fin.getTime() - inicio.getTime()) / 1000)
  );
  return formatearHorasEfectivas(brutoSeg - pausaAcumulada);
}

function perteneceAlUsuario(
  reg: RegistroFichaje,
  usuario: UsuarioSesion | null
): boolean {
  if (!usuario) return false;
  if (usuario.rol === "admin" || usuario.rol === "jefe") return true;

  if (reg.user_id && String(reg.user_id) === String(usuario.id)) {
    return true;
  }

  const opReg = (reg.operario || "").trim().toLowerCase();
  if (!opReg) return false;

  const candidatos = [
    usuario.nombre,
    usuario.codigo,
    usuario.email,
    usuario.email.split("@")[0] || "",
  ]
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);

  return candidatos.some((cand) => opReg === cand || opReg.includes(cand));
}

export default function FichajesPage() {
  const [registros, setRegistros] = useState<RegistroFichaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [avisoOk, setAvisoOk] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const [usuarioSesion, setUsuarioSesion] = useState<UsuarioSesion | null>(
    null
  );
  const [ahora, setAhora] = useState<Date | null>(null);
  const [estadoJornada, setEstadoJornada] = useState<
    "fuera" | "trabajando" | "pausa"
  >("fuera");
  const [registroActivoId, setRegistroActivoId] = useState<string | null>(null);
  const [horaEntrada, setHoraEntrada] = useState<string | null>(null);
  const [pausaInicio, setPausaInicio] = useState<string | null>(null);
  const [pausaAcumuladaSeg, setPausaAcumuladaSeg] = useState<number>(0);
  const [ubicacionActual, setUbicacionActual] =
    useState<string>("Sin registrar");
  const [nombreOperario, setNombreOperario] = useState<string>("");

  const [itemAvisoError, setItemAvisoError] = useState<RegistroFichaje | null>(
    null
  );
  const [motivoError, setMotivoError] = useState("");

  const [flotandoReloj, setFlotandoReloj] = useState(false);
  const [flotandoTabla, setFlotandoTabla] = useState(false);

  const esGestion =
    usuarioSesion?.rol === "admin" || usuarioSesion?.rol === "jefe";
  const esOperario = usuarioSesion?.rol === "operario";

  useEffect(() => {
    setAhora(new Date());
    const intervalo = setInterval(() => {
      setAhora(new Date());
    }, 1000);
    return () => clearInterval(intervalo);
  }, []);

  const cargarFichajes = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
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
        (codigoPerfil || codigoMeta ? `${codigoPerfil || codigoMeta}` : "") ||
        (emailUser ? emailUser.split("@")[0] : "");

      infoUsuario = {
        id: user.id,
        email: emailUser,
        nombre: nombreFinal,
        codigo: codigoPerfil || codigoMeta,
        rol: rolNormalizado,
      };

      setUsuarioSesion(infoUsuario);
      setNombreOperario((prev) => prev || nombreFinal);
    }

    const { data, error } = await supabase
      .from("fichajes")
      .select("*")
      .order("created_at", { ascending: false });

    let listaBase: RegistroFichaje[] = [];

    if (!error) {
      listaBase = (data ?? []) as RegistroFichaje[];
    } else {
      const fallback = await supabase.from("fichajes").select("*");
      if (!fallback.error) {
        listaBase = (fallback.data ?? []) as RegistroFichaje[];
      } else {
        setErrorCarga(fallback.error.message);
        setRegistros([]);
        setCargando(false);
        return;
      }
    }

    const listaFiltrada = infoUsuario
      ? listaBase.filter((reg) => perteneceAlUsuario(reg, infoUsuario))
      : [];

    setRegistros(listaFiltrada);

    const abierto = listaFiltrada.find(
      (item) => item.estado === "En jornada" || item.estado === "En pausa"
    );

    if (abierto) {
      setRegistroActivoId(String(abierto.id));
      setHoraEntrada(abierto.entrada || null);
      setPausaInicio(abierto.pausa_inicio || null);
      setPausaAcumuladaSeg(abierto.pausa_segundos || 0);
      setUbicacionActual(abierto.ubicacion || "Sin registrar");
      setEstadoJornada(abierto.estado === "En pausa" ? "pausa" : "trabajando");
    } else {
      setRegistroActivoId(null);
      setHoraEntrada(null);
      setPausaInicio(null);
      setPausaAcumuladaSeg(0);
      setEstadoJornada("fuera");
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarFichajes();
  }, [cargarFichajes]);

  const obtenerUbicacion = (): Promise<string> =>
    new Promise((resolve) => {
      if (typeof navigator !== "undefined" && "geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = `${pos.coords.latitude.toFixed(
              4
            )}, ${pos.coords.longitude.toFixed(4)}`;
            setUbicacionActual(coords);
            resolve(coords);
          },
          () => {
            setUbicacionActual("GPS no autorizado");
            resolve("GPS no autorizado");
          }
        );
      } else {
        setUbicacionActual("Dispositivo sin GPS");
        resolve("Dispositivo sin GPS");
      }
    });

  const handleIniciarJornada = async () => {
    if (procesando) return;
    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
      return;
    }
    setProcesando(true);
    setErrorCarga(null);
    setAvisoOk(null);

    const momento = new Date();
    const hora = momento.toLocaleTimeString("es-ES", { hour12: false });
    const fecha = momento.toLocaleDateString("es-ES");
    const coords = await obtenerUbicacion();

    const operarioTexto = esOperario
      ? usuarioSesion?.nombre || usuarioSesion?.email || "Operario"
      : nombreOperario.trim() ||
        usuarioSesion?.nombre ||
        usuarioSesion?.email ||
        "";

    const payloadConUsuario: Record<string, unknown> = {
      operario: operarioTexto,
      fecha,
      entrada: hora,
      pausa_inicio: null,
      pausa_segundos: 0,
      pausa_total: "00:00:00",
      salida: "En curso",
      total_efectivo: null,
      ubicacion: coords,
      estado: "En jornada",
    };

    if (usuarioSesion?.id) {
      payloadConUsuario.user_id = usuarioSesion.id;
    }

    let respuesta = await supabase
      .from("fichajes")
      .insert(payloadConUsuario)
      .select("*")
      .single();

    if (
      respuesta.error &&
      String(respuesta.error.message || "").toLowerCase().includes("user_id")
    ) {
      const { user_id: _omitido, ...payloadSinUserId } = payloadConUsuario;
      respuesta = await supabase
        .from("fichajes")
        .insert(payloadSinUserId)
        .select("*")
        .single();
    }

    if (respuesta.error) {
      setErrorCarga(
        `No se pudo registrar la entrada: ${respuesta.error.message}`
      );
      setProcesando(false);
      return;
    }

    const creado = respuesta.data as RegistroFichaje;
    setRegistroActivoId(String(creado.id));
    setHoraEntrada(hora);
    setPausaInicio(null);
    setPausaAcumuladaSeg(0);
    setEstadoJornada("trabajando");
    setRegistros((prev) => [creado, ...prev]);
    setAvisoOk("Entrada registrada correctamente.");
    setProcesando(false);
  };

  const handlePausarReanudar = async () => {
    if (!registroActivoId || procesando) return;
    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
      return;
    }
    setProcesando(true);
    setErrorCarga(null);

    const momento = new Date();
    const horaAhora = momento.toLocaleTimeString("es-ES", { hour12: false });

    if (estadoJornada === "trabajando") {
      const { error } = await supabase
        .from("fichajes")
        .update({
          estado: "En pausa",
          pausa_inicio: horaAhora,
        })
        .eq("id", registroActivoId);

      if (error) {
        setErrorCarga(`No se pudo iniciar la pausa: ${error.message}`);
        setProcesando(false);
        return;
      }

      setPausaInicio(horaAhora);
      setEstadoJornada("pausa");
      setRegistros((prev) =>
        prev.map((r) =>
          String(r.id) === registroActivoId
            ? { ...r, estado: "En pausa", pausa_inicio: horaAhora }
            : r
        )
      );
    } else if (estadoJornada === "pausa") {
      const inicioPausaDate = parsearHoraAFechaHoy(pausaInicio) || momento;
      const tramoSeg = Math.max(
        0,
        Math.floor((momento.getTime() - inicioPausaDate.getTime()) / 1000)
      );
      const nuevaPausaTotalSeg = pausaAcumuladaSeg + tramoSeg;
      const pausaFormateada = formatearDuracion(nuevaPausaTotalSeg);

      const { error } = await supabase
        .from("fichajes")
        .update({
          estado: "En jornada",
          pausa_inicio: null,
          pausa_segundos: nuevaPausaTotalSeg,
          pausa_total: pausaFormateada,
        })
        .eq("id", registroActivoId);

      if (error) {
        setErrorCarga(`No se pudo reanudar la jornada: ${error.message}`);
        setProcesando(false);
        return;
      }

      setPausaAcumuladaSeg(nuevaPausaTotalSeg);
      setPausaInicio(null);
      setEstadoJornada("trabajando");
      setRegistros((prev) =>
        prev.map((r) =>
          String(r.id) === registroActivoId
            ? {
                ...r,
                estado: "En jornada",
                pausa_inicio: null,
                pausa_segundos: nuevaPausaTotalSeg,
                pausa_total: pausaFormateada,
              }
            : r
        )
      );
    }

    setProcesando(false);
  };

  const handleFinalizarJornada = async () => {
    if (!registroActivoId || procesando) return;
    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
      return;
    }
    setProcesando(true);
    setErrorCarga(null);

    const momento = new Date();
    const horaSalida = momento.toLocaleTimeString("es-ES", { hour12: false });

    let pausaFinalSeg = pausaAcumuladaSeg;
    if (estadoJornada === "pausa" && pausaInicio) {
      const inicioPausaDate = parsearHoraAFechaHoy(pausaInicio) || momento;
      pausaFinalSeg += Math.max(
        0,
        Math.floor((momento.getTime() - inicioPausaDate.getTime()) / 1000)
      );
    }

    const inicioDate = parsearHoraAFechaHoy(horaEntrada) || momento;
    const brutoSeg = Math.max(
      0,
      Math.floor((momento.getTime() - inicioDate.getTime()) / 1000)
    );
    const efectivoTexto = formatearHorasEfectivas(brutoSeg - pausaFinalSeg);
    const pausaTexto = formatearDuracion(pausaFinalSeg);

    const { error } = await supabase
      .from("fichajes")
      .update({
        salida: horaSalida,
        pausa_inicio: null,
        pausa_segundos: pausaFinalSeg,
        pausa_total: pausaTexto,
        total_efectivo: efectivoTexto,
        estado: "Finalizado",
      })
      .eq("id", registroActivoId);

    if (error) {
      setErrorCarga(`No se pudo finalizar la jornada: ${error.message}`);
      setProcesando(false);
      return;
    }

    setRegistros((prev) =>
      prev.map((r) =>
        String(r.id) === registroActivoId
          ? {
              ...r,
              salida: horaSalida,
              pausa_inicio: null,
              pausa_segundos: pausaFinalSeg,
              pausa_total: pausaTexto,
              total_efectivo: efectivoTexto,
              estado: "Finalizado",
            }
          : r
      )
    );

    setEstadoJornada("fuera");
    setRegistroActivoId(null);
    setHoraEntrada(null);
    setPausaInicio(null);
    setPausaAcumuladaSeg(0);
    setAvisoOk("Jornada finalizada y guardada.");
    setProcesando(false);
  };

  const handleEnviarAvisoError = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemAvisoError || procesando) return;
    setProcesando(true);
    setErrorCarga(null);

    const resumen = `Fichaje de ${itemAvisoError.operario || "Operario"} (${
      itemAvisoError.fecha || "—"
    } · Entrada ${itemAvisoError.entrada || "—"} / Salida ${
      itemAvisoError.salida || "—"
    })`;
    const motivoLimpio =
      motivoError.trim() ||
      "Fichaje registrado por error; solicito revisión o borrado.";

    const payloadAviso: Record<string, unknown> = {
      id: `err-fic-${Date.now()}`,
      solicitado_por:
        usuarioSesion?.nombre || usuarioSesion?.email || "Operario",
      tabla_origen: "fichajes",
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
    setAvisoOk(`Aviso de error enviado para: ${resumen}.`);
    setProcesando(false);
  };

  const exportarCSV = () => {
    const cabecera =
      "ID Registro,Operario,Fecha,Hora Entrada,Pausas,Hora Salida,Horas Efectivas,Geolocalizacion,Estado\n";
    const filas = registros
      .map((r) => {
        const pausaCol =
          r.pausa_total || formatearDuracion(r.pausa_segundos || 0);
        const efectivoCol = calcularEfectivoTexto(r, ahora);
        return `"${r.id}","${r.operario || ""}","${r.fecha || ""}","${
          r.entrada || ""
        }","${pausaCol}","${r.salida || ""}","${efectivoCol}","${
          r.ubicacion || ""
        }","${r.estado || ""}"`;
      })
      .join("\n");

    const blob = new Blob(["\uFEFF" + cabecera + filas], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const fechaArchivo = (ahora ?? new Date()).toISOString().slice(0, 10);
    link.setAttribute("download", `Registro_Horario_${fechaArchivo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const horaActualTexto = ahora
    ? ahora.toLocaleTimeString("es-ES", { hour12: false })
    : "--:--:--";
  const fechaActualTexto = ahora
    ? ahora.toLocaleDateString("es-ES", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "Cargando fecha...";

  return (
    <ModuloShell
      titulo="Control horario y fichajes"
      descripcion="Registro exclusivo de jornada laboral (entrada, pausas y salida), independiente de albaranes y partes de trabajo."
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-6 overflow-x-hidden`}
      >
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

        <div
          onMouseEnter={() => setFlotandoReloj(true)}
          onMouseLeave={() => setFlotandoReloj(false)}
          style={{
            boxShadow: flotandoReloj
              ? "0 34px 64px -10px rgba(79, 70, 229, 0.34), 0 18px 32px -6px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)"
              : "0 24px 48px -12px rgba(79, 70, 229, 0.22), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className={`bg-gradient-to-br from-indigo-50/85 via-white to-amber-50/60 rounded-[36px] p-6 sm:p-7 flex flex-col lg:flex-row items-center justify-between gap-6 transition-all duration-200 ${
            flotandoReloj
              ? "-translate-y-1 scale-[1.008]"
              : "translate-y-0 scale-100"
          }`}
        >
          <div className="space-y-1.5 text-center lg:text-left w-full lg:w-auto">
            <div
              style={{
                boxShadow: "0 6px 14px -6px rgba(217, 119, 6, 0.25)",
              }}
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-100/90 text-amber-900 text-xs font-medium"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                Registro de jornada · Art. 34.9 Estatuto de los Trabajadores
              </span>
            </div>

            <p className="text-4xl font-semibold tracking-tight text-slate-800 tabular-nums pt-1">
              {horaActualTexto}
            </p>
            <p className="text-xs text-slate-500 capitalize">
              {fechaActualTexto}
            </p>

            {estadoJornada === "fuera" && (
              <div className="pt-2 max-w-xs mx-auto lg:mx-0">
                <input
                  type="text"
                  disabled={esOperario}
                  value={
                    esOperario
                      ? usuarioSesion?.nombre || usuarioSesion?.email || ""
                      : nombreOperario
                  }
                  onChange={(e) => setNombreOperario(e.target.value)}
                  placeholder="Nombre del operario o empleado"
                  className="w-full text-xs px-4 py-2.5 rounded-full bg-white disabled:bg-slate-50 text-slate-800 disabled:text-slate-600 placeholder:text-slate-400 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05),0_10px_20px_-10px_rgba(79,70,229,0.22)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all"
                />
              </div>
            )}

            {horaEntrada && (
              <p className="text-xs text-slate-600 pt-1 tabular-nums">
                Entrada registrada a las{" "}
                <span className="font-semibold text-slate-800">
                  {horaEntrada}
                </span>{" "}
                ·{" "}
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                  {ubicacionActual}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {estadoJornada === "fuera" && (
              <button
                type="button"
                disabled={procesando}
                onClick={() => {
                  void handleIniciarJornada();
                }}
                style={{
                  boxShadow:
                    "0 12px 26px -8px rgba(5, 150, 105, 0.42), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 hover:-translate-y-0.5 disabled:opacity-60 text-white px-6 py-3.5 rounded-full font-semibold text-xs transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Fichar entrada
              </button>
            )}

            {estadoJornada !== "fuera" && (
              <>
                <button
                  type="button"
                  disabled={procesando}
                  onClick={() => {
                    void handlePausarReanudar();
                  }}
                  style={{
                    boxShadow:
                      "0 10px 22px -8px rgba(217, 119, 6, 0.32), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-full font-semibold text-xs hover:-translate-y-0.5 transition-all cursor-pointer disabled:opacity-60 ${
                    estadoJornada === "pausa"
                      ? "bg-amber-200 hover:bg-amber-300/80 text-amber-950"
                      : "bg-amber-100 hover:bg-amber-200/80 text-amber-900"
                  }`}
                >
                  {estadoJornada === "pausa" ? (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      Reanudar jornada
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" />
                      Pausa / Descanso
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={procesando}
                  onClick={() => {
                    void handleFinalizarJornada();
                  }}
                  style={{
                    boxShadow:
                      "0 12px 26px -8px rgba(225, 29, 72, 0.42), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 hover:-translate-y-0.5 disabled:opacity-60 text-white px-6 py-3.5 rounded-full font-semibold text-xs transition-all cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Fichar salida
                </button>
              </>
            )}
          </div>
        </div>

        <div
          onMouseEnter={() => setFlotandoTabla(true)}
          onMouseLeave={() => setFlotandoTabla(false)}
          style={{
            boxShadow: flotandoTabla
              ? "0 32px 62px -12px rgba(2, 132, 199, 0.28), 0 16px 30px -8px rgba(15, 23, 42, 0.13), inset 0 1px 0 rgba(255, 255, 255, 1)"
              : "0 24px 48px -14px rgba(2, 132, 199, 0.20), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className="bg-white rounded-[36px] overflow-hidden transition-all duration-200"
        >
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium text-slate-800">
                Registro diario de jornada (Conservación obligatoria 4 años)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {esGestion
                  ? "Registros sincronizados con Supabase, control de pausas y exportación CSV."
                  : "Tus fichajes registrados en Supabase y control de pausas."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                disabled={cargando || procesando}
                onClick={() => {
                  void cargarFichajes();
                }}
                style={{
                  boxShadow:
                    "0 8px 18px -6px rgba(2, 132, 199, 0.26), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-100 hover:bg-sky-200/80 hover:-translate-y-0.5 disabled:opacity-50 text-sky-800 text-xs font-medium rounded-full transition-all cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                />
                <span>Actualizar</span>
              </button>

              {esGestion && (
                <button
                  type="button"
                  onClick={exportarCSV}
                  style={{
                    boxShadow:
                      "0 8px 18px -6px rgba(217, 119, 6, 0.28), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-100 hover:bg-amber-200/80 hover:-translate-y-0.5 text-amber-900 text-xs font-medium rounded-full transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV
                </button>
              )}
            </div>
          </div>

          {errorCarga && (
            <div className="px-6 py-3 text-xs text-rose-800 bg-rose-50/90 border-b border-rose-200/80">
              {errorCarga}
            </div>
          )}

          {cargando ? (
            <div className="p-10 text-center text-xs text-slate-400">
              Cargando registros de fichaje desde Supabase...
            </div>
          ) : registros.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-medium text-slate-800">
                No hay fichajes registrados todavía para tu usuario
              </p>
              <p className="text-xs text-slate-400">
                Pulsa &ldquo;Fichar entrada&rdquo; para guardar tu primer
                registro en Supabase.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Operario</th>
                    <th className="py-3 px-4">Fecha</th>
                    <th className="py-3 px-4">Entrada</th>
                    <th className="py-3 px-4">Pausas</th>
                    <th className="py-3 px-4">Salida</th>
                    <th className="py-3 px-4">Efectivo</th>
                    <th className="py-3 px-4">Ubicación</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Aviso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {registros.map((reg) => {
                    const pausaTexto =
                      reg.pausa_total ||
                      formatearDuracion(reg.pausa_segundos || 0);
                    const efectivoTexto = calcularEfectivoTexto(reg, ahora);
                    const estadoTexto = reg.estado || "Registrado";

                    return (
                      <tr
                        key={reg.id}
                        className="hover:bg-indigo-50/40 transition-colors"
                      >
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {reg.id}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {reg.operario || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {reg.fecha || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800">
                          {reg.entrada || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {pausaTexto}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800">
                          {reg.salida || "—"}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {efectivoTexto}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          <span className="inline-flex items-center gap-1 max-w-[200px] truncate">
                            <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span className="truncate">
                              {reg.ubicacion || "Sin registrar"}
                            </span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[11px] font-medium ${
                              estadoTexto === "En jornada"
                                ? "bg-emerald-100 text-emerald-700"
                                : estadoTexto === "En pausa"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {estadoTexto === "Finalizado" ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            {estadoTexto}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={procesando}
                            onClick={() => {
                              setItemAvisoError(reg);
                              setMotivoError("");
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/80 text-[11px] font-medium cursor-pointer"
                          >
                            <AlertTriangle className="w-3 h-3 text-amber-800" />
                            <span>Avisar error</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {itemAvisoError && (
          <div className="fixed inset-0 bg-slate-900/25 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] max-w-md w-full p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Avisar de error en fichaje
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
                    {itemAvisoError.operario || "Operario"} ·{" "}
                    {itemAvisoError.fecha || "—"} ({itemAvisoError.entrada || "—"} -{" "}
                    {itemAvisoError.salida || "—"})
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
                    placeholder="Ej. Olvidé fichar salida, duplicado o fichaje por error..."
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
                    {procesando ? "Enviando..." : "Enviar aviso"}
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