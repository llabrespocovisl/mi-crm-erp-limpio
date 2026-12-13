"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import ModuloShell from "../components/ModuloShell";
import {
  CalendarDays,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
  Trash2,
  X,
} from "lucide-react";

type RolInterno = "admin" | "jefe" | "operario";
type VistaVacaciones = "resumen" | "registro" | "ficha";

interface AusenciaRegistro {
  id: string;
  empleado: string;
  tipo_ausencia: string;
  fecha_inicio: string;
  fecha_fin: string;
  dias_descontar: number;
  notas: string;
}

interface EmpleadoVacaciones {
  nombre: string;
  fechaIngreso: string;
  mesesTrabajados: number;
  diasGenerados: number;
  diasDisfrutados: number;
  vacacionesAnticipadas: number;
  saldoDisponible: number;
  estadoTexto: string;
  tonoEstado: "verde" | "ambar" | "rojo" | "neutro";
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const EMPLEADOS_BASE: Array<{
  nombre: string;
  fechaIngreso: string;
  anticipadas?: number;
}> = [
  { nombre: "MONICA HEREDIA CORTES", fechaIngreso: "" },
  { nombre: "NOELIA CONTRERAS CARRION", fechaIngreso: "2026-07-22" },
  { nombre: "ANTONIO RAMIS NADAL", fechaIngreso: "2025-12-02" },
  { nombre: "PEDRO CANTERO MEDINA", fechaIngreso: "2026-10-19" },
  { nombre: "JEAN GBAYORO", fechaIngreso: "" },
  { nombre: "JOAN DIDAD ORELL MORENO", fechaIngreso: "2026-01-14", anticipadas: 15 },
  { nombre: "JUNIOR", fechaIngreso: "" },
  { nombre: "MARCELL", fechaIngreso: "" },
  { nombre: "MARCK", fechaIngreso: "" },
  { nombre: "BARTOLOME DIEGOPONCE GARCIA", fechaIngreso: "" },
  { nombre: "JUAN DAVID LEON ZAMBRANO", fechaIngreso: "" },
];

const REGISTROS_INICIALES: AusenciaRegistro[] = [
  {
    id: "reg-1",
    empleado: "JOAN DIDAD ORELL MORENO",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-30",
    fecha_fin: "2026-11-30",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-2",
    empleado: "JOAN DIDAD ORELL MORENO",
    tipo_ausencia: "Vacaciones",
    fecha_inicio: "2026-11-09",
    fecha_fin: "2026-11-20",
    dias_descontar: 12,
    notas: "",
  },
  {
    id: "reg-3",
    empleado: "JOAN DIDAD ORELL MORENO",
    tipo_ausencia: "Vacaciones",
    fecha_inicio: "2026-12-17",
    fecha_fin: "2026-12-31",
    dias_descontar: 15,
    notas: "",
  },
  {
    id: "reg-4",
    empleado: "JUAN DAVID LEON ZAMBRANO",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-24",
    fecha_fin: "2026-11-24",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-5",
    empleado: "MARCK",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-23",
    fecha_fin: "2026-11-23",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-6",
    empleado: "MARCK",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-04",
    fecha_fin: "2026-11-04",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-7",
    empleado: "PEDRO CANTERO MEDINA",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-04",
    fecha_fin: "2026-11-04",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-8",
    empleado: "ANTONIO RAMIS NADAL",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-03",
    fecha_fin: "2026-11-03",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-9",
    empleado: "PEDRO CANTERO MEDINA",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-03",
    fecha_fin: "2026-11-03",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-10",
    empleado: "ANTONIO RAMIS NADAL",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-20",
    fecha_fin: "2026-11-20",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-11",
    empleado: "PEDRO CANTERO MEDINA",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-20",
    fecha_fin: "2026-11-20",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-12",
    empleado: "BARTOLOME DIEGOPONCE GARCIA",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-20",
    fecha_fin: "2026-11-20",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-13",
    empleado: "JUAN DAVID LEON ZAMBRANO",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-20",
    fecha_fin: "2026-11-20",
    dias_descontar: 1,
    notas: "",
  },
  {
    id: "reg-14",
    empleado: "BARTOLOME DIEGOPONCE GARCIA",
    tipo_ausencia: "Libre",
    fecha_inicio: "2026-11-19",
    fecha_fin: "2026-11-19",
    dias_descontar: 1,
    notas: "",
  },
];

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function parsearFechaISO(iso: string): Date | null {
  if (!iso) return null;
  const partes = iso.split("-").map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null;
  return new Date(Date.UTC(partes[0], partes[1] - 1, partes[2]));
}

function calcularMesesTrabajados(fechaIngresoISO: string, fechaRefISO: string): number {
  const inicio = parsearFechaISO(fechaIngresoISO);
  const ref = parsearFechaISO(fechaRefISO);
  if (!inicio || !ref || ref < inicio) return 0;
  const diffDias = (ref.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24);
  return Number((diffDias / 30.4375).toFixed(2));
}

function calcularDiasEntreFechas(inicioISO: string, finISO: string): number {
  const d1 = parsearFechaISO(inicioISO);
  const d2 = parsearFechaISO(finISO);
  if (!d1 || !d2 || d2 < d1) return 1;
  return Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function hayCruceFechas(
  aInicio: string,
  aFin: string,
  bInicio: string,
  bFin: string
): boolean {
  const i1 = parsearFechaISO(aInicio)?.getTime();
  const f1 = parsearFechaISO(aFin)?.getTime();
  const i2 = parsearFechaISO(bInicio)?.getTime();
  const f2 = parsearFechaISO(bFin)?.getTime();
  if (!i1 || !f1 || !i2 || !f2) return false;
  return i1 <= f2 && i2 <= f1;
}

function formatearNumero(n: number): string {
  return n.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function VacacionesPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("admin");
  const [vista, setVista] = useState<VistaVacaciones>("resumen");
  const [registros, setRegistros] = useState<AusenciaRegistro[]>(REGISTROS_INICIALES);
  const [busqueda, setBusqueda] = useState<string>("");
  const [empleadoFicha, setEmpleadoFicha] = useState<string>(
    "JOAN DIDAD ORELL MORENO"
  );
  const [fechaReferencia, setFechaReferencia] = useState<string>("2026-12-12");

  const [cargando, setCargando] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [tablaPendiente, setTablaPendiente] = useState<boolean>(false);
  const [aviso, setAviso] = useState<{
    tipo: "ok" | "info" | "error";
    texto: string;
  } | null>(null);

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [formEmpleado, setFormEmpleado] = useState<string>(
    EMPLEADOS_BASE[0].nombre
  );
  const [formTipo, setFormTipo] = useState<string>("Libre");
  const [formInicio, setFormInicio] = useState<string>("2026-12-12");
  const [formFin, setFormFin] = useState<string>("2026-12-12");
  const [formDias, setFormDias] = useState<string>("1");
  const [formNotas, setFormNotas] = useState<string>("");

  const puedeGestionar = rolActual === "admin" || rolActual === "jefe";

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setAviso(null);

    if (!supabase) {
      setCargando(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", user.id)
        .single();
      setRolActual(normalizarRol(profile?.rol));
    }

    const res = await supabase
      .from("vacaciones_ausencias")
      .select("*")
      .order("fecha_inicio", { ascending: false });

    if (res.error) {
      const msg = String(res.error.message || "").toLowerCase();
      if (res.error.code === "PGRST205" || msg.includes("could not find")) {
        setTablaPendiente(true);
      } else {
        setAviso({
          tipo: "error",
          texto: `Error al cargar ausencias: ${res.error.message}`,
        });
      }
    } else if (Array.isArray(res.data) && res.data.length > 0) {
      setTablaPendiente(false);
      setRegistros(
        res.data.map((row, idx) => {
          const r = row as Record<string, unknown>;
          return {
            id: String(r.id || `db-${idx}`),
            empleado: String(r.empleado || ""),
            tipo_ausencia: String(r.tipo_ausencia || "Libre"),
            fecha_inicio: String(r.fecha_inicio || ""),
            fecha_fin: String(r.fecha_fin || r.fecha_inicio || ""),
            dias_descontar: Number(r.dias_descontar ?? 1) || 1,
            notas: String(r.notas || ""),
          };
        })
      );
    }

    setCargando(false);
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const resumenEmpleados = useMemo<EmpleadoVacaciones[]>(() => {
    return EMPLEADOS_BASE.map((emp) => {
      const ausenciasEmp = registros.filter(
        (r) => r.empleado.toUpperCase() === emp.nombre.toUpperCase()
      );
      const diasDisfrutados = ausenciasEmp.reduce(
        (acc, r) => acc + (Number(r.dias_descontar) || 0),
        0
      );
      const mesesTrabajados = emp.fechaIngreso
        ? calcularMesesTrabajados(emp.fechaIngreso, fechaReferencia)
        : 0;
      const diasGenerados = emp.fechaIngreso
        ? Number((mesesTrabajados * 2.5).toFixed(2))
        : 0;
      const vacacionesAnticipadas = emp.anticipadas ?? 0;
      const saldoDisponible = emp.fechaIngreso
        ? Number(
            (diasGenerados - diasDisfrutados - vacacionesAnticipadas).toFixed(2)
          )
        : 0;

      let estadoTexto = "—";
      let tonoEstado: EmpleadoVacaciones["tonoEstado"] = "neutro";

      if (emp.fechaIngreso) {
        const redondeado = Math.round(saldoDisponible);
        const etiquetaDias = `${redondeado >= 0 && redondeado < 10 ? "0" : ""}${redondeado} d`;
        if (saldoDisponible < 0) {
          estadoTexto = `🔴 ${redondeado} d`;
          tonoEstado = "rojo";
        } else if (saldoDisponible <= 3) {
          estadoTexto = `🟨 ${etiquetaDias}`;
          tonoEstado = "ambar";
        } else {
          const bloques = saldoDisponible >= 20 ? "🟩🟩🟩" : "🟩";
          estadoTexto = `${bloques} ${etiquetaDias}`;
          tonoEstado = "verde";
        }
      }

      return {
        nombre: emp.nombre,
        fechaIngreso: emp.fechaIngreso,
        mesesTrabajados,
        diasGenerados,
        diasDisfrutados,
        vacacionesAnticipadas,
        saldoDisponible,
        estadoTexto,
        tonoEstado,
      };
    });
  }, [registros, fechaReferencia]);

  const totalesGenerales = useMemo(() => {
    const generados = resumenEmpleados.reduce(
      (acc, e) => acc + e.diasGenerados,
      0
    );
    const disfrutados = resumenEmpleados.reduce(
      (acc, e) => acc + e.diasDisfrutados,
      0
    );
    const anticipadas = resumenEmpleados.reduce(
      (acc, e) => acc + e.vacacionesAnticipadas,
      0
    );
    const saldoTotal = Number((generados - disfrutados - anticipadas).toFixed(2));
    return {
      empleadosCount: EMPLEADOS_BASE.length,
      generados: Number(generados.toFixed(2)),
      disfrutados: Number(disfrutados.toFixed(2)),
      anticipadas: Number(anticipadas.toFixed(2)),
      saldoTotal,
    };
  }, [resumenEmpleados]);

  const registrosConSolapamiento = useMemo(() => {
    return registros.map((reg, idx) => {
      const cruces = registros.filter(
        (otro, oIdx) =>
          oIdx !== idx &&
          hayCruceFechas(
            reg.fecha_inicio,
            reg.fecha_fin,
            otro.fecha_inicio,
            otro.fecha_fin
          )
      ).length;
      return {
        ...reg,
        cruces,
      };
    });
  }, [registros]);

  const empleadosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return resumenEmpleados;
    return resumenEmpleados.filter((e) => e.nombre.toLowerCase().includes(q));
  }, [resumenEmpleados, busqueda]);

  const registrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return registrosConSolapamiento;
    return registrosConSolapamiento.filter(
      (r) =>
        r.empleado.toLowerCase().includes(q) ||
        r.tipo_ausencia.toLowerCase().includes(q) ||
        r.notas.toLowerCase().includes(q)
    );
  }, [registrosConSolapamiento, busqueda]);

  const fichaSeleccionada = useMemo(() => {
    return (
      resumenEmpleados.find(
        (e) => e.nombre.toUpperCase() === empleadoFicha.toUpperCase()
      ) || resumenEmpleados[0]
    );
  }, [resumenEmpleados, empleadoFicha]);

  const historialEmpleado = useMemo(() => {
    if (!fichaSeleccionada) return [];
    return registros.filter(
      (r) => r.empleado.toUpperCase() === fichaSeleccionada.nombre.toUpperCase()
    );
  }, [registros, fichaSeleccionada]);

  const abrirModalRegistro = () => {
    setFormEmpleado(fichaSeleccionada?.nombre || EMPLEADOS_BASE[0].nombre);
    setFormTipo("Libre");
    setFormInicio("2026-12-12");
    setFormFin("2026-12-12");
    setFormDias("1");
    setFormNotas("");
    setModalAbierto(true);
  };

  const handleCrearAusencia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setAviso(null);

    const diasNum =
      Number(formDias) > 0
        ? Number(formDias)
        : calcularDiasEntreFechas(formInicio, formFin || formInicio);

    const payload = {
      empleado: formEmpleado,
      tipo_ausencia: formTipo,
      fecha_inicio: formInicio,
      fecha_fin: formFin || formInicio,
      dias_descontar: diasNum,
      notas: formNotas.trim(),
    };

    try {
      let idCreado = `reg-${Date.now()}`;
      if (supabase && !tablaPendiente) {
        const { data, error } = await supabase
          .from("vacaciones_ausencias")
          .insert(payload)
          .select("*")
          .single();
        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo guardar en Supabase: ${error.message}`,
          });
          return;
        }
        if (data?.id) idCreado = String(data.id);
      }

      setRegistros((prev) => [{ ...payload, id: idCreado }, ...prev]);
      setModalAbierto(false);
      setAviso({
        tipo: "ok",
        texto: `Ausencia registrada para ${payload.empleado}.`,
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarRegistro = async (id: string) => {
    if (!puedeGestionar || guardando) return;
    setGuardando(true);
    setAviso(null);
    try {
      if (supabase && !tablaPendiente) {
        const { error } = await supabase
          .from("vacaciones_ausencias")
          .delete()
          .eq("id", id);
        if (error) {
          setAviso({
            tipo: "error",
            texto: `No se pudo eliminar el registro: ${error.message}`,
          });
          return;
        }
      }
      setRegistros((prev) => prev.filter((r) => r.id !== id));
      setAviso({ tipo: "ok", texto: "Registro eliminado." });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ModuloShell
      titulo="Control de Vacaciones y Días Libres"
      descripcion="Devengo mensual (2,5 días/mes), saldo disponible, registro de ausencias con detección de cruces y ficha por empleado."
      soloOperarioPermitido={true}
    >
      <div className="space-y-6">
        {aviso && (
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
              aviso.tipo === "ok"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : aviso.tipo === "info"
                ? "bg-[#FCF9EE] text-[#5C4D1E] border-[#ECE4C6]"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            {aviso.tipo === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{aviso.texto}</span>
          </div>
        )}

        {/* Cabecera de pestañas y acciones */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["resumen", "Resumen de Vacaciones"],
                ["registro", "Registro de Ausencias"],
                ["ficha", "Ficha Empleado"],
              ] as const
            ).map(([clave, etiqueta]) => (
              <button
                key={clave}
                type="button"
                onClick={() => setVista(clave)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  vista === clave
                    ? "bg-[#27272A] text-white"
                    : "bg-white text-[#5A5A62] border border-stone-200 hover:bg-[#FCFBF8]"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs text-[#5A5A62]">
              <span>Fecha cálculo:</span>
              <input
                type="date"
                value={fechaReferencia}
                onChange={(e) => setFechaReferencia(e.target.value)}
                className="bg-transparent text-[#27272A] font-medium focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={cargarDatos}
              disabled={cargando || guardando}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-[#FCFBF8] text-xs font-medium text-[#5A5A62] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>

            <button
              type="button"
              onClick={abrirModalRegistro}
              className="inline-flex items-center gap-2 bg-[#27272A] hover:bg-zinc-800 text-white font-semibold text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar ausencia</span>
            </button>
          </div>
        </div>

        {/* Tarjetas totales generales */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 tabular-nums">
          <div className="bg-white p-4 rounded-2xl border border-stone-200">
            <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
              Empleados registrados
            </p>
            <p className="text-xl font-bold text-[#27272A] mt-1">
              {totalesGenerales.empleadosCount}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-stone-200">
            <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
              Días generados (total)
            </p>
            <p className="text-xl font-bold text-[#27272A] mt-1">
              {formatearNumero(totalesGenerales.generados)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-stone-200">
            <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
              Días disfrutados (total)
            </p>
            <p className="text-xl font-bold text-[#27272A] mt-1">
              {formatearNumero(totalesGenerales.disfrutados)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-stone-200">
            <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
              Vacaciones anticipadas
            </p>
            <p className="text-xl font-bold text-[#27272A] mt-1">
              {formatearNumero(totalesGenerales.anticipadas)}
            </p>
          </div>
          <div className="bg-[#FCF9EE] p-4 rounded-2xl border border-[#E5D6A3] col-span-2 lg:col-span-1">
            <p className="text-[10px] font-semibold uppercase text-[#5C4D1E]">
              Saldo disponible total
            </p>
            <p className="text-xl font-bold text-[#27272A] mt-1">
              {formatearNumero(totalesGenerales.saldoTotal)}
            </p>
          </div>
        </div>

        {/* Buscador */}
        {vista !== "ficha" && (
          <div className="bg-white p-4 rounded-2xl border border-stone-200 flex items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8A93]" />
              <input
                type="text"
                placeholder="Buscar empleado, tipo de ausencia o nota..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
              />
            </div>
            <p className="hidden md:block text-[11px] text-[#686870]">
              Devengo = 2,5 días/mes trabajado · Saldo = Generados - Disfrutados - Anticipadas
            </p>
          </div>
        )}

        {/* VISTA 1: RESUMEN DE VACACIONES */}
        {vista === "resumen" && (
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FCFBF8] border-b border-stone-200 text-[#7A7A82] uppercase text-[10px]">
                    <th className="py-3 px-4">Empleado</th>
                    <th className="py-3 px-4">Fecha de ingreso</th>
                    <th className="py-3 px-4 text-right">Meses trabajados</th>
                    <th className="py-3 px-4 text-right">Días generados</th>
                    <th className="py-3 px-4 text-right">Días disfrutados</th>
                    <th className="py-3 px-4 text-right">Vac. anticipadas</th>
                    <th className="py-3 px-4 text-right">Saldo disponible</th>
                    <th className="py-3 px-4">Estado visual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {empleadosFiltrados.map((emp) => (
                    <tr
                      key={emp.nombre}
                      onClick={() => {
                        setEmpleadoFicha(emp.nombre);
                        setVista("ficha");
                      }}
                      className="hover:bg-[#FCFBF8] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-[#27272A]">
                        {emp.nombre}
                      </td>
                      <td className="py-3 px-4 text-[#5A5A62]">
                        {emp.fechaIngreso || "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-[#5A5A62]">
                        {emp.fechaIngreso ? formatearNumero(emp.mesesTrabajados) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-[#5A5A62]">
                        {emp.fechaIngreso ? formatearNumero(emp.diasGenerados) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-[#5A5A62]">
                        {emp.fechaIngreso ? formatearNumero(emp.diasDisfrutados) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-[#5A5A62]">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.vacacionesAnticipadas)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-[#27272A]">
                        {emp.fechaIngreso ? formatearNumero(emp.saldoDisponible) : "—"}
                      </td>
                      <td className="py-3 px-4 font-medium">{emp.estadoTexto}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VISTA 2: REGISTRO DE AUSENCIAS Y SOLAPAMIENTOS */}
        {vista === "registro" && (
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FCFBF8] border-b border-stone-200 text-[#7A7A82] uppercase text-[10px]">
                    <th className="py-3 px-4">Empleado</th>
                    <th className="py-3 px-4">Tipo de ausencia</th>
                    <th className="py-3 px-4">Fecha inicio</th>
                    <th className="py-3 px-4">Fecha fin</th>
                    <th className="py-3 px-4 text-right">Días a descontar</th>
                    <th className="py-3 px-4">Notas</th>
                    <th className="py-3 px-4">Alerta solapamiento</th>
                    {puedeGestionar && (
                      <th className="py-3 px-4 text-right">Acción</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  {registrosFiltrados.map((reg) => (
                    <tr key={reg.id} className="hover:bg-[#FCFBF8]">
                      <td className="py-3 px-4 font-semibold text-[#27272A]">
                        {reg.empleado}
                      </td>
                      <td className="py-3 px-4 text-[#5A5A62]">
                        {reg.tipo_ausencia}
                      </td>
                      <td className="py-3 px-4 text-[#5A5A62]">
                        {reg.fecha_inicio}
                      </td>
                      <td className="py-3 px-4 text-[#5A5A62]">
                        {reg.fecha_fin}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#27272A]">
                        {formatearNumero(reg.dias_descontar)}
                      </td>
                      <td className="py-3 px-4 text-[#686870]">
                        {reg.notas || "—"}
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {reg.cruces > 0 ? (
                          <span className="text-amber-800">
                            ⚠️ COINCIDE CON {reg.cruces} MÁS
                          </span>
                        ) : (
                          <span className="text-emerald-700">✅ Sin cruce</span>
                        )}
                      </td>
                      {puedeGestionar && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleEliminarRegistro(reg.id)}
                            className="p-1.5 text-[#7A7A82] hover:text-rose-700 cursor-pointer"
                            title="Eliminar ausencia"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VISTA 3: FICHA INDIVIDUAL DE EMPLEADO */}
        {vista === "ficha" && fichaSeleccionada && (
          <div className="space-y-5">
            <div className="bg-white p-5 rounded-2xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FCF9EE] border border-[#E5D6A3] flex items-center justify-center text-[#7D6A2A]">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#7A7A82]">
                    Seleccione empleado
                  </p>
                  <select
                    value={fichaSeleccionada.nombre}
                    onChange={(e) => setEmpleadoFicha(e.target.value)}
                    className="mt-1 px-3 py-1.5 text-xs font-bold bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                  >
                    {EMPLEADOS_BASE.map((emp) => (
                      <option key={emp.nombre} value={emp.nombre}>
                        {emp.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="text-xs text-[#5A5A62] tabular-nums">
                Estado:{" "}
                <span className="font-bold text-[#27272A]">
                  {fichaSeleccionada.estadoTexto}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
                  Fecha de ingreso
                </p>
                <p className="text-sm font-bold text-[#27272A] mt-1">
                  {fichaSeleccionada.fechaIngreso || "—"}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
                  Meses trabajados
                </p>
                <p className="text-sm font-bold text-[#27272A] mt-1">
                  {fichaSeleccionada.fechaIngreso
                    ? formatearNumero(fichaSeleccionada.mesesTrabajados)
                    : "—"}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
                  Días generados
                </p>
                <p className="text-sm font-bold text-[#27272A] mt-1">
                  {fichaSeleccionada.fechaIngreso
                    ? formatearNumero(fichaSeleccionada.diasGenerados)
                    : "—"}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
                  Días disfrutados
                </p>
                <p className="text-sm font-bold text-[#27272A] mt-1">
                  {formatearNumero(fichaSeleccionada.diasDisfrutados)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-stone-200">
                <p className="text-[10px] font-semibold uppercase text-[#7A7A82]">
                  Vac. anticipadas
                </p>
                <p className="text-sm font-bold text-[#27272A] mt-1">
                  {formatearNumero(fichaSeleccionada.vacacionesAnticipadas)}
                </p>
              </div>
              <div className="bg-[#FCF9EE] p-4 rounded-2xl border border-[#E5D6A3]">
                <p className="text-[10px] font-semibold uppercase text-[#5C4D1E]">
                  Saldo disponible
                </p>
                <p className="text-sm font-bold text-[#27272A] mt-1">
                  {fichaSeleccionada.fechaIngreso
                    ? formatearNumero(fichaSeleccionada.saldoDisponible)
                    : "—"}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#EFECE4] flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#7D6A2A]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#27272A]">
                  Historial de vacaciones y ausencias del empleado
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#FCFBF8] border-b border-stone-200 text-[#7A7A82] uppercase text-[10px]">
                      <th className="py-2.5 px-4">Tipo de ausencia</th>
                      <th className="py-2.5 px-4">Fecha inicio</th>
                      <th className="py-2.5 px-4">Fecha fin</th>
                      <th className="py-2.5 px-4 text-right">Días a descontar</th>
                      <th className="py-2.5 px-4">Notas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFE9]">
                    {historialEmpleado.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-6 px-4 text-center text-[#686870]"
                        >
                          Sin ausencias ni vacaciones registradas para este empleado.
                        </td>
                      </tr>
                    ) : (
                      historialEmpleado.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2.5 px-4 font-semibold text-[#27272A]">
                            {h.tipo_ausencia}
                          </td>
                          <td className="py-2.5 px-4 text-[#5A5A62]">
                            {h.fecha_inicio}
                          </td>
                          <td className="py-2.5 px-4 text-[#5A5A62]">
                            {h.fecha_fin}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-[#27272A]">
                            {formatearNumero(h.dias_descontar)}
                          </td>
                          <td className="py-2.5 px-4 text-[#686870]">
                            {h.notas || "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODAL NUEVA AUSENCIA */}
        {modalAbierto && (
          <div className="fixed inset-0 bg-zinc-950/40 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-stone-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#27272A]">
                    Registrar ausencia o vacaciones
                  </h3>
                  <p className="text-xs text-[#686870]">
                    Actualiza el saldo y comprueba cruces de fechas automáticamente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-8 h-8 rounded-lg bg-[#F8F7F4] hover:bg-[#EFECE4] flex items-center justify-center text-[#5A5A62] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCrearAusencia} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Empleado
                  </label>
                  <select
                    value={formEmpleado}
                    onChange={(e) => setFormEmpleado(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                  >
                    {EMPLEADOS_BASE.map((emp) => (
                      <option key={emp.nombre} value={emp.nombre}>
                        {emp.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Tipo de ausencia
                    </label>
                    <select
                      value={formTipo}
                      onChange={(e) => setFormTipo(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    >
                      <option value="Libre">Libre</option>
                      <option value="Vacaciones">Vacaciones</option>
                      <option value="Asuntos propios">Asuntos propios</option>
                      <option value="Baja / Médico">Baja / Médico</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Días a descontar
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={formDias}
                      onChange={(e) => setFormDias(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Fecha inicio
                    </label>
                    <input
                      type="date"
                      required
                      value={formInicio}
                      onChange={(e) => {
                        setFormInicio(e.target.value);
                        if (!formFin || formFin < e.target.value) {
                          setFormFin(e.target.value);
                        }
                      }}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#27272A]">
                      Fecha fin
                    </label>
                    <input
                      type="date"
                      required
                      value={formFin}
                      onChange={(e) => setFormFin(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#27272A]">
                    Notas
                  </label>
                  <input
                    type="text"
                    placeholder="Observaciones opcionales"
                    value={formNotas}
                    onChange={(e) => setFormNotas(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-[#FCFBF8] border border-stone-200 rounded-xl text-[#27272A]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFECE4]">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#5A5A62] bg-[#F8F7F4] hover:bg-[#EFECE4] rounded-xl cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {guardando ? "Guardando..." : "Guardar registro"}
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
