"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Play,
  Pause,
  Square,
  MapPin,
  Download,
  ShieldCheck,
  Clock,
  CheckCircle2,
} from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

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

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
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
  return `${String(horas).padStart(2, "0")}h ${String(minutos).padStart(2, "0")}m`;
}

function parsearHoraAFechaHoy(horaStr: string | null | undefined): Date | null {
  if (!horaStr) return null;
  const partes = horaStr.trim().split(":").map(Number);
  if (partes.length < 2 || partes.some((n) => Number.isNaN(n))) return null;
  const hoy = new Date();
  hoy.setHours(partes[0], partes[1], partes[2] || 0, 0);
  return hoy;
}

function calcularEfectivoTexto(reg: RegistroFichaje, ahora: Date | null): string {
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
              (parsearHoraAFechaHoy(reg.pausa_inicio)?.getTime() || ahora.getTime())) /
              1000
          )
        )
      : 0;

  const pausaAcumulada = (reg.pausa_segundos || 0) + pausaActualSeg;
  const brutoSeg = Math.max(0, Math.floor((fin.getTime() - inicio.getTime()) / 1000));
  return formatearHorasEfectivas(brutoSeg - pausaAcumulada);
}

function perteneceAlUsuario(reg: RegistroFichaje, usuario: UsuarioSesion | null): boolean {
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
  const [procesando, setProcesando] = useState(false);

  const [usuarioSesion, setUsuarioSesion] = useState<UsuarioSesion | null>(null);
  const [ahora, setAhora] = useState<Date | null>(null);
  const [estadoJornada, setEstadoJornada] = useState<
    "fuera" | "trabajando" | "pausa"
  >("fuera");
  const [registroActivoId, setRegistroActivoId] = useState<string | null>(null);
  const [horaEntrada, setHoraEntrada] = useState<string | null>(null);
  const [pausaInicio, setPausaInicio] = useState<string | null>(null);
  const [pausaAcumuladaSeg, setPausaAcumuladaSeg] = useState<number>(0);
  const [ubicacionActual, setUbicacionActual] = useState<string>("Sin registrar");
  const [nombreOperario, setNombreOperario] = useState<string>("");

  useEffect(() => {
    setAhora(new Date());
    const intervalo = setInterval(() => {
      setAhora(new Date());
    }, 1000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    let activo = true;

    async function cargarFichajes() {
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
        const rolNormalizado = normalizarRol(String(p.rol || meta.rol || "operario"));

        const nombreFinal =
          nombrePerfil ||
          nombreMeta ||
          (codigoPerfil || codigoMeta ? `${codigoPerfil || codigoMeta}` : "") ||
          (emailUser ? emailUser.split("@")[0] : "Operario");

        infoUsuario = {
          id: user.id,
          email: emailUser,
          nombre: nombreFinal,
          codigo: codigoPerfil || codigoMeta,
          rol: rolNormalizado,
        };

        if (activo) {
          setUsuarioSesion(infoUsuario);
          setNombreOperario((prev) => prev || nombreFinal);
        }
      }

      const { data, error } = await supabase
        .from("fichajes")
        .select("*")
        .order("created_at", { ascending: false });

      if (!activo) return;

      let listaBase: RegistroFichaje[] = [];

      if (!error) {
        listaBase = (data ?? []) as RegistroFichaje[];
      } else {
        const fallback = await supabase.from("fichajes").select("*");
        if (!activo) return;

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
    }

    cargarFichajes();

    return () => {
      activo = false;
    };
  }, []);

  const obtenerUbicacion = (): Promise<string> =>
    new Promise((resolve) => {
      if (typeof navigator !== "undefined" && "geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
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

    const momento = new Date();
    const hora = momento.toLocaleTimeString("es-ES", { hour12: false });
    const fecha = momento.toLocaleDateString("es-ES");
    const coords = await obtenerUbicacion();

    const operarioTexto =
      nombreOperario.trim() ||
      usuarioSesion?.nombre ||
      usuarioSesion?.email ||
      "Operario";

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
      setErrorCarga(`No se pudo registrar la entrada: ${respuesta.error.message}`);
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

    const blob = new Blob([cabecera + filas], {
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

  const esGestion =
    usuarioSesion?.rol === "admin" || usuarioSesion?.rol === "jefe";

  return (
    <ModuloShell
      titulo="Control horario y fichajes"
      descripcion="Registro exclusivo de jornada laboral (entrada, pausas y salida), independiente de albaranes y partes de trabajo."
      soloOperarioPermitido={true}
    >
      <div className="space-y-5">
        <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center lg:text-left w-full lg:w-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FCF9EE] border border-[#E5D6A3] text-[#5C4D1E] text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Registro de jornada · Art. 34.9 Estatuto de los Trabajadores</span>
            </div>

            <p className="text-4xl font-semibold tracking-tight text-[#27272A] tabular-nums pt-1">
              {horaActualTexto}
            </p>
            <p className="text-xs text-[#686870] capitalize">{fechaActualTexto}</p>

            {estadoJornada === "fuera" && (
              <div className="pt-2 max-w-xs mx-auto lg:mx-0">
                <input
                  type="text"
                  value={nombreOperario}
                  onChange={(e) => setNombreOperario(e.target.value)}
                  placeholder="Nombre del operario o empleado"
                  className="w-full text-xs px-3.5 py-2 rounded-xl bg-[#F8F7F4] border border-stone-200 text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                />
              </div>
            )}

            {horaEntrada && (
              <p className="text-xs text-[#5A5A62] pt-1 tabular-nums">
                Entrada registrada a las{" "}
                <span className="font-semibold text-[#27272A]">{horaEntrada}</span>{" "}
                ·{" "}
                <span className="inline-flex items-center gap-1 text-[#686870]">
                  <MapPin className="w-3.5 h-3.5 text-[#7D6A2A]" />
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
                onClick={handleIniciarJornada}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-6 py-3.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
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
                  onClick={handlePausarReanudar}
                  className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-xs border transition-colors cursor-pointer disabled:opacity-60 ${
                    estadoJornada === "pausa"
                      ? "bg-[#F7F1DC] hover:bg-[#EFE5C2] text-[#27272A] border-amber-200"
                      : "bg-[#FCF9EE] hover:bg-[#F7F1DC] text-[#5C4D1E] border-[#E5D6A3]"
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
                  onClick={handleFinalizarJornada}
                  className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-6 py-3.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Fichar salida
                </button>
              </>
            )}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl shadow-[0_2px_10px_-4px_rgba(39,39,42,0.06)] overflow-hidden">
          <div className="p-5 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#27272A]">
                Registro diario de jornada (Conservación obligatoria 4 años)
              </h2>
              <p className="text-xs text-[#686870] mt-0.5">
                {esGestion
                  ? "Registros sincronizados con Supabase, control de pausas y exportación CSV."
                  : "Tus fichajes registrados en Supabase y control de pausas."}
              </p>
            </div>

            {esGestion && (
              <button
                type="button"
                onClick={exportarCSV}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#F7F1DC] hover:bg-[#EFE5C2] text-[#27272A] border border-[#E5D6A3] text-xs font-semibold rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </button>
            )}
          </div>

          {errorCarga && (
            <div className="px-5 py-3 text-xs text-rose-800 bg-rose-50/90 border-b border-rose-200/80">
              {errorCarga}
            </div>
          )}

          {cargando ? (
            <div className="p-10 text-center text-xs text-[#686870]">
              Cargando registros de fichaje desde Supabase...
            </div>
          ) : registros.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#27272A]">
                No hay fichajes registrados todavía para tu usuario
              </p>
              <p className="text-xs text-[#686870]">
                Pulsa &ldquo;Fichar entrada&rdquo; para guardar tu primer registro en Supabase.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FCFBF8] border-b border-stone-200 text-xs font-semibold text-[#686870]">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Operario</th>
                    <th className="py-3 px-4">Fecha</th>
                    <th className="py-3 px-4">Entrada</th>
                    <th className="py-3 px-4">Pausas</th>
                    <th className="py-3 px-4">Salida</th>
                    <th className="py-3 px-4">Efectivo</th>
                    <th className="py-3 px-4">Ubicación</th>
                    <th className="py-3 px-4">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9] text-xs">
                  {registros.map((reg) => {
                    const pausaTexto =
                      reg.pausa_total || formatearDuracion(reg.pausa_segundos || 0);
                    const efectivoTexto = calcularEfectivoTexto(reg, ahora);
                    const estadoTexto = reg.estado || "Registrado";

                    return (
                      <tr
                        key={reg.id}
                        className="hover:bg-[#FCF9EE]/60 transition-colors"
                      >
                        <td className="py-3.5 px-4 text-xs text-[#686870]">
                          {reg.id}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#27272A]">
                          {reg.operario || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-[#5A5A62]">
                          {reg.fecha || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-[#27272A]">
                          {reg.entrada || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-[#686870]">
                          {pausaTexto}
                        </td>
                        <td className="py-3.5 px-4 text-[#27272A]">
                          {reg.salida || "—"}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#27272A]">
                          {efectivoTexto}
                        </td>
                        <td className="py-3.5 px-4 text-[#686870]">
                          <span className="inline-flex items-center gap-1 max-w-[200px] truncate">
                            <MapPin className="w-3.5 h-3.5 text-[#7D6A2A] shrink-0" />
                            <span className="truncate">
                              {reg.ubicacion || "Sin registrar"}
                            </span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                              estadoTexto === "En jornada"
                                ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                                : estadoTexto === "En pausa"
                                ? "bg-[#F7F1DC] text-[#5C4D1E] border-[#E5D6A3]"
                                : "bg-[#F8F7F4] text-[#5A5A62] border-stone-200"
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModuloShell>
  );
}
