"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Fuel,
  Plus,
  Search,
  Droplets,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  X,
  Gauge,
  SlidersHorizontal,
  Pencil,
  Trash2,
  Truck,
  Check,
  ChevronDown,
  ChevronUp,
  User,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";
type TipoGasoleo = "GASOIL_A" | "GASOIL_B";
type PeriodoConsumo = "TODOS" | "SEMANAL" | "MENSUAL" | "ANUAL";

interface Deposito {
  id: string;
  codigo: string;
  nombre: string;
  tipo_gasoleo?: string | null;
  capacidad_litros: number;
  saldo_litros: number;
  precio_litro_actual: number;
}

interface EquipoFila {
  id: string;
  codigo_o_matricula?: string | null;
  nombre?: string | null;
  categoria?: string | null;
  tipo_gasoleo?: string | null;
  activo?: boolean | null;
}

interface VehiculoFila {
  id: string;
  matricula?: string | null;
  marca_modelo?: string | null;
  tipo?: string | null;
  activo?: boolean | null;
  estado?: string | null;
}

interface OpcionVehiculo {
  id: string;
  valor: string;
  etiqueta: string;
  tipoGasoleo?: string | null;
}

interface OperarioFila {
  id: string;
  nombre?: string | null;
  apellidos?: string | null;
  activo?: boolean | null;
}

interface ObraFila {
  id: string;
  codigo?: string | null;
  nombre?: string | null;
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
  importe_total?: number | null;
  notas: string | null;
  creado_en?: string | null;
}

interface MovimientoBase {
  id: string;
  registroId: string;
  deposito_id: string;
  tipoGasoleo: TipoGasoleo;
  depositoNombre: string;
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
  esTractor: boolean;
  ordenTs: number;
}

interface ToastItem {
  id: string;
  variante: "exito" | "alerta" | "error";
  titulo: string;
  mensaje: string;
}

const UMBRAL_ALERTA_DEPOSITO = 1000;

const INPUT_EQUILIBRADO =
  "w-full text-xs px-3.5 py-2.5 rounded-2xl bg-slate-50/90 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 border border-slate-200/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all";

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function formatearNombreOperario(op: OperarioFila): string {
  const nom = String(op.nombre || "").trim();
  const ape = String(op.apellidos || "").trim();
  return `${nom} ${ape}`.trim();
}

function formatearObra(ob: ObraFila): string {
  const cod = String(ob.codigo || "").trim();
  const nom = String(ob.nombre || "").trim();
  return cod || nom;
}

function resolverTipoGasoleo(
  dep?: Deposito,
  matricula?: string,
  tipoSugerido?: string | null
): TipoGasoleo {
  const candidato = String(tipoSugerido || dep?.tipo_gasoleo || "")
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
  if (
    textoDep.includes("GASOIL_A") ||
    textoDep.includes("GASOIL A") ||
    textoDep.endsWith("_A") ||
    textoDep.endsWith(" A")
  ) {
    return "GASOIL_A";
  }

  const mat = (matricula || "").toUpperCase();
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

function dentroDePeriodo(
  rawFecha: string | null | undefined,
  periodo: PeriodoConsumo
): boolean {
  if (periodo === "TODOS") return true;
  if (!rawFecha) return false;
  const fecha = new Date(rawFecha);
  if (Number.isNaN(fecha.getTime())) return false;

  const ahora = new Date();
  const inicioHoy = new Date(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate()
  );

  if (periodo === "SEMANAL") {
    const hace7Dias = new Date(inicioHoy);
    hace7Dias.setDate(hace7Dias.getDate() - 7);
    return fecha >= hace7Dias;
  }

  if (periodo === "MENSUAL") {
    return (
      fecha.getFullYear() === ahora.getFullYear() &&
      fecha.getMonth() === ahora.getMonth()
    );
  }

  if (periodo === "ANUAL") {
    return fecha.getFullYear() === ahora.getFullYear();
  }

  return true;
}

function formatearLitros(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0 L";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} L`;
}

function formatearNumeroPlano(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatearCoste(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0,00 €";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

export default function GasoleoPage() {
  const [rolUsuario, setRolUsuario] = useState<RolInterno>("admin");
  const [nombreSesion, setNombreSesion] = useState<string>("");

  const [depositos, setDepositos] = useState<Deposito[]>([]);
  const [depositoSeleccionadoId, setDepositoSeleccionadoId] =
    useState<string>("todos");
  const [apartadoGasoleo, setApartadoGasoleo] =
    useState<TipoGasoleo>("GASOIL_A");

  const [opcionesVehiculos, setOpcionesVehiculos] = useState<OpcionVehiculo[]>(
    []
  );
  const [operarios, setOperarios] = useState<OperarioFila[]>([]);
  const [obras, setObras] = useState<ObraFila[]>([]);
  const [cargas, setCargas] = useState<CargaGasoil[]>([]);
  const [repostajes, setRepostajes] = useState<Repostaje[]>([]);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Selección múltiple para borrar en lote
  const [seleccionadosIds, setSeleccionadosIds] = useState<string[]>([]);

  // Filtro de periodo y detalle expandido en Consumo por vehículo
  const [periodoConsumo, setPeriodoConsumo] =
    useState<PeriodoConsumo>("TODOS");
  const [vehiculoExpandido, setVehiculoExpandido] = useState<string | null>(
    null
  );

  const [soloConObra, setSoloConObra] = useState(false);
  const [soloSinObra, setSoloSinObra] = useState(false);
  const [simuladorAbierto, setSimuladorAbierto] = useState(false);
  const [litrosSimulados, setLitrosSimulados] = useState("250");

  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<
    "TODOS" | "COMPRA" | "REPOSTAJE"
  >("TODOS");
  const [panelActivo, setPanelActivo] = useState<
    "ninguno" | "repostaje" | "compra"
  >("ninguno");

  // Edición inline para admin
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editFecha, setEditFecha] = useState("");
  const [editConductor, setEditConductor] = useState("");
  const [editMatricula, setEditMatricula] = useState("");
  const [editObra, setEditObra] = useState("");
  const [editLitros, setEditLitros] = useState("");
  const [editPrecio, setEditPrecio] = useState("");
  const [editNotas, setEditNotas] = useState("");

  // Formulario alta repostaje
  const [repDepositoId, setRepDepositoId] = useState("");
  const [repFecha, setRepFecha] = useState("");
  const [repMatricula, setRepMatricula] = useState("");
  const [repOperario, setRepOperario] = useState("");
  const [repObra, setRepObra] = useState("");
  const [repLitros, setRepLitros] = useState("");
  const [repPrecioLitro, setRepPrecioLitro] = useState("1.53");
  const [repNotas, setRepNotas] = useState("");

  // Formulario alta compra
  const [cargaDepositoId, setCargaDepositoId] = useState("");
  const [cargaFecha, setCargaFecha] = useState("");
  const [cargaLitros, setCargaLitros] = useState("4000");
  const [cargaPrecioLitro, setCargaPrecioLitro] = useState("1.53");
  const [cargaNotas, setCargaNotas] = useState("");

  const esAdmin = rolUsuario === "admin";
  const esGestion = rolUsuario === "admin" || rolUsuario === "jefe";

  const pushToast = useCallback(
    (variante: ToastItem["variante"], titulo: string, mensaje: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variante, titulo, mensaje }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const cargarDatos = useCallback(
    async (mostrarToastActualizado = false) => {
      setCargando(true);
      setErrorCarga(null);

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData.session?.user;

        let rolDetectado: RolInterno = "admin";
        let nombreDetectado = "";

        if (user) {
          const meta = (user.user_metadata || {}) as Record<string, unknown>;
          const { data: profile } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", user.id)
            .single();
          const p = (profile || {}) as Record<string, unknown>;

          rolDetectado = normalizarRol(String(p.rol || meta.rol || "admin"));
          nombreDetectado =
            String(p.nombre || meta.nombre || "").trim() ||
            (user.email ? user.email.split("@")[0] : "Admin");
        }

        setRolUsuario(rolDetectado);
        setNombreSesion(nombreDetectado);
        if (nombreDetectado) {
          setRepOperario((prev) => prev || nombreDetectado);
        }

        const [
          { data: deps, error: errDeps },
          { data: eqs },
          { data: vehs },
          { data: ops },
          { data: obs },
          { data: reps, error: errReps },
          { data: crgs, error: errCrgs },
        ] = await Promise.all([
          supabase.from("depositos_gasoil").select("*").order("codigo"),
          supabase.from("equipos").select("*").order("codigo_o_matricula"),
          supabase.from("vehiculos").select("*").order("matricula"),
          supabase.from("operarios").select("*").order("nombre"),
          supabase.from("obras").select("*"),
          supabase
            .from("repostajes_gasoil")
            .select("*")
            .order("fecha", { ascending: false })
            .limit(300),
          supabase
            .from("cargas_gasoil")
            .select("*")
            .order("fecha", { ascending: false })
            .limit(300),
        ]);

        if (errDeps) throw errDeps;
        if (errReps) throw errReps;
        if (errCrgs) throw errCrgs;

        const listaDeps = (deps ?? []) as Deposito[];
        setDepositos(listaDeps);

        const listaVehiculos = ((vehs ?? []) as VehiculoFila[])
          .filter((v) => v.activo !== false && String(v.matricula || "").trim())
          .map((v): OpcionVehiculo => {
            const mat = String(v.matricula || "").trim().toUpperCase();
            const modelo = String(v.marca_modelo || "").trim();
            return {
              id: `veh-${v.id}`,
              valor: mat,
              etiqueta: modelo ? `${mat} · ${modelo}` : mat,
              tipoGasoleo: null,
            };
          });

        const listaEquipos = ((eqs ?? []) as EquipoFila[])
          .filter(
            (eq) =>
              eq.activo !== false &&
              String(eq.codigo_o_matricula || eq.nombre || "").trim()
          )
          .map((eq): OpcionVehiculo => {
            const cod = String(eq.codigo_o_matricula || eq.nombre || "")
              .trim()
              .toUpperCase();
            const nom = String(eq.nombre || "").trim();
            return {
              id: `eq-${eq.id}`,
              valor: cod,
              etiqueta: nom && nom.toUpperCase() !== cod ? `${cod} · ${nom}` : cod,
              tipoGasoleo: eq.tipo_gasoleo ?? null,
            };
          });

        const unificados = new Map<string, OpcionVehiculo>();
        [...listaVehiculos, ...listaEquipos].forEach((op) => {
          if (!unificados.has(op.valor)) {
            unificados.set(op.valor, op);
          } else if (op.tipoGasoleo) {
            const previo = unificados.get(op.valor)!;
            unificados.set(op.valor, { ...previo, tipoGasoleo: op.tipoGasoleo });
          }
        });
        setOpcionesVehiculos(Array.from(unificados.values()));

        const listaOperarios = ((ops ?? []) as OperarioFila[]).filter(
          (o) => o.activo !== false && formatearNombreOperario(o)
        );
        setOperarios(listaOperarios);
        setObras((obs ?? []) as ObraFila[]);

        setRepostajes((reps ?? []) as Repostaje[]);
        setCargas((crgs ?? []) as CargaGasoil[]);
        setSeleccionadosIds([]);

        if (listaDeps.length > 0) {
          const depApartadoActual =
            listaDeps.find((d) => resolverTipoGasoleo(d) === apartadoGasoleo) ||
            listaDeps[0];

          setCargaDepositoId((prev) =>
            prev && listaDeps.some((d) => d.id === prev)
              ? prev
              : depApartadoActual.id
          );
          setRepDepositoId((prev) => {
            const elegido =
              prev && listaDeps.some((d) => d.id === prev)
                ? prev
                : depApartadoActual.id;
            const actual = listaDeps.find((d) => d.id === elegido);
            if (actual) {
              setRepPrecioLitro(String(actual.precio_litro_actual || "1.53"));
            }
            return elegido;
          });
        }

        if (mostrarToastActualizado) {
          pushToast(
            "exito",
            "Datos actualizados",
            `${listaDeps.length} depósitos sincronizados con Supabase.`
          );
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Error cargando datos de gasóleo";
        setErrorCarga(msg);
        pushToast("error", "Error de carga", msg);
      } finally {
        setCargando(false);
      }
    },
    [apartadoGasoleo, pushToast]
  );

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    const fechaHoy = `${yyyy}-${mm}-${dd}`;
    setRepFecha((prev) => prev || fechaHoy);
    setCargaFecha((prev) => prev || fechaHoy);

    void cargarDatos(false);
  }, [cargarDatos]);

  function onCambiarDepositoRep(nuevoId: string) {
    setRepDepositoId(nuevoId);
    const dep = depositos.find((d) => d.id === nuevoId);
    if (dep) {
      setRepPrecioLitro(String(dep.precio_litro_actual || "1.53"));
    }
  }

  function onCambiarApartadoGasoleo(tipo: TipoGasoleo) {
    setApartadoGasoleo(tipo);
    setDepositoSeleccionadoId("todos");
    setEditandoId(null);
    setSeleccionadosIds([]);
    setVehiculoExpandido(null);
    const depCoincidente = depositos.find(
      (d) => resolverTipoGasoleo(d) === tipo
    );
    if (depCoincidente) {
      setRepDepositoId(depCoincidente.id);
      setCargaDepositoId(depCoincidente.id);
      setRepPrecioLitro(String(depCoincidente.precio_litro_actual || "1.53"));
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
    const litrosNum = Number(repLitros);
    const precioNum = Number(repPrecioLitro);
    const depIdEfectivo =
      repDepositoId ||
      depositos.find((d) => resolverTipoGasoleo(d) === apartadoGasoleo)?.id ||
      depositos[0]?.id ||
      "";
    const depActual = depositos.find((d) => d.id === depIdEfectivo);

    if (!depIdEfectivo) {
      const msg =
        "No hay ningún depósito disponible. Revisa public.depositos_gasoil.";
      setErrorCarga(msg);
      pushToast("error", "Sin depósito", msg);
      return;
    }

    if (!repMatricula.trim() || !Number.isFinite(litrosNum) || litrosNum <= 0) {
      const msg = "Indica un vehículo/matrícula y litros mayor que 0.";
      setErrorCarga(msg);
      pushToast("error", "Datos incompletos", msg);
      return;
    }

    const eqMatch = opcionesVehiculos.find(
      (op) => op.valor === repMatricula.trim().toUpperCase()
    );
    const equipoIdReal =
      eqMatch && eqMatch.id.startsWith("eq-")
        ? eqMatch.id.replace(/^eq-/, "")
        : null;

    setGuardando(true);
    setErrorCarga(null);
    try {
      const operarioFinal = repOperario.trim() || nombreSesion || "Admin";
      const tipoGas = resolverTipoGasoleo(
        depActual,
        repMatricula,
        eqMatch?.tipoGasoleo
      );
      const precioEfectivo =
        Number.isFinite(precioNum) && precioNum > 0
          ? precioNum
          : Number(depActual?.precio_litro_actual || 0) > 0
          ? Number(depActual?.precio_litro_actual)
          : 1.53;

      const { error } = await supabase.from("repostajes_gasoil").insert({
        deposito_id: depIdEfectivo,
        fecha: repFecha,
        equipo_id: equipoIdReal,
        matricula_o_equipo: repMatricula.trim().toUpperCase(),
        operario_nombre: operarioFinal,
        obra_nombre: repObra.trim().toUpperCase() || null,
        litros: litrosNum,
        precio_litro: precioEfectivo,
        notas: repNotas.trim() || null,
      });
      if (error) throw error;

      const matGuardada = repMatricula.trim().toUpperCase();
      setRepLitros("");
      setRepObra("");
      setRepNotas("");
      setPanelActivo("ninguno");
      pushToast(
        "exito",
        "Repostaje guardado",
        `${formatearLitros(litrosNum)} (${etiquetaGasoleo(
          tipoGas
        )}) en ${matGuardada}.`
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo guardar el repostaje.";
      setErrorCarga(msg);
      pushToast("error", "Error al guardar repostaje", msg);
    } finally {
      setGuardando(false);
    }
  }

  async function guardarCarga(e: React.FormEvent) {
    e.preventDefault();
    const litrosNum = Number(cargaLitros);
    const precioNum = Number(cargaPrecioLitro);
    const depIdEfectivo =
      cargaDepositoId ||
      depositos.find((d) => resolverTipoGasoleo(d) === apartadoGasoleo)?.id ||
      depositos[0]?.id ||
      "";

    if (!depIdEfectivo || litrosNum <= 0 || precioNum < 0) {
      const msg = "Revisa el depósito, los litros y el precio/litro.";
      setErrorCarga(msg);
      pushToast("error", "Datos de compra no válidos", msg);
      return;
    }

    const depActual = depositos.find((d) => d.id === depIdEfectivo);
    const tipoGas = resolverTipoGasoleo(depActual);

    setGuardando(true);
    setErrorCarga(null);
    try {
      const { error } = await supabase.from("cargas_gasoil").insert({
        deposito_id: depIdEfectivo,
        fecha: cargaFecha,
        litros: litrosNum,
        precio_litro: precioNum,
        notas: cargaNotas.trim() || null,
      });
      if (error) throw error;

      setCargaNotas("");
      setPanelActivo("ninguno");
      pushToast(
        "exito",
        "Compra registrada",
        `${formatearLitros(litrosNum)} añadidos a ${etiquetaGasoleo(
          tipoGas
        )}.`
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo registrar la carga.";
      setErrorCarga(msg);
      pushToast("error", "Error al registrar compra", msg);
    } finally {
      setGuardando(false);
    }
  }

  function iniciarEdicion(mov: MovimientoBase) {
    setEditandoId(mov.id);
    setEditFecha(mov.fechaRaw ? mov.fechaRaw.slice(0, 10) : "");
    setEditConductor(mov.conductor);
    setEditMatricula(mov.matricula);
    setEditObra(mov.codObra);
    setEditLitros(String(mov.litros));
    setEditPrecio(String(mov.precioLitro));
    setEditNotas(mov.observaciones);
  }

  function cancelarEdicion() {
    setEditandoId(null);
  }

  async function guardarEdicion(mov: MovimientoBase) {
    const litrosNum = Number(editLitros);
    const precioNum = Number(editPrecio);
    if (!Number.isFinite(litrosNum) || litrosNum <= 0) {
      pushToast("error", "Litros no válidos", "Indica una cantidad mayor que 0.");
      return;
    }

    setGuardando(true);
    setErrorCarga(null);
    try {
      if (mov.tipoOperacion === "REPOSTAJE") {
        const { error } = await supabase
          .from("repostajes_gasoil")
          .update({
            fecha: editFecha || mov.fechaRaw,
            operario_nombre: editConductor.trim() || null,
            matricula_o_equipo: editMatricula.trim().toUpperCase(),
            obra_nombre: editObra.trim().toUpperCase() || null,
            litros: litrosNum,
            precio_litro: Number.isFinite(precioNum) ? precioNum : 0,
            notas: editNotas.trim() || null,
          })
          .eq("id", mov.registroId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("cargas_gasoil")
          .update({
            fecha: editFecha || mov.fechaRaw,
            litros: litrosNum,
            precio_litro: Number.isFinite(precioNum) ? precioNum : 0,
            notas: editNotas.trim() || null,
          })
          .eq("id", mov.registroId);
        if (error) throw error;
      }

      setEditandoId(null);
      pushToast(
        "exito",
        "Movimiento modificado",
        "Los cambios se han guardado en la base de datos."
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo modificar el movimiento.";
      setErrorCarga(msg);
      pushToast("error", "Error al modificar", msg);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarMovimiento(mov: MovimientoBase) {
    const confirmar = window.confirm(
      `¿Seguro que quieres eliminar este ${mov.tipoOperacion.toLowerCase()} (${formatearLitros(
        mov.litros
      )})?`
    );
    if (!confirmar) return;

    setGuardando(true);
    setErrorCarga(null);
    try {
      const tabla =
        mov.tipoOperacion === "REPOSTAJE"
          ? "repostajes_gasoil"
          : "cargas_gasoil";
      const { error } = await supabase
        .from(tabla)
        .delete()
        .eq("id", mov.registroId);
      if (error) throw error;

      if (editandoId === mov.id) {
        setEditandoId(null);
      }
      pushToast(
        "exito",
        "Movimiento eliminado",
        "El registro se ha borrado correctamente."
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo eliminar el movimiento.";
      setErrorCarga(msg);
      pushToast("error", "Error al eliminar", msg);
    } finally {
      setGuardando(false);
    }
  }

  function alternarSeleccion(id: string) {
    setSeleccionadosIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const mapaDepositos = useMemo(() => {
    const map = new Map<string, Deposito>();
    depositos.forEach((d) => map.set(d.id, d));
    return map;
  }, [depositos]);

  const depositosApartado = useMemo(() => {
    return depositos.filter(
      (d) => resolverTipoGasoleo(d) === apartadoGasoleo
    );
  }, [depositos, apartadoGasoleo]);

  const movimientosApartado = useMemo<MovimientoBase[]>(() => {
    const filtroDep =
      depositoSeleccionadoId !== "todos" ? depositoSeleccionadoId : null;

    const comprasMov: MovimientoBase[] = cargas
      .filter((c) => {
        const dep = mapaDepositos.get(c.deposito_id);
        const esDelApartado = resolverTipoGasoleo(dep) === apartadoGasoleo;
        const coincideDep = !filtroDep || c.deposito_id === filtroDep;
        return esDelApartado && coincideDep;
      })
      .map((c) => {
        const dep = mapaDepositos.get(c.deposito_id);
        const tipoGas = resolverTipoGasoleo(dep);
        const l = Number(c.litros || 0);
        const p = Number(c.precio_litro || 0);
        const tot =
          c.importe_total !== undefined && c.importe_total !== null
            ? Number(c.importe_total)
            : l * p;
        return {
          id: `compra-${c.id}`,
          registroId: c.id,
          deposito_id: c.deposito_id,
          tipoGasoleo: tipoGas,
          depositoNombre: dep?.nombre || etiquetaGasoleo(tipoGas),
          fechaRaw: c.fecha,
          fechaTexto: formatearFecha(c.fecha),
          tipoOperacion: "COMPRA",
          conductor: "",
          matricula: "",
          codObra: "",
          litros: Number.isFinite(l) ? l : 0,
          precioLitro: Number.isFinite(p) ? p : 0,
          total: Number.isFinite(tot) ? tot : 0,
          observaciones: c.notas || "",
          esTractor: false,
          ordenTs: timestampFecha(c.creado_en || c.fecha),
        };
      });

    const repostajesMov: MovimientoBase[] = repostajes
      .filter((r) => {
        const dep = mapaDepositos.get(r.deposito_id);
        const esDelApartado =
          resolverTipoGasoleo(dep, r.matricula_o_equipo) === apartadoGasoleo;
        const coincideDep = !filtroDep || r.deposito_id === filtroDep;
        return esDelApartado && coincideDep;
      })
      .map((r) => {
        const dep = mapaDepositos.get(r.deposito_id);
        const tipoGas = resolverTipoGasoleo(dep, r.matricula_o_equipo);
        const l = Number(r.litros || 0);
        const p = Number(r.precio_litro || 0);
        const tot =
          r.importe_total !== undefined && r.importe_total !== null
            ? Number(r.importe_total)
            : l * p;
        const matUpper = (r.matricula_o_equipo || "").toUpperCase();
        return {
          id: `rep-${r.id}`,
          registroId: r.id,
          deposito_id: r.deposito_id,
          tipoGasoleo: tipoGas,
          depositoNombre: dep?.nombre || etiquetaGasoleo(tipoGas),
          fechaRaw: r.fecha,
          fechaTexto: formatearFecha(r.fecha),
          tipoOperacion: "REPOSTAJE",
          conductor: r.operario_nombre || "",
          matricula: r.matricula_o_equipo || "",
          codObra: r.obra_nombre || "",
          litros: Number.isFinite(l) ? l : 0,
          precioLitro: Number.isFinite(p) ? p : 0,
          total: Number.isFinite(tot) ? tot : 0,
          observaciones: r.notas || "",
          esTractor: matUpper.includes("TRACTOR"),
          ordenTs: timestampFecha(r.creado_en || r.fecha),
        };
      });

    return [...comprasMov, ...repostajesMov].sort(
      (a, b) => b.ordenTs - a.ordenTs
    );
  }, [
    cargas,
    repostajes,
    depositoSeleccionadoId,
    mapaDepositos,
    apartadoGasoleo,
  ]);

  const resumenVehiculos = useMemo(() => {
    const acumulado = new Map<
      string,
      {
        matricula: string;
        repostajesCount: number;
        litros: number;
        importe: number;
        ultimaFecha: string;
        conductores: Array<{
          nombre: string;
          litros: number;
          veces: number;
        }>;
        detalleRepostajes: Array<{
          id: string;
          fecha: string;
          conductor: string;
          obra: string;
          deposito: string;
          litros: number;
          importe: number;
        }>;
      }
    >();

    movimientosApartado
      .filter(
        (m) =>
          m.tipoOperacion === "REPOSTAJE" &&
          m.matricula &&
          dentroDePeriodo(m.fechaRaw, periodoConsumo)
      )
      .forEach((m) => {
        const clave = m.matricula.trim().toUpperCase();
        const condNombre = m.conductor.trim() || "Sin conductor";
        const actual = acumulado.get(clave) || {
          matricula: clave,
          repostajesCount: 0,
          litros: 0,
          importe: 0,
          ultimaFecha: m.fechaTexto,
          conductores: [],
          detalleRepostajes: [],
        };

        actual.repostajesCount += 1;
        actual.litros += m.litros;
        actual.importe += m.total;
        actual.detalleRepostajes.push({
          id: m.id,
          fecha: m.fechaTexto || "—",
          conductor: condNombre,
          obra: m.codObra || "Reparto horas",
          deposito: m.depositoNombre,
          litros: m.litros,
          importe: m.total,
        });

        const condExistente = actual.conductores.find(
          (c) => c.nombre.toLowerCase() === condNombre.toLowerCase()
        );
        if (condExistente) {
          condExistente.litros += m.litros;
          condExistente.veces += 1;
        } else {
          actual.conductores.push({
            nombre: condNombre,
            litros: m.litros,
            veces: 1,
          });
        }

        actual.conductores.sort((a, b) => b.litros - a.litros);
        acumulado.set(clave, actual);
      });

    return Array.from(acumulado.values()).sort((a, b) => b.litros - a.litros);
  }, [movimientosApartado, periodoConsumo]);

  // Siempre alineado con compras y repostajes del apartado/depósito seleccionado
  const controlDeposito = useMemo(() => {
    const depsActivos =
      depositoSeleccionadoId === "todos"
        ? depositosApartado
        : depositosApartado.filter((d) => d.id === depositoSeleccionadoId);

    const capacidadMaxima = depsActivos.reduce(
      (acc, d) => acc + Number(d.capacidad_litros || 0),
      0
    );

    const litrosComprados = movimientosApartado
      .filter((m) => m.tipoOperacion === "COMPRA")
      .reduce((acc, m) => acc + m.litros, 0);

    const litrosConsumidos = movimientosApartado
      .filter((m) => m.tipoOperacion === "REPOSTAJE")
      .reduce((acc, m) => acc + m.litros, 0);

    const nivelActual = Math.max(0, litrosComprados - litrosConsumidos);

    const ultimoMovConPrecio = movimientosApartado.find(
      (m) => m.precioLitro > 0
    );
    const ultimoPrecio =
      ultimoMovConPrecio?.precioLitro ??
      (depsActivos.length > 0
        ? Number(depsActivos[0].precio_litro_actual || 0)
        : 0);

    const valorStockActual = Number((nivelActual * ultimoPrecio).toFixed(2));
    const porcentajeOcupacion =
      capacidadMaxima > 0
        ? Math.min(100, Math.max(0, (nivelActual / capacidadMaxima) * 100))
        : 0;

    return {
      capacidadMaxima,
      ultimoPrecio,
      litrosComprados,
      litrosConsumidos,
      nivelActual,
      valorStockActual,
      porcentajeOcupacion,
    };
  }, [depositosApartado, depositoSeleccionadoId, movimientosApartado]);

  const simulacionStock = useMemo(() => {
    const salida = Math.max(0, Number(litrosSimulados) || 0);
    const restante = Math.max(0, controlDeposito.nivelActual - salida);
    const costeSalida = Number(
      (salida * controlDeposito.ultimoPrecio).toFixed(2)
    );
    return { salida, restante, costeSalida };
  }, [
    litrosSimulados,
    controlDeposito.nivelActual,
    controlDeposito.ultimoPrecio,
  ]);

  const movimientosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return movimientosApartado.filter((m) => {
      if (filtroTipo !== "TODOS" && m.tipoOperacion !== filtroTipo) {
        return false;
      }
      if (soloConObra && !m.codObra.trim()) {
        return false;
      }
      if (soloSinObra && Boolean(m.codObra.trim())) {
        return false;
      }
      if (!texto) return true;
      return (
        m.fechaTexto.toLowerCase().includes(texto) ||
        m.tipoOperacion.toLowerCase().includes(texto) ||
        etiquetaGasoleo(m.tipoGasoleo).toLowerCase().includes(texto) ||
        m.conductor.toLowerCase().includes(texto) ||
        m.matricula.toLowerCase().includes(texto) ||
        m.codObra.toLowerCase().includes(texto) ||
        m.observaciones.toLowerCase().includes(texto)
      );
    });
  }, [movimientosApartado, busqueda, filtroTipo, soloConObra, soloSinObra]);

  const todosVisiblesSeleccionados = useMemo(() => {
    if (movimientosFiltrados.length === 0) return false;
    return movimientosFiltrados.every((m) => seleccionadosIds.includes(m.id));
  }, [movimientosFiltrados, seleccionadosIds]);

  function alternarSeleccionTodos() {
    if (todosVisiblesSeleccionados) {
      const idsVisibles = new Set(movimientosFiltrados.map((m) => m.id));
      setSeleccionadosIds((prev) => prev.filter((id) => !idsVisibles.has(id)));
    } else {
      const fusion = new Set([
        ...seleccionadosIds,
        ...movimientosFiltrados.map((m) => m.id),
      ]);
      setSeleccionadosIds(Array.from(fusion));
    }
  }

  async function eliminarSeleccionados() {
    if (seleccionadosIds.length === 0) return;

    const confirmar = window.confirm(
      `¿Seguro que quieres eliminar los ${seleccionadosIds.length} movimientos seleccionados?`
    );
    if (!confirmar) return;

    const aBorrar = movimientosApartado.filter((m) =>
      seleccionadosIds.includes(m.id)
    );
    const idsRepostajes = aBorrar
      .filter((m) => m.tipoOperacion === "REPOSTAJE")
      .map((m) => m.registroId);
    const idsCompras = aBorrar
      .filter((m) => m.tipoOperacion === "COMPRA")
      .map((m) => m.registroId);

    setGuardando(true);
    setErrorCarga(null);
    try {
      if (idsRepostajes.length > 0) {
        const { error } = await supabase
          .from("repostajes_gasoil")
          .delete()
          .in("id", idsRepostajes);
        if (error) throw error;
      }
      if (idsCompras.length > 0) {
        const { error } = await supabase
          .from("cargas_gasoil")
          .delete()
          .in("id", idsCompras);
        if (error) throw error;
      }

      const cantidad = aBorrar.length;
      setSeleccionadosIds([]);
      setEditandoId(null);
      pushToast(
        "exito",
        "Movimientos eliminados",
        `Se han eliminado ${cantidad} registros y actualizado el depósito.`
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudieron eliminar los seleccionados.";
      setErrorCarga(msg);
      pushToast("error", "Error al borrar en lote", msg);
    } finally {
      setGuardando(false);
    }
  }

  const selectorMatriculaRepostaje = (
    <div>
      <input
        type="text"
        list="lista-vehiculos-gasoleo"
        value={repMatricula}
        onChange={(e) => {
          const val = e.target.value;
          setRepMatricula(val);
          const match = opcionesVehiculos.find(
            (op) => op.valor === val.trim().toUpperCase()
          );
          if (match?.tipoGasoleo) {
            const tipoEq = resolverTipoGasoleo(
              undefined,
              val,
              match.tipoGasoleo
            );
            const depCoincidente = depositos.find(
              (d) => resolverTipoGasoleo(d) === tipoEq
            );
            if (depCoincidente) {
              setRepDepositoId(depCoincidente.id);
              setRepPrecioLitro(
                String(depCoincidente.precio_litro_actual || "1.53")
              );
            }
          }
        }}
        placeholder="Buscar o elegir vehículo / matrícula..."
        className={`${INPUT_EQUILIBRADO} uppercase`}
        required
      />
      <datalist id="lista-vehiculos-gasoleo">
        {opcionesVehiculos.map((op) => (
          <option key={op.id} value={op.valor}>
            {op.etiqueta}
          </option>
        ))}
      </datalist>
    </div>
  );

  const selectorConductorRepostaje = (
    <div>
      <input
        type="text"
        list="lista-conductores-gasoleo"
        value={repOperario}
        onChange={(e) => setRepOperario(e.target.value)}
        placeholder="Buscar o elegir conductor"
        className={INPUT_EQUILIBRADO}
      />
      <datalist id="lista-conductores-gasoleo">
        {operarios.map((op) => {
          const nom = formatearNombreOperario(op);
          if (!nom) return null;
          return <option key={op.id} value={nom} />;
        })}
      </datalist>
    </div>
  );

  const selectorObraRepostaje = (
    <div>
      <input
        type="text"
        list="lista-obras-gasoleo"
        value={repObra}
        onChange={(e) => setRepObra(e.target.value)}
        placeholder="Opcional (vacío = reparto horas)"
        className={`${INPUT_EQUILIBRADO} uppercase`}
      />
      <datalist id="lista-obras-gasoleo">
        {obras.map((ob) => {
          const etiqueta = formatearObra(ob);
          if (!etiqueta) return null;
          return <option key={ob.id} value={etiqueta} />;
        })}
      </datalist>
    </div>
  );

  const fichaVehiculoActiva = useMemo(
    () =>
      resumenVehiculos.find((v) => v.matricula === vehiculoExpandido) || null,
    [resumenVehiculos, vehiculoExpandido]
  );

  return (
    <ModuloShell
      titulo="Gasóleo y consumos"
      descripcion={
        esGestion
          ? "Control de Gasoil A y Gasoil B, depósitos, compras, repostajes y vehículos."
          : "Registro de repostajes en vehículos o maquinaria."
      }
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 overflow-x-hidden`}
      >
        {errorCarga && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-rose-50 border border-rose-200/80 px-5 py-3 text-xs font-medium text-rose-900 shadow-sm">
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

        <div className="bg-gradient-to-r from-indigo-50/65 via-white to-sky-50/55 border border-slate-200/80 rounded-3xl p-4 sm:px-5 shadow-[0_12px_28px_-14px_rgba(79,70,229,0.12)] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 bg-white/90 p-1 rounded-2xl border border-slate-200/70 text-xs">
            <button
              type="button"
              onClick={() => onCambiarApartadoGasoleo("GASOIL_A")}
              className={`px-4 py-1.5 rounded-xl transition-all cursor-pointer font-medium ${
                apartadoGasoleo === "GASOIL_A"
                  ? "bg-sky-100 text-sky-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Gasoil A
            </button>
            <button
              type="button"
              onClick={() => onCambiarApartadoGasoleo("GASOIL_B")}
              className={`px-4 py-1.5 rounded-xl transition-all cursor-pointer font-medium ${
                apartadoGasoleo === "GASOIL_B"
                  ? "bg-indigo-100 text-indigo-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Gasoil B
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSimuladorAbierto((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
              simuladorAbierto
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white hover:bg-indigo-50/60 text-indigo-900 border-indigo-200/80"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Simular salida</span>
          </button>
        </div>

        {simuladorAbierto && (
          <div className="bg-gradient-to-r from-sky-50/60 via-white to-indigo-50/50 border border-indigo-200/70 rounded-3xl p-4 sm:px-5 shadow-[0_12px_28px_-14px_rgba(79,70,229,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs tabular-nums">
            <div className="flex items-center gap-3">
              <label className="font-medium text-slate-700 whitespace-nowrap">
                Simular salida (L):
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={litrosSimulados}
                onChange={(e) => setLitrosSimulados(e.target.value)}
                className="w-28 text-xs px-3 py-2 rounded-xl bg-white border border-slate-200/80 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-slate-700">
              <span>
                Stock restante:{" "}
                <strong
                  className={
                    simulacionStock.restante <= UMBRAL_ALERTA_DEPOSITO
                      ? "text-rose-700"
                      : "text-indigo-900"
                  }
                >
                  {formatearLitros(simulacionStock.restante)}
                </strong>
              </span>
              <span>
                Coste estimado:{" "}
                <strong className="text-slate-900">
                  {formatearCoste(simulacionStock.costeSalida)}
                </strong>
              </span>
            </div>
          </div>
        )}

        <div className="bg-gradient-to-br from-amber-50/60 via-white to-indigo-50/40 border border-slate-200/80 rounded-3xl p-5 sm:p-6 space-y-4 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.11)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
                <Gauge className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-medium text-slate-900 tracking-[-0.01em]">
                Control depósito · {etiquetaGasoleo(apartadoGasoleo)}
              </h3>
            </div>

            {depositosApartado.length > 0 && (
              <div className="inline-flex flex-wrap items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/70 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDepositoSeleccionadoId("todos")}
                  className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${
                    depositoSeleccionadoId === "todos"
                      ? "bg-amber-100 text-amber-950 font-medium"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Todos ({etiquetaGasoleo(apartadoGasoleo)})
                </button>
                {depositosApartado.map((d) => {
                  const bajo =
                    Number(d.saldo_litros ?? 0) <= UMBRAL_ALERTA_DEPOSITO;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDepositoSeleccionadoId(d.id)}
                      className={`px-3 py-1 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        depositoSeleccionadoId === d.id
                          ? "bg-amber-100 text-amber-950 font-medium"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>{d.nombre}</span>
                      {bajo && (
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {controlDeposito.capacidadMaxima > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                <span>Nivel de ocupación</span>
                <span>
                  {controlDeposito.porcentajeOcupacion.toFixed(1)}% (
                  {formatearLitros(controlDeposito.nivelActual)} /{" "}
                  {formatearLitros(controlDeposito.capacidadMaxima)})
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  style={{
                    width: `${controlDeposito.porcentajeOcupacion}%`,
                  }}
                  className={`h-full rounded-full transition-all duration-300 ${
                    controlDeposito.nivelActual <= UMBRAL_ALERTA_DEPOSITO
                      ? "bg-rose-500"
                      : apartadoGasoleo === "GASOIL_B"
                      ? "bg-indigo-600"
                      : "bg-sky-600"
                  }`}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs tabular-nums">
            <div className="bg-white/95 border border-slate-200/75 rounded-2xl px-4 py-3 flex items-center justify-between shadow-2xs">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Capacidad máxima
              </span>
              <span className="text-sm font-medium text-slate-900">
                {formatearLitros(controlDeposito.capacidadMaxima)}
              </span>
            </div>

            <div className="bg-white/95 border border-slate-200/75 rounded-2xl px-4 py-3 flex items-center justify-between shadow-2xs">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Último precio (€/L)
              </span>
              <span className="text-sm font-medium text-slate-900">
                {formatearCoste(controlDeposito.ultimoPrecio)}
              </span>
            </div>

            <div className="bg-gradient-to-r from-emerald-50/75 to-white border border-emerald-200/60 rounded-2xl px-4 py-3 flex items-center justify-between shadow-2xs">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Litros comprados (entradas)
              </span>
              <span className="text-sm font-medium text-emerald-700">
                {formatearNumeroPlano(controlDeposito.litrosComprados)}
              </span>
            </div>

            <div className="bg-gradient-to-r from-amber-50/75 to-white border border-amber-200/60 rounded-2xl px-4 py-3 flex items-center justify-between shadow-2xs">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Litros consumidos (salidas)
              </span>
              <span className="text-sm font-medium text-amber-800">
                {formatearNumeroPlano(controlDeposito.litrosConsumidos)}
              </span>
            </div>

            <div
              className={`rounded-2xl px-4 py-3 flex items-center justify-between border shadow-2xs ${
                controlDeposito.nivelActual <= UMBRAL_ALERTA_DEPOSITO
                  ? "bg-rose-50/90 border-rose-200"
                  : "bg-gradient-to-r from-indigo-50/75 to-white border-indigo-200/60"
              }`}
            >
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Nivel actual depósito
              </span>
              <span
                className={`text-sm font-medium ${
                  controlDeposito.nivelActual <= UMBRAL_ALERTA_DEPOSITO
                    ? "text-rose-700"
                    : "text-indigo-900"
                }`}
              >
                {formatearNumeroPlano(controlDeposito.nivelActual)}
              </span>
            </div>

            <div className="bg-white/95 border border-slate-200/75 rounded-2xl px-4 py-3 flex items-center justify-between shadow-2xs">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">
                Valor stock actual (€)
              </span>
              <span className="text-sm font-medium text-slate-900">
                {formatearCoste(controlDeposito.valorStockActual)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-sky-50/55 via-white to-indigo-50/45 border border-slate-200/80 rounded-3xl p-5 sm:p-6 space-y-4 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.11)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-900 flex items-center justify-center shrink-0">
                <Fuel className="w-4 h-4" />
              </span>
              <span>
                Movimientos ·{" "}
                <strong className="font-medium text-slate-900">
                  {etiquetaGasoleo(apartadoGasoleo)}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {esAdmin && seleccionadosIds.length > 0 && (
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    void eliminarSeleccionados();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar ({seleccionadosIds.length})</span>
                </button>
              )}

              <button
                type="button"
                disabled={cargando}
                onClick={() => {
                  void cargarDatos(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 bg-sky-100/85 hover:bg-sky-200/80 disabled:opacity-50 text-sky-950 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                />
                <span>Actualizar</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setPanelActivo(panelActivo === "compra" ? "ninguno" : "compra")
                }
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                  panelActivo === "compra"
                    ? "bg-amber-200 text-amber-950 border-amber-300"
                    : "bg-amber-100/80 hover:bg-amber-200/75 text-amber-950 border-amber-200/80"
                }`}
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>Compra / Carga</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setPanelActivo(
                    panelActivo === "repostaje" ? "ninguno" : "repostaje"
                  )
                }
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  panelActivo === "repostaje"
                    ? "bg-indigo-700 text-white"
                    : "bg-indigo-600 hover:bg-indigo-700 text-white"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar repostaje</span>
              </button>
            </div>
          </div>

          {panelActivo === "compra" && (
            <form
              onSubmit={(e) => {
                void guardarCarga(e);
              }}
              className="border-t border-slate-200/80 pt-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end text-xs"
            >
              <div>
                <label className="block font-medium text-slate-700 mb-1 pl-2">
                  Depósito ({etiquetaGasoleo(apartadoGasoleo)})
                </label>
                <select
                  value={cargaDepositoId}
                  onChange={(e) => setCargaDepositoId(e.target.value)}
                  className={`${INPUT_EQUILIBRADO} cursor-pointer`}
                >
                  {(depositosApartado.length > 0
                    ? depositosApartado
                    : depositos
                  ).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1 pl-2">
                  Fecha
                </label>
                <input
                  type="date"
                  value={cargaFecha}
                  onChange={(e) => setCargaFecha(e.target.value)}
                  className={INPUT_EQUILIBRADO}
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1 pl-2">
                  Litros
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={cargaLitros}
                  onChange={(e) => setCargaLitros(e.target.value)}
                  className={INPUT_EQUILIBRADO}
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1 pl-2">
                  Precio / Litro (€)
                </label>
                <input
                  type="number"
                  step="0.00001"
                  value={cargaPrecioLitro}
                  onChange={(e) => setCargaPrecioLitro(e.target.value)}
                  className={INPUT_EQUILIBRADO}
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1 pl-2">
                  Observaciones
                </label>
                <input
                  type="text"
                  value={cargaNotas}
                  onChange={(e) => setCargaNotas(e.target.value)}
                  placeholder="Opcional"
                  className={INPUT_EQUILIBRADO}
                />
              </div>
              <button
                type="submit"
                disabled={guardando}
                className="w-full rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-medium px-4 py-2.5 transition-all cursor-pointer disabled:opacity-50"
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
              className="border-t border-slate-200/80 pt-4 space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-start">
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-2">
                    Depósito
                  </label>
                  <select
                    value={repDepositoId}
                    onChange={(e) => onCambiarDepositoRep(e.target.value)}
                    className={`${INPUT_EQUILIBRADO} cursor-pointer`}
                  >
                    {depositos.length === 0 ? (
                      <option value="">Sin depósitos</option>
                    ) : (
                      depositos.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nombre} · {etiquetaGasoleo(resolverTipoGasoleo(d))}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-2">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={repFecha}
                    onChange={(e) => setRepFecha(e.target.value)}
                    className={INPUT_EQUILIBRADO}
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-2">
                    Conductor
                  </label>
                  {selectorConductorRepostaje}
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-2">
                    Vehículo / Matrícula
                  </label>
                  {selectorMatriculaRepostaje}
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-2">
                    Cód. Obra
                  </label>
                  {selectorObraRepostaje}
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1 pl-2">
                    Litros
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={repLitros}
                    onChange={(e) => setRepLitros(e.target.value)}
                    placeholder="145"
                    className={INPUT_EQUILIBRADO}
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
                  className={`${INPUT_EQUILIBRADO} flex-1`}
                />

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-slate-600 tabular-nums px-2">
                    Total:{" "}
                    <strong className="font-medium text-slate-900">
                      {formatearCoste(importeEstimadoRepostaje)}
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-2.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {guardando ? "Guardando..." : "Guardar repostaje"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-indigo-500/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar fecha, conductor, matrícula u obra..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-10 pr-4 py-2.5 rounded-2xl bg-white text-slate-800 placeholder:text-slate-400 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSoloConObra((prev) => !prev);
                  setSoloSinObra(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] transition-all cursor-pointer border ${
                  soloConObra
                    ? "bg-indigo-100 text-indigo-950 border-indigo-200 font-medium"
                    : "bg-white/90 text-slate-600 border-slate-200/75 hover:text-slate-900"
                }`}
              >
                Con obra
              </button>

              <button
                type="button"
                onClick={() => {
                  setSoloSinObra((prev) => !prev);
                  setSoloConObra(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] transition-all cursor-pointer border ${
                  soloSinObra
                    ? "bg-indigo-100 text-indigo-950 border-indigo-200 font-medium"
                    : "bg-white/90 text-slate-600 border-slate-200/75 hover:text-slate-900"
                }`}
              >
                Reparto horas
              </button>

              <div className="inline-flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/75 text-[11px]">
                {(["TODOS", "COMPRA", "REPOSTAJE"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setFiltroTipo(tp)}
                    className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${
                      filtroTipo === tp
                        ? "bg-indigo-100 text-indigo-950 font-medium"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tp === "TODOS" ? "Todos" : tp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Listado principal de movimientos con selección múltiple */}
        <div className="overflow-x-auto px-1 pb-2 min-h-[240px]">
          <table className="w-full text-xs text-left border-separate border-spacing-y-2 tabular-nums font-normal">
            <thead>
              <tr className="text-slate-500 uppercase text-[10px]">
                <th className="py-2 pl-4 pr-2 font-medium w-8">
                  {esAdmin && (
                    <input
                      type="checkbox"
                      checked={todosVisiblesSeleccionados}
                      onChange={alternarSeleccionTodos}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-200 cursor-pointer"
                      aria-label="Seleccionar todos los movimientos visibles"
                    />
                  )}
                </th>
                <th className="py-2 px-3 font-medium">Fecha</th>
                <th className="py-2 px-3 font-medium">Tipo / Gasoil</th>
                <th className="py-2 px-3 font-medium">Conductor</th>
                <th className="py-2 px-3 font-medium">Vehículo/Matrícula</th>
                <th className="py-2 px-3 font-medium">Cód. Obra</th>
                <th className="py-2 px-3 text-right font-medium">Litros</th>
                <th className="py-2 px-3 text-right font-medium">
                  Precio/Litro
                </th>
                <th className="py-2 px-3 text-right font-medium">Total</th>
                <th className="py-2 px-3 font-medium">Observaciones</th>
                <th className="py-2 pl-2 pr-4 text-right font-medium">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr>
                  <td
                    colSpan={11}
                    className="py-10 px-4 text-center text-slate-400 bg-white border border-slate-200/80 rounded-3xl"
                  >
                    Cargando movimientos de {etiquetaGasoleo(apartadoGasoleo)}...
                  </td>
                </tr>
              ) : movimientosFiltrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="py-10 px-4 text-center text-slate-400 bg-white border border-slate-200/80 rounded-3xl"
                  >
                    No hay movimientos en {etiquetaGasoleo(apartadoGasoleo)} con
                    este filtro.
                  </td>
                </tr>
              ) : (
                movimientosFiltrados.map((mov) => {
                  const enEdicion = editandoId === mov.id;
                  const esCompra = mov.tipoOperacion === "COMPRA";
                  const esGasoilB = mov.tipoGasoleo === "GASOIL_B";
                  const estaMarcado = seleccionadosIds.includes(mov.id);

                  return (
                    <tr
                      key={mov.id}
                      className={`bg-gradient-to-r ${
                        estaMarcado
                          ? "from-rose-50/75 via-white to-white"
                          : esCompra
                          ? "from-amber-50/70 via-white to-white"
                          : "from-indigo-50/35 via-white to-white"
                      } shadow-[0_8px_20px_-12px_rgba(15,23,42,0.09)]`}
                    >
                      <td className="py-2.5 pl-4 pr-2 rounded-l-2xl border-y border-l border-slate-200/75">
                        {esAdmin && (
                          <input
                            type="checkbox"
                            checked={estaMarcado}
                            onChange={() => alternarSeleccion(mov.id)}
                            className="rounded border-slate-300 text-rose-600 focus:ring-rose-200 cursor-pointer"
                            aria-label={`Seleccionar movimiento ${mov.id}`}
                          />
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-600 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion ? (
                          <input
                            type="date"
                            value={editFecha}
                            onChange={(e) => setEditFecha(e.target.value)}
                            className="text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800"
                          />
                        ) : (
                          mov.fechaTexto || "—"
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap border-y border-slate-200/75">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                              esCompra
                                ? "bg-amber-100 text-amber-900"
                                : "bg-emerald-100/80 text-emerald-900"
                            }`}
                          >
                            {mov.tipoOperacion}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
                              esGasoilB
                                ? "bg-indigo-100 text-indigo-900"
                                : "bg-sky-100 text-sky-900"
                            }`}
                          >
                            {etiquetaGasoleo(mov.tipoGasoleo)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 font-medium text-slate-800 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion && !esCompra ? (
                          <input
                            type="text"
                            value={editConductor}
                            onChange={(e) => setEditConductor(e.target.value)}
                            className="w-28 text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800"
                          />
                        ) : (
                          mov.conductor || "—"
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-700 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion && !esCompra ? (
                          <input
                            type="text"
                            value={editMatricula}
                            onChange={(e) => setEditMatricula(e.target.value)}
                            className="w-28 text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 uppercase"
                          />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span>{mov.matricula || "—"}</span>
                            {mov.esTractor && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-900">
                                TRACTOR
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-600 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion && !esCompra ? (
                          <input
                            type="text"
                            value={editObra}
                            onChange={(e) => setEditObra(e.target.value)}
                            className="w-24 text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 uppercase"
                          />
                        ) : mov.codObra ? (
                          <span className="font-medium text-indigo-900 bg-indigo-50/90 px-2.5 py-0.5 rounded-full">
                            {mov.codObra}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                            Reparto horas
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-medium text-slate-800 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion ? (
                          <input
                            type="number"
                            step="0.01"
                            value={editLitros}
                            onChange={(e) => setEditLitros(e.target.value)}
                            className="w-20 text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 text-right"
                          />
                        ) : (
                          formatearNumeroPlano(mov.litros)
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right text-slate-600 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion ? (
                          <input
                            type="number"
                            step="0.00001"
                            value={editPrecio}
                            onChange={(e) => setEditPrecio(e.target.value)}
                            className="w-20 text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 text-right"
                          />
                        ) : (
                          formatearCoste(mov.precioLitro)
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-medium text-slate-800 whitespace-nowrap border-y border-slate-200/75">
                        {enEdicion
                          ? formatearCoste(
                              (Number(editLitros) || 0) *
                                (Number(editPrecio) || 0)
                            )
                          : formatearCoste(mov.total)}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-500 max-w-[180px] truncate border-y border-slate-200/75">
                        {enEdicion ? (
                          <input
                            type="text"
                            value={editNotas}
                            onChange={(e) => setEditNotas(e.target.value)}
                            className="w-32 text-xs px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800"
                          />
                        ) : (
                          mov.observaciones || "—"
                        )}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 rounded-r-2xl text-right whitespace-nowrap border-y border-r border-slate-200/75">
                        {esAdmin ? (
                          enEdicion ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={guardando}
                                onClick={() => {
                                  void guardarEdicion(mov);
                                }}
                                className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 cursor-pointer"
                                title="Guardar cambios"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelarEdicion}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                title="Cancelar"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={guardando}
                                onClick={() => iniciarEdicion(mov)}
                                className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 cursor-pointer"
                                title="Modificar"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={guardando}
                                onClick={() => {
                                  void eliminarMovimiento(mov);
                                }}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 cursor-pointer"
                                title="Eliminar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Consumo por vehículo con filtro temporal, quién ha repostado y esquema */}
        <div className="bg-gradient-to-br from-slate-50/70 via-white to-indigo-50/35 border border-slate-200/80 rounded-3xl p-5 sm:p-6 space-y-4 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.09)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-900 flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-medium text-slate-900">
                  Consumo por vehículo · {etiquetaGasoleo(apartadoGasoleo)}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pulsa un vehículo para ver quién ha repostado, su esquema y
                  detalle.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/75 text-[11px]">
                {(
                  [
                    { id: "TODOS", label: "Todos" },
                    { id: "SEMANAL", label: "Semanal" },
                    { id: "MENSUAL", label: "Mensual" },
                    { id: "ANUAL", label: "Anual" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriodoConsumo(p.id)}
                    className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${
                      periodoConsumo === p.id
                        ? "bg-indigo-100 text-indigo-950 font-medium"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-slate-500 tabular-nums">
                {resumenVehiculos.length} vehículos
              </span>
            </div>
          </div>

          {resumenVehiculos.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              No hay consumos registrados en vehículos para{" "}
              {etiquetaGasoleo(apartadoGasoleo)} en el periodo seleccionado.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs tabular-nums">
              {resumenVehiculos.map((v) => {
                const estaExpandido = vehiculoExpandido === v.matricula;
                return (
                  <div
                    key={v.matricula}
                    onClick={() =>
                      setVehiculoExpandido(estaExpandido ? null : v.matricula)
                    }
                    className={`bg-white border rounded-2xl px-4 py-3 space-y-2 cursor-pointer transition-all ${
                      estaExpandido
                        ? "border-indigo-400 ring-2 ring-indigo-100"
                        : "border-slate-200/80 hover:border-indigo-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {v.matricula}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded-full">
                          {v.repostajesCount} rep.
                        </span>
                        {estaExpandido ? (
                          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span>Litros:</span>
                      <strong className="text-slate-900">
                        {formatearLitros(v.litros)}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span>Importe:</span>
                      <strong className="text-slate-900">
                        {formatearCoste(v.importe)}
                      </strong>
                    </div>

                    {v.conductores.length > 0 && (
                      <div className="pt-1.5 border-t border-slate-100 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                          Quién ha repostado
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {v.conductores.map((c) => (
                            <span
                              key={c.nombre}
                              className="inline-flex items-center gap-1 text-[10px] bg-slate-50 text-slate-700 border border-slate-200/70 px-2 py-0.5 rounded-full"
                            >
                              <User className="w-2.5 h-2.5 text-indigo-500" />
                              <span>{c.nombre}</span>
                              <strong className="text-slate-900">
                                ({formatearNumeroPlano(c.litros)} L)
                              </strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Esquema y detalle del vehículo seleccionado */}
          {fichaVehiculoActiva && (
            <div className="bg-white border border-indigo-200/80 rounded-2xl p-4 space-y-3 text-xs tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-medium">
                    {fichaVehiculoActiva.matricula}
                  </span>
                  <span className="text-slate-600">
                    Esquema y repostajes ({periodoConsumo.toLowerCase()})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setVehiculoExpandido(null)}
                  className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cerrar detalle
                </button>
              </div>

              {/* Esquema visual por vehículo y repostaje */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-sky-50/70 border border-sky-200/70 px-3 py-2">
                  <span className="text-[10px] uppercase tracking-wider text-sky-800 block">
                    1 · Origen
                  </span>
                  <strong className="text-slate-900">
                    {etiquetaGasoleo(apartadoGasoleo)} ·{" "}
                    {fichaVehiculoActiva.repostajesCount} repostajes
                  </strong>
                </div>

                <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 px-3 py-2">
                  <span className="text-[10px] uppercase tracking-wider text-amber-800 block">
                    2 · Conductores
                  </span>
                  <strong className="text-slate-900">
                    {fichaVehiculoActiva.conductores
                      .map((c) => `${c.nombre} (${formatearNumeroPlano(c.litros)} L)`)
                      .join(", ") || "—"}
                  </strong>
                </div>

                <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/70 px-3 py-2">
                  <span className="text-[10px] uppercase tracking-wider text-indigo-800 block">
                    3 · Consumo total
                  </span>
                  <strong className="text-slate-900">
                    {formatearLitros(fichaVehiculoActiva.litros)} ·{" "}
                    {formatearCoste(fichaVehiculoActiva.importe)}
                  </strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100">
                      <th className="py-1.5 pr-2 font-medium">Fecha</th>
                      <th className="py-1.5 px-2 font-medium">Conductor</th>
                      <th className="py-1.5 px-2 font-medium">Destino / Obra</th>
                      <th className="py-1.5 px-2 font-medium">Depósito</th>
                      <th className="py-1.5 px-2 text-right font-medium">
                        Litros
                      </th>
                      <th className="py-1.5 pl-2 text-right font-medium">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fichaVehiculoActiva.detalleRepostajes.map((rep) => (
                      <tr key={rep.id}>
                        <td className="py-1.5 pr-2 text-slate-600 whitespace-nowrap">
                          {rep.fecha}
                        </td>
                        <td className="py-1.5 px-2 font-medium text-slate-800 whitespace-nowrap">
                          {rep.conductor}
                        </td>
                        <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                          {rep.obra}
                        </td>
                        <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                          {rep.deposito}
                        </td>
                        <td className="py-1.5 px-2 text-right font-medium text-slate-900 whitespace-nowrap">
                          {formatearLitros(rep.litros)}
                        </td>
                        <td className="py-1.5 pl-2 text-right font-medium text-slate-900 whitespace-nowrap">
                          {formatearCoste(rep.importe)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {toasts.length > 0 && (
          <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
            {toasts.map((t) => {
              const esAlerta = t.variante === "alerta";
              const esError = t.variante === "error";
              return (
                <div
                  key={t.id}
                  className={`pointer-events-auto rounded-2xl px-4 py-3 text-xs flex items-start justify-between gap-3 shadow-lg border backdrop-blur-md ${
                    esError
                      ? "bg-rose-50/95 text-rose-900 border-rose-200"
                      : esAlerta
                      ? "bg-amber-50/95 text-amber-950 border-amber-300"
                      : "bg-emerald-50/95 text-emerald-950 border-emerald-200"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {esAlerta ? (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    ) : esError ? (
                      <X className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium">{t.titulo}</p>
                      <p className="text-[11px] opacity-85 mt-0.5">
                        {t.mensaje}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setToasts((prev) =>
                        prev.filter((item) => item.id !== t.id)
                      )
                    }
                    className="w-5 h-5 rounded-full hover:bg-black/5 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="Cerrar notificación"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModuloShell>
  );
}