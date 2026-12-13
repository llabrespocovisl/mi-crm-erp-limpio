"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Fuel,
  Plus,
  Search,
  Droplets,
  RefreshCw,
  CheckCircle2,
  X,
  Gauge,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

type RolInterno = "admin" | "jefe" | "operario";

interface Deposito {
  id: string;
  codigo: string;
  nombre: string;
  tipo_gasoleo: string;
  capacidad_litros: number;
  saldo_litros: number;
  precio_litro_actual: number;
}

interface Equipo {
  id: string;
  codigo_o_matricula: string;
  nombre: string;
  categoria: string;
  tipo_gasoleo: string;
}

interface CargaGasoil {
  id: string;
  deposito_id: string;
  fecha: string;
  litros: number;
  precio_litro: number;
  importe_total?: number | null;
  notas: string | null;
  creado_en?: string | null;
}

interface Repostaje {
  id: string;
  deposito_id: string;
  fecha: string;
  matricula_o_equipo: string;
  operario_nombre: string | null;
  obra_nombre: string | null;
  litros: number;
  precio_litro: number;
  importe_total: number;
  notas: string | null;
  creado_en?: string | null;
}

interface MovimientoBase {
  id: string;
  deposito_id: string;
  fechaRaw: string;
  fechaTexto: string;
  tipoOperacion: "COMPRA" | "REPOSTAJE";
  conductor: string;
  matricula: string;
  codObra: string;
  litros: number;
  precioLitro: number;
  total: number;
  observaciones: string;
  ordenTs: number;
}

const INPUT_PILL =
  "w-full text-xs px-3.5 py-2.5 rounded-full bg-slate-50 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05),0_10px_20px_-10px_rgba(79,70,229,0.20)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all";

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function formatearFecha(raw: string | null | undefined): string {
  if (!raw) return "";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function timestampFecha(raw: string | null | undefined): number {
  if (!raw) return 0;
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function formatearLitros(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} L`;
}

function formatearNumeroPlano(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  return num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatearCoste(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function FilaMovimientoFlotante({
  mov,
  idx,
}: {
  mov: MovimientoBase;
  idx: number;
}) {
  const [flotando, setFlotando] = useState(false);
  const esCompra = mov.tipoOperacion === "COMPRA";

  const gradientes = [
    "from-indigo-50/75 via-white to-white",
    "from-sky-50/75 via-white to-white",
    "from-emerald-50/75 via-white to-white",
  ];
  const gradienteFila = esCompra
    ? "from-amber-50/90 via-white to-white"
    : gradientes[idx % gradientes.length];

  return (
    <tr
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: flotando
          ? "0 26px 48px -12px rgba(79, 70, 229, 0.28), 0 12px 24px -6px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1)"
          : "0 16px 34px -12px rgba(15, 23, 42, 0.09), 0 6px 14px -6px rgba(79, 70, 229, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)",
      }}
      className={`bg-gradient-to-r ${gradienteFila} transition-all duration-200 ${
        flotando ? "-translate-y-0.5 scale-[1.003]" : "translate-y-0 scale-100"
      }`}
    >
      <td className="py-3 pl-4 pr-3 rounded-l-full text-slate-600 whitespace-nowrap">
        {mov.fechaTexto || "—"}
      </td>
      <td className="py-3 px-3 whitespace-nowrap">
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-medium ${
            esCompra
              ? "bg-amber-100 text-amber-900"
              : "bg-emerald-100 text-emerald-800"
          }`}
        >
          {mov.tipoOperacion}
        </span>
      </td>
      <td className="py-3 px-3 font-medium text-slate-800 whitespace-nowrap">
        {mov.conductor || "—"}
      </td>
      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
        {mov.matricula || "—"}
      </td>
      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
        {mov.codObra || "—"}
      </td>
      <td className="py-3 px-3 text-right font-medium text-slate-800 whitespace-nowrap">
        {formatearNumeroPlano(mov.litros)}
      </td>
      <td className="py-3 px-3 text-right text-slate-600 whitespace-nowrap">
        {formatearCoste(mov.precioLitro)}
      </td>
      <td className="py-3 px-3 text-right font-medium text-slate-800 whitespace-nowrap">
        {formatearCoste(mov.total)}
      </td>
      <td className="py-3 pl-3 pr-4 rounded-r-full text-slate-500 max-w-[220px] truncate">
        {mov.observaciones || "—"}
      </td>
    </tr>
  );
}

export default function GasoleoPage() {
  const [rolUsuario, setRolUsuario] = useState<RolInterno>("operario");
  const [nombreSesion, setNombreSesion] = useState<string>("");

  const [depositos, setDepositos] = useState<Deposito[]>([]);
  const [depositoSeleccionadoId, setDepositoSeleccionadoId] =
    useState<string>("todos");
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [cargas, setCargas] = useState<CargaGasoil[]>([]);
  const [repostajes, setRepostajes] = useState<Repostaje[]>([]);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<
    "TODOS" | "COMPRA" | "REPOSTAJE"
  >("TODOS");
  const [panelActivo, setPanelActivo] = useState<
    "ninguno" | "repostaje" | "carga"
  >("ninguno");

  const [flotandoControl, setFlotandoControl] = useState(false);
  const [flotandoBarra, setFlotandoBarra] = useState(false);
  const [flotandoOperario, setFlotandoOperario] = useState(false);

  // Formulario repostaje
  const [repDepositoId, setRepDepositoId] = useState("");
  const [repFecha, setRepFecha] = useState("");
  const [repMatricula, setRepMatricula] = useState("");
  const [repOperario, setRepOperario] = useState("");
  const [repObra, setRepObra] = useState("");
  const [repLitros, setRepLitros] = useState("");
  const [repPrecioLitro, setRepPrecioLitro] = useState("1.53");
  const [repNotas, setRepNotas] = useState("");

  // Formulario carga depósito (solo admin / jefe)
  const [cargaDepositoId, setCargaDepositoId] = useState("");
  const [cargaFecha, setCargaFecha] = useState("");
  const [cargaLitros, setCargaLitros] = useState("4000");
  const [cargaPrecioLitro, setCargaPrecioLitro] = useState("1.53");
  const [cargaNotas, setCargaNotas] = useState("");

  const esGestion = rolUsuario === "admin" || rolUsuario === "jefe";

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
      setCargando(false);
      return;
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;

      let rolDetectado: RolInterno = "operario";
      let nombreDetectado = "";

      if (user) {
        const meta = (user.user_metadata || {}) as Record<string, unknown>;
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        const p = (profile || {}) as Record<string, unknown>;

        rolDetectado = normalizarRol(String(p.rol || meta.rol || "operario"));
        nombreDetectado =
          String(p.nombre || meta.nombre || "").trim() ||
          (user.email ? user.email.split("@")[0] : "Operario");
      }

      setRolUsuario(rolDetectado);
      setNombreSesion(nombreDetectado);
      if (nombreDetectado) {
        setRepOperario((prev) => prev || nombreDetectado);
      }

      const puedeVerGestion =
        rolDetectado === "admin" || rolDetectado === "jefe";

      const depsPromise = supabase
        .from("depositos_gasoil")
        .select("*")
        .order("codigo");
      const eqsPromise = supabase
        .from("equipos")
        .select("*")
        .eq("activo", true)
        .order("codigo_o_matricula");
      const repsPromise = puedeVerGestion
        ? supabase
            .from("repostajes_gasoil")
            .select("*")
            .order("fecha", { ascending: false })
            .limit(150)
        : Promise.resolve({ data: [], error: null });
      const cargasPromise = puedeVerGestion
        ? supabase
            .from("cargas_gasoil")
            .select("*")
            .order("fecha", { ascending: false })
            .limit(150)
        : Promise.resolve({ data: [], error: null });

      const [
        { data: deps, error: errDeps },
        { data: eqs },
        { data: reps, error: errReps },
        { data: crgs },
      ] = await Promise.all([depsPromise, eqsPromise, repsPromise, cargasPromise]);

      if (errDeps) throw errDeps;
      if (errReps) throw errReps;

      const listaDeps = (deps ?? []) as Deposito[];
      setDepositos(listaDeps);
      setEquipos((eqs ?? []) as Equipo[]);
      setRepostajes(puedeVerGestion ? ((reps ?? []) as Repostaje[]) : []);
      setCargas(puedeVerGestion ? ((crgs ?? []) as CargaGasoil[]) : []);

      if (listaDeps.length > 0) {
        const depA =
          listaDeps.find((d) => d.codigo === "GASOLEO_A") || listaDeps[0];
        setCargaDepositoId((prev) => prev || depA.id);
        setRepDepositoId((prev) => {
          const elegido = prev || depA.id;
          const actual = listaDeps.find((d) => d.id === elegido);
          if (actual) {
            setRepPrecioLitro(String(actual.precio_litro_actual || "1.53"));
          }
          return elegido;
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error cargando datos de gasóleo";
      setErrorCarga(msg);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    const fechaHoy = `${yyyy}-${mm}-${dd}`;
    setRepFecha((prev) => prev || fechaHoy);
    setCargaFecha((prev) => prev || fechaHoy);

    void cargarDatos();
  }, [cargarDatos]);

  function onCambiarDepositoRep(nuevoId: string) {
    setRepDepositoId(nuevoId);
    const dep = depositos.find((d) => d.id === nuevoId);
    if (dep) {
      setRepPrecioLitro(String(dep.precio_litro_actual || 0));
    }
  }

  const importeEstimadoRepostaje = useMemo(() => {
    const l = Number(repLitros);
    const p = Number(repPrecioLitro);
    if (!Number.isFinite(l) || !Number.isFinite(p) || l <= 0 || p < 0) {
      return 0;
    }
    return l * p;
  }, [repLitros, repPrecioLitro]);

  async function guardarRepostaje(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
      return;
    }
    const litrosNum = Number(repLitros);
    const depActual = depositos.find((d) => d.id === repDepositoId);
    const precioNum = esGestion
      ? Number(repPrecioLitro)
      : Number(depActual?.precio_litro_actual ?? repPrecioLitro);

    if (!repDepositoId || !repMatricula.trim() || litrosNum <= 0) return;

    const eqMatch = equipos.find(
      (eq) =>
        eq.codigo_o_matricula.toUpperCase() ===
        repMatricula.trim().toUpperCase()
    );

    setGuardando(true);
    setAviso(null);
    setErrorCarga(null);
    try {
      const operarioFinal = repOperario.trim() || nombreSesion || "Operario";
      const importeFinal = Number.isFinite(precioNum)
        ? Number((litrosNum * precioNum).toFixed(2))
        : 0;

      const { error } = await supabase.from("repostajes_gasoil").insert({
        deposito_id: repDepositoId,
        fecha: repFecha,
        equipo_id: eqMatch ? eqMatch.id : null,
        matricula_o_equipo: repMatricula.trim().toUpperCase(),
        operario_nombre: operarioFinal,
        obra_nombre: repObra.trim() || null,
        litros: litrosNum,
        precio_litro: Number.isFinite(precioNum) ? precioNum : 0,
        importe_total: importeFinal,
        notas: repNotas.trim() || null,
      });
      if (error) throw error;

      setRepLitros("");
      setRepObra("");
      setRepNotas("");
      if (esGestion) {
        setPanelActivo("ninguno");
      }
      setAviso("Repostaje registrado correctamente.");
      if (esGestion) {
        await cargarDatos();
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo guardar el repostaje.";
      setErrorCarga(msg);
    } finally {
      setGuardando(false);
    }
  }

  async function guardarCarga(e: React.FormEvent) {
    e.preventDefault();
    if (!esGestion) return;
    if (!supabase) {
      setErrorCarga("Faltan las variables de Supabase en el entorno.");
      return;
    }
    const litrosNum = Number(cargaLitros);
    const precioNum = Number(cargaPrecioLitro);
    if (!cargaDepositoId || litrosNum <= 0 || precioNum < 0) return;

    setGuardando(true);
    setAviso(null);
    setErrorCarga(null);
    try {
      const { error } = await supabase.from("cargas_gasoil").insert({
        deposito_id: cargaDepositoId,
        fecha: cargaFecha,
        litros: litrosNum,
        precio_litro: precioNum,
        importe_total: Number((litrosNum * precioNum).toFixed(2)),
        notas: cargaNotas.trim() || null,
      });
      if (error) throw error;

      setCargaNotas("");
      setPanelActivo("ninguno");
      setAviso("Compra/carga registrada y saldo del depósito actualizado.");
      await cargarDatos();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo registrar la carga.";
      setErrorCarga(msg);
    } finally {
      setGuardando(false);
    }
  }

  const movimientosBase = useMemo<MovimientoBase[]>(() => {
    const filtroDep =
      depositoSeleccionadoId !== "todos" ? depositoSeleccionadoId : null;

    const comprasMov: MovimientoBase[] = cargas
      .filter((c) => (!filtroDep ? true : c.deposito_id === filtroDep))
      .map((c) => {
        const l = Number(c.litros || 0);
        const p = Number(c.precio_litro || 0);
        const tot = Number(c.importe_total ?? l * p);
        return {
          id: `compra-${c.id}`,
          deposito_id: c.deposito_id,
          fechaRaw: c.fecha,
          fechaTexto: formatearFecha(c.fecha),
          tipoOperacion: "COMPRA",
          conductor: "",
          matricula: "",
          codObra: "",
          litros: l,
          precioLitro: p,
          total: tot,
          observaciones: c.notas || "",
          ordenTs: timestampFecha(c.creado_en || c.fecha),
        };
      });

    const repostajesMov: MovimientoBase[] = repostajes
      .filter((r) => (!filtroDep ? true : r.deposito_id === filtroDep))
      .map((r) => {
        const l = Number(r.litros || 0);
        const p = Number(r.precio_litro || 0);
        const tot = Number(r.importe_total ?? l * p);
        return {
          id: `rep-${r.id}`,
          deposito_id: r.deposito_id,
          fechaRaw: r.fecha,
          fechaTexto: formatearFecha(r.fecha),
          tipoOperacion: "REPOSTAJE",
          conductor: r.operario_nombre || "",
          matricula: r.matricula_o_equipo || "",
          codObra: r.obra_nombre || "",
          litros: l,
          precioLitro: p,
          total: tot,
          observaciones: r.notas || "",
          ordenTs: timestampFecha(r.creado_en || r.fecha),
        };
      });

    return [...comprasMov, ...repostajesMov].sort(
      (a, b) => b.ordenTs - a.ordenTs
    );
  }, [cargas, repostajes, depositoSeleccionadoId]);

  const controlDeposito = useMemo(() => {
    const depsActivos =
      depositoSeleccionadoId === "todos"
        ? depositos
        : depositos.filter((d) => d.id === depositoSeleccionadoId);

    const capacidadMaxima = depsActivos.reduce(
      (acc, d) => acc + Number(d.capacidad_litros || 0),
      0
    );

    const litrosComprados = movimientosBase
      .filter((m) => m.tipoOperacion === "COMPRA")
      .reduce((acc, m) => acc + m.litros, 0);

    const litrosConsumidos = movimientosBase
      .filter((m) => m.tipoOperacion === "REPOSTAJE")
      .reduce((acc, m) => acc + m.litros, 0);

    const nivelActual = depsActivos.reduce(
      (acc, d) => acc + Number(d.saldo_litros || 0),
      0
    );

    const ultimoMovConPrecio = movimientosBase.find((m) => m.precioLitro > 0);
    const ultimoPrecio =
      ultimoMovConPrecio?.precioLitro ??
      (depsActivos.length > 0
        ? Number(depsActivos[0].precio_litro_actual || 0)
        : 0);

    const valorStockActual = Number((nivelActual * ultimoPrecio).toFixed(2));

    return {
      capacidadMaxima,
      ultimoPrecio,
      litrosComprados,
      litrosConsumidos,
      nivelActual,
      valorStockActual,
    };
  }, [depositos, depositoSeleccionadoId, movimientosBase]);

  const movimientosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return movimientosBase.filter((m) => {
      if (filtroTipo !== "TODOS" && m.tipoOperacion !== filtroTipo) {
        return false;
      }
      if (!texto) return true;
      return (
        m.fechaTexto.toLowerCase().includes(texto) ||
        m.tipoOperacion.toLowerCase().includes(texto) ||
        m.conductor.toLowerCase().includes(texto) ||
        m.matricula.toLowerCase().includes(texto) ||
        m.codObra.toLowerCase().includes(texto) ||
        m.observaciones.toLowerCase().includes(texto)
      );
    });
  }, [movimientosBase, busqueda, filtroTipo]);

  return (
    <ModuloShell
      titulo="Gasóleo y consumos"
      descripcion={
        esGestion
          ? "Control de depósito, compras, repostajes por matrícula, código de obra y stock."
          : "Registro exclusivo de repostajes al echar gasóleo en vehículos o maquinaria."
      }
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-6 overflow-x-hidden`}
      >
        {aviso && (
          <div
            style={{
              boxShadow: "0 14px 28px -10px rgba(5, 150, 105, 0.26)",
            }}
            className="flex items-center justify-between gap-2 rounded-full bg-emerald-50 px-5 py-3 text-xs font-medium text-emerald-800"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{aviso}</span>
            </div>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="w-6 h-6 rounded-full hover:bg-emerald-200/50 flex items-center justify-center cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {errorCarga && (
          <div
            style={{
              boxShadow: "0 14px 28px -10px rgba(225, 29, 72, 0.24)",
            }}
            className="flex items-center justify-between gap-2 rounded-full bg-rose-50 px-5 py-3 text-xs font-medium text-rose-800"
          >
            <span>{errorCarga}</span>
            <button
              type="button"
              onClick={() => setErrorCarga(null)}
              className="w-6 h-6 rounded-full hover:bg-rose-200/50 flex items-center justify-center cursor-pointer"
              aria-label="Cerrar error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!esGestion ? (
          <div
            onMouseEnter={() => setFlotandoOperario(true)}
            onMouseLeave={() => setFlotandoOperario(false)}
            style={{
              boxShadow: flotandoOperario
                ? "0 32px 60px -12px rgba(79, 70, 229, 0.28), 0 16px 30px -8px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1)"
                : "0 22px 46px -12px rgba(79, 70, 229, 0.20), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
            }}
            className="bg-gradient-to-br from-indigo-50/75 via-white to-amber-50/60 rounded-[36px] p-6 sm:p-7 space-y-5 transition-all duration-200"
          >
            <div className="flex items-center gap-3">
              <span
                style={{
                  boxShadow:
                    "0 8px 16px -6px rgba(79, 70, 229, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0"
              >
                <Fuel className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-medium text-slate-800">
                  Registrar repostaje de gasóleo
                </h2>
                <p className="text-xs text-slate-500">
                  Indica el depósito, el vehículo o máquina y los litros
                  repostados.
                </p>
              </div>
            </div>

            {cargando ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Cargando depósitos y equipos...
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  void guardarRepostaje(e);
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Depósito
                    </label>
                    <select
                      value={repDepositoId}
                      onChange={(e) => onCambiarDepositoRep(e.target.value)}
                      className={`${INPUT_PILL} cursor-pointer`}
                    >
                      {depositos.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Fecha
                    </label>
                    <input
                      type="date"
                      value={repFecha}
                      onChange={(e) => setRepFecha(e.target.value)}
                      className={INPUT_PILL}
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Vehículo / Matrícula *
                    </label>
                    <input
                      list="equipos-gasoil"
                      type="text"
                      value={repMatricula}
                      onChange={(e) => setRepMatricula(e.target.value)}
                      placeholder="3955MVC / 9789JMP"
                      className={`${INPUT_PILL} uppercase`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Litros *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={repLitros}
                      onChange={(e) => setRepLitros(e.target.value)}
                      placeholder="148"
                      className={INPUT_PILL}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Conductor
                    </label>
                    <input
                      type="text"
                      value={repOperario}
                      onChange={(e) => setRepOperario(e.target.value)}
                      placeholder="Tu nombre"
                      className={INPUT_PILL}
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Cód. Obra (opcional)
                    </label>
                    <input
                      type="text"
                      value={repObra}
                      onChange={(e) => setRepObra(e.target.value)}
                      placeholder="COD.33"
                      className={INPUT_PILL}
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Observaciones (opcional)
                    </label>
                    <input
                      type="text"
                      value={repNotas}
                      onChange={(e) => setRepNotas(e.target.value)}
                      placeholder="Observaciones"
                      className={INPUT_PILL}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={guardando}
                    style={{
                      boxShadow:
                        "0 12px 26px -8px rgba(79, 70, 229, 0.38), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 hover:bg-indigo-700 hover:-translate-y-0.5 text-white font-medium px-6 py-3 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {guardando ? "Guardando..." : "Registrar repostaje"}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <>
            {/* Esquema CONTROL DEPÓSITO al estilo de la aplicación */}
            <div
              onMouseEnter={() => setFlotandoControl(true)}
              onMouseLeave={() => setFlotandoControl(false)}
              style={{
                boxShadow: flotandoControl
                  ? "0 32px 62px -12px rgba(217, 119, 6, 0.28), 0 16px 30px -8px rgba(15, 23, 42, 0.13), inset 0 1px 0 rgba(255, 255, 255, 1)"
                  : "0 22px 46px -12px rgba(217, 119, 6, 0.20), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
              }}
              className="bg-gradient-to-br from-amber-50/85 via-white to-indigo-50/55 rounded-[36px] p-5 sm:p-6 space-y-4 transition-all duration-200"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{
                      boxShadow:
                        "0 8px 16px -6px rgba(217, 119, 6, 0.32), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center"
                  >
                    <Gauge className="w-4 h-4" />
                  </span>
                  <h2 className="text-sm font-medium text-slate-800 tracking-[-0.01em]">
                    Control depósito
                  </h2>
                </div>

                {depositos.length > 0 && (
                  <div className="inline-flex flex-wrap items-center gap-1 bg-white/85 p-1 rounded-full text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDepositoSeleccionadoId("todos")}
                      className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                        depositoSeleccionadoId === "todos"
                          ? "bg-amber-100 text-amber-900 font-medium"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Todos
                    </button>
                    {depositos.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDepositoSeleccionadoId(d.id)}
                        className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                          depositoSeleccionadoId === d.id
                            ? "bg-amber-100 text-amber-900 font-medium"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {d.nombre}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs tabular-nums">
                <div className="bg-white/90 rounded-[24px] px-4 py-3 flex items-center justify-between shadow-[0_10px_22px_-12px_rgba(15,23,42,0.12)]">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    Capacidad máxima
                  </span>
                  <span className="text-sm font-medium text-slate-800">
                    {formatearLitros(controlDeposito.capacidadMaxima)}
                  </span>
                </div>

                <div className="bg-white/90 rounded-[24px] px-4 py-3 flex items-center justify-between shadow-[0_10px_22px_-12px_rgba(15,23,42,0.12)]">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    Último precio (€/L)
                  </span>
                  <span className="text-sm font-medium text-slate-800">
                    {formatearCoste(controlDeposito.ultimoPrecio)}
                  </span>
                </div>

                <div className="bg-white/90 rounded-[24px] px-4 py-3 flex items-center justify-between shadow-[0_10px_22px_-12px_rgba(15,23,42,0.12)]">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    Litros comprados (entradas)
                  </span>
                  <span className="text-sm font-medium text-emerald-700">
                    {formatearNumeroPlano(controlDeposito.litrosComprados)}
                  </span>
                </div>

                <div className="bg-white/90 rounded-[24px] px-4 py-3 flex items-center justify-between shadow-[0_10px_22px_-12px_rgba(15,23,42,0.12)]">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    Litros consumidos (salidas)
                  </span>
                  <span className="text-sm font-medium text-amber-800">
                    {formatearNumeroPlano(controlDeposito.litrosConsumidos)}
                  </span>
                </div>

                <div className="bg-white/90 rounded-[24px] px-4 py-3 flex items-center justify-between shadow-[0_10px_22px_-12px_rgba(15,23,42,0.12)]">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    Nivel actual depósito
                  </span>
                  <span className="text-sm font-medium text-indigo-700">
                    {formatearNumeroPlano(controlDeposito.nivelActual)}
                  </span>
                </div>

                <div className="bg-white/90 rounded-[24px] px-4 py-3 flex items-center justify-between shadow-[0_10px_22px_-12px_rgba(15,23,42,0.12)]">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500">
                    Valor stock actual (€)
                  </span>
                  <span className="text-sm font-medium text-slate-800">
                    {formatearCoste(controlDeposito.valorStockActual)}
                  </span>
                </div>
              </div>
            </div>

            {/* Barra de acciones y búsqueda */}
            <div
              onMouseEnter={() => setFlotandoBarra(true)}
              onMouseLeave={() => setFlotandoBarra(false)}
              style={{
                boxShadow: flotandoBarra
                  ? "0 32px 60px -12px rgba(79, 70, 229, 0.28), 0 16px 30px -8px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1)"
                  : "0 22px 46px -12px rgba(79, 70, 229, 0.20), 0 10px 22px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
              }}
              className="bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/60 rounded-[36px] p-5 sm:p-6 space-y-4 transition-all duration-200"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Fuel className="w-4 h-4" />
                  </span>
                  <span>
                    Base de compras y repostajes de vehículos y maquinaria
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={() => {
                      void cargarDatos();
                    }}
                    style={{
                      boxShadow:
                        "0 8px 18px -6px rgba(2, 132, 199, 0.26), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="inline-flex items-center justify-center gap-1.5 bg-sky-100 hover:bg-sky-200/80 hover:-translate-y-0.5 disabled:opacity-50 text-sky-800 px-3.5 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        cargando ? "animate-spin" : ""
                      }`}
                    />
                    <span>Actualizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPanelActivo(
                        panelActivo === "carga" ? "ninguno" : "carga"
                      )
                    }
                    style={{
                      boxShadow:
                        "0 8px 18px -6px rgba(217, 119, 6, 0.28), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="inline-flex items-center justify-center gap-1.5 bg-amber-100 hover:bg-amber-200/80 hover:-translate-y-0.5 text-amber-900 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    Compra / Carga
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPanelActivo(
                        panelActivo === "repostaje" ? "ninguno" : "repostaje"
                      )
                    }
                    style={{
                      boxShadow:
                        "0 10px 22px -8px rgba(79, 70, 229, 0.34), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="inline-flex items-center justify-center gap-1.5 bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-indigo-800 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registrar repostaje
                  </button>
                </div>
              </div>

              {panelActivo === "carga" && (
                <form
                  onSubmit={(e) => {
                    void guardarCarga(e);
                  }}
                  className="border-t border-slate-100 pt-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end text-xs"
                >
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Depósito
                    </label>
                    <select
                      value={cargaDepositoId}
                      onChange={(e) => setCargaDepositoId(e.target.value)}
                      className={`${INPUT_PILL} cursor-pointer`}
                    >
                      {depositos.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Fecha
                    </label>
                    <input
                      type="date"
                      value={cargaFecha}
                      onChange={(e) => setCargaFecha(e.target.value)}
                      className={INPUT_PILL}
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Litros
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={cargaLitros}
                      onChange={(e) => setCargaLitros(e.target.value)}
                      className={INPUT_PILL}
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Precio / Litro (€)
                    </label>
                    <input
                      type="number"
                      step="0.00001"
                      value={cargaPrecioLitro}
                      onChange={(e) => setCargaPrecioLitro(e.target.value)}
                      className={INPUT_PILL}
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1 pl-3">
                      Observaciones
                    </label>
                    <input
                      type="text"
                      value={cargaNotas}
                      onChange={(e) => setCargaNotas(e.target.value)}
                      placeholder="Opcional"
                      className={INPUT_PILL}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={guardando}
                    style={{
                      boxShadow:
                        "0 10px 22px -8px rgba(79, 70, 229, 0.36), inset 0 1px 0 rgba(255,255,255,0.85)",
                    }}
                    className="w-full rounded-full bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-indigo-800 font-medium px-4 py-2.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {guardando ? "Guardando..." : "Guardar compra"}
                  </button>
                </form>
              )}

              {panelActivo === "repostaje" && (
                <form
                  onSubmit={(e) => {
                    void guardarRepostaje(e);
                  }}
                  className="border-t border-slate-100 pt-4 space-y-3 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1 pl-3">
                        Depósito
                      </label>
                      <select
                        value={repDepositoId}
                        onChange={(e) => onCambiarDepositoRep(e.target.value)}
                        className={`${INPUT_PILL} cursor-pointer`}
                      >
                        {depositos.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1 pl-3">
                        Fecha
                      </label>
                      <input
                        type="date"
                        value={repFecha}
                        onChange={(e) => setRepFecha(e.target.value)}
                        className={INPUT_PILL}
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1 pl-3">
                        Conductor
                      </label>
                      <input
                        type="text"
                        value={repOperario}
                        onChange={(e) => setRepOperario(e.target.value)}
                        placeholder="Nombre conductor"
                        className={INPUT_PILL}
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1 pl-3">
                        Vehículo / Matrícula
                      </label>
                      <input
                        list="equipos-gasoil"
                        type="text"
                        value={repMatricula}
                        onChange={(e) => setRepMatricula(e.target.value)}
                        placeholder="3955MVC / 9789JMP"
                        className={`${INPUT_PILL} uppercase`}
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1 pl-3">
                        Cód. Obra
                      </label>
                      <input
                        type="text"
                        value={repObra}
                        onChange={(e) => setRepObra(e.target.value)}
                        placeholder="COD.33"
                        className={INPUT_PILL}
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1 pl-3">
                        Litros
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={repLitros}
                        onChange={(e) => setRepLitros(e.target.value)}
                        placeholder="148"
                        className={INPUT_PILL}
                        required
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <input
                      type="text"
                      value={repNotas}
                      onChange={(e) => setRepNotas(e.target.value)}
                      placeholder="Observaciones adicionales (opcional)"
                      className={`${INPUT_PILL} flex-1`}
                    />

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-slate-600 tabular-nums px-2">
                        Total:{" "}
                        <strong className="font-medium text-slate-800">
                          {formatearCoste(importeEstimadoRepostaje)}
                        </strong>
                      </span>
                      <button
                        type="submit"
                        disabled={guardando}
                        style={{
                          boxShadow:
                            "0 10px 22px -8px rgba(79, 70, 229, 0.36), inset 0 1px 0 rgba(255,255,255,0.85)",
                        }}
                        className="rounded-full bg-indigo-100 hover:bg-indigo-200/80 hover:-translate-y-0.5 text-indigo-800 font-medium px-5 py-2.5 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {guardando ? "Guardando..." : "Guardar repostaje"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar fecha, conductor, matrícula u obra..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full bg-white text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all"
                  />
                </div>

                <div className="inline-flex items-center gap-1 bg-white/85 p-1 rounded-full text-[11px]">
                  {(["TODOS", "COMPRA", "REPOSTAJE"] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => setFiltroTipo(tp)}
                      className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                        filtroTipo === tp
                          ? "bg-indigo-100 text-indigo-800 font-medium"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {tp === "TODOS" ? "Todos" : tp}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tabla base con columnas del esquema en nuestro estilo */}
            <div className="overflow-x-auto px-1 pb-2 min-h-[240px]">
              <table className="w-full text-xs text-left border-separate border-spacing-y-2 tabular-nums font-normal">
                <thead>
                  <tr className="text-slate-500 uppercase text-[10px]">
                    <th className="py-2 pl-4 pr-3 font-medium">Fecha</th>
                    <th className="py-2 px-3 font-medium">Tipo de operación</th>
                    <th className="py-2 px-3 font-medium">Conductor</th>
                    <th className="py-2 px-3 font-medium">Vehículo/Matrícula</th>
                    <th className="py-2 px-3 font-medium">Cód. Obra</th>
                    <th className="py-2 px-3 text-right font-medium">Litros</th>
                    <th className="py-2 px-3 text-right font-medium">
                      Precio/Litro
                    </th>
                    <th className="py-2 px-3 text-right font-medium">Total</th>
                    <th className="py-2 pl-3 pr-4 font-medium">
                      Observaciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cargando ? (
                    <tr>
                      <td
                        colSpan={9}
                        style={{
                          boxShadow:
                            "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
                        }}
                        className="py-10 px-4 text-center text-slate-400 bg-white rounded-[36px]"
                      >
                        Cargando movimientos de gasóleo desde Supabase...
                      </td>
                    </tr>
                  ) : movimientosFiltrados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        style={{
                          boxShadow:
                            "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
                        }}
                        className="py-10 px-4 text-center text-slate-400 bg-white rounded-[36px]"
                      >
                        No hay movimientos registrados o que coincidan con el
                        filtro.
                      </td>
                    </tr>
                  ) : (
                    movimientosFiltrados.map((mov, idx) => (
                      <FilaMovimientoFlotante
                        key={mov.id}
                        mov={mov}
                        idx={idx}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        <datalist id="equipos-gasoil">
          {equipos.map((eq) => (
            <option key={eq.id} value={eq.codigo_o_matricula}>
              {eq.nombre}
            </option>
          ))}
        </datalist>
      </div>
    </ModuloShell>
  );
}