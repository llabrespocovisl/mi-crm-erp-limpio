"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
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
  Download,
  LayoutGrid,
  Table2,
  CalendarRange,
  SlidersHorizontal,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";
type VistaVacaciones = "resumen" | "registro" | "calendario" | "ficha";

interface AusenciaRegistro {
  id: string;
  empleado: string;
  tipo_ausencia: string;
  fecha_inicio: string;
  fecha_fin: string;
  dias_descontar: number;
  notas: string;
}

interface AjusteEmpleadoLocal {
  fechaIngreso?: string;
  anticipadas?: number;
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

const AJUSTES_LOCAL_KEY = "vacaciones_ajustes_empleados_v1";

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

function formatearFechaISO(anio: number, mes0: number, dia: number): string {
  const mm = String(mes0 + 1).padStart(2, "0");
  const dd = String(dia).padStart(2, "0");
  return `${anio}-${mm}-${dd}`;
}

function calcularMesesTrabajados(
  fechaIngresoISO: string,
  fechaRefISO: string
): number {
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

function exportarCsvVacaciones(nombreArchivo: string, filas: string[][]) {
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

function leerAjustesLocales(): Record<string, AjusteEmpleadoLocal> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(AJUSTES_LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Record<string, AjusteEmpleadoLocal>) : {};
  } catch {
    return {};
  }
}

function guardarAjustesLocales(mapa: Record<string, AjusteEmpleadoLocal>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AJUSTES_LOCAL_KEY, JSON.stringify(mapa));
  } catch {
    // Ignorar
  }
}

export default function VacacionesPage() {
  const [rolActual, setRolActual] = useState<RolInterno>("admin");
  const [vista, setVista] = useState<VistaVacaciones>("resumen");
  const [formatoResumen, setFormatoResumen] = useState<"tabla" | "tarjetas">(
    "tarjetas"
  );
  const [registros, setRegistros] =
    useState<AusenciaRegistro[]>(REGISTROS_INICIALES);
  const [ajustesEmpleados, setAjustesEmpleados] = useState<
    Record<string, AjusteEmpleadoLocal>
  >({});
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroEstadoSaldo, setFiltroEstadoSaldo] = useState<string>("TODOS");
  const [filtroTipoAusencia, setFiltroTipoAusencia] = useState<string>("TODOS");
  const [soloSolapados, setSoloSolapados] = useState<boolean>(false);

  const [empleadoFicha, setEmpleadoFicha] = useState<string>(
    "JOAN DIDAD ORELL MORENO"
  );
  const [fechaReferencia, setFechaReferencia] = useState<string>("2026-12-12");
  const [mesCalendario, setMesCalendario] = useState<string>("2026-12");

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

  useEffect(() => {
    setAjustesEmpleados(leerAjustesLocales());
  }, []);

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
    void cargarDatos();
  }, [cargarDatos]);

  const resumenEmpleados = useMemo<EmpleadoVacaciones[]>(() => {
    return EMPLEADOS_BASE.map((emp) => {
      const ajuste = ajustesEmpleados[emp.nombre];
      const fechaIngreso =
        ajuste?.fechaIngreso !== undefined
          ? ajuste.fechaIngreso
          : emp.fechaIngreso;
      const vacacionesAnticipadas =
        ajuste?.anticipadas !== undefined
          ? ajuste.anticipadas
          : emp.anticipadas ?? 0;

      const ausenciasEmp = registros.filter(
        (r) => r.empleado.toUpperCase() === emp.nombre.toUpperCase()
      );
      const diasDisfrutados = ausenciasEmp.reduce(
        (acc, r) => acc + (Number(r.dias_descontar) || 0),
        0
      );
      const mesesTrabajados = fechaIngreso
        ? calcularMesesTrabajados(fechaIngreso, fechaReferencia)
        : 0;
      const diasGenerados = fechaIngreso
        ? Number((mesesTrabajados * 2.5).toFixed(2))
        : 0;
      const saldoDisponible = fechaIngreso
        ? Number(
            (diasGenerados - diasDisfrutados - vacacionesAnticipadas).toFixed(2)
          )
        : 0;

      let estadoTexto = "Sin fecha ingreso";
      let tonoEstado: EmpleadoVacaciones["tonoEstado"] = "neutro";

      if (fechaIngreso) {
        const redondeado = Math.round(saldoDisponible);
        const etiquetaDias = `${
          redondeado >= 0 && redondeado < 10 ? "0" : ""
        }${redondeado} d`;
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
        fechaIngreso,
        mesesTrabajados,
        diasGenerados,
        diasDisfrutados,
        vacacionesAnticipadas,
        saldoDisponible,
        estadoTexto,
        tonoEstado,
      };
    });
  }, [registros, fechaReferencia, ajustesEmpleados]);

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

  const crucesEnFormulario = useMemo(() => {
    if (!formInicio) return [];
    const fin = formFin || formInicio;
    return registros.filter((r) =>
      hayCruceFechas(formInicio, fin, r.fecha_inicio, r.fecha_fin)
    );
  }, [registros, formInicio, formFin]);

  const simulacionSaldoFormulario = useMemo(() => {
    const emp = resumenEmpleados.find(
      (e) => e.nombre.toUpperCase() === formEmpleado.toUpperCase()
    );
    const dias = Number(formDias) || 0;
    if (!emp || !emp.fechaIngreso) return null;
    const estimado = Number((emp.saldoDisponible - dias).toFixed(2));
    return {
      actual: emp.saldoDisponible,
      estimado,
      dias,
    };
  }, [resumenEmpleados, formEmpleado, formDias]);

  const empleadosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return resumenEmpleados.filter((e) => {
      if (q && !e.nombre.toLowerCase().includes(q)) return false;
      if (filtroEstadoSaldo === "SIN_FECHA" && e.fechaIngreso) return false;
      if (filtroEstadoSaldo === "CON_FECHA" && !e.fechaIngreso) return false;
      if (
        filtroEstadoSaldo === "BAJO" &&
        (!e.fechaIngreso || e.saldoDisponible > 3)
      ) {
        return false;
      }
      if (
        filtroEstadoSaldo === "NEGATIVO" &&
        (!e.fechaIngreso || e.saldoDisponible >= 0)
      ) {
        return false;
      }
      return true;
    });
  }, [resumenEmpleados, busqueda, filtroEstadoSaldo]);

  const registrosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return registrosConSolapamiento.filter((r) => {
      if (
        filtroTipoAusencia !== "TODOS" &&
        r.tipo_ausencia.toLowerCase() !== filtroTipoAusencia.toLowerCase()
      ) {
        return false;
      }
      if (soloSolapados && r.cruces === 0) return false;
      if (!q) return true;
      return (
        r.empleado.toLowerCase().includes(q) ||
        r.tipo_ausencia.toLowerCase().includes(q) ||
        r.notas.toLowerCase().includes(q)
      );
    });
  }, [registrosConSolapamiento, busqueda, filtroTipoAusencia, soloSolapados]);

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

  const diasDelCalendario = useMemo(() => {
    const [anioStr, mesStr] = mesCalendario.split("-");
    const anio = Number(anioStr) || 2026;
    const mes0 = (Number(mesStr) || 12) - 1;
    const totalDias = new Date(Date.UTC(anio, mes0 + 1, 0)).getUTCDate();
    const primerDiaSemana =
      (new Date(Date.UTC(anio, mes0, 1)).getUTCDay() + 6) % 7;

    const celdas: Array<{
      fechaISO: string | null;
      dia: number | null;
      ausentes: AusenciaRegistro[];
    }> = [];

    for (let i = 0; i < primerDiaSemana; i += 1) {
      celdas.push({ fechaISO: null, dia: null, ausentes: [] });
    }

    for (let d = 1; d <= totalDias; d += 1) {
      const fechaISO = formatearFechaISO(anio, mes0, d);
      const ausentes = registros.filter((r) =>
        hayCruceFechas(fechaISO, fechaISO, r.fecha_inicio, r.fecha_fin)
      );
      celdas.push({ fechaISO, dia: d, ausentes });
    }

    return celdas;
  }, [mesCalendario, registros]);

  const abrirModalRegistro = (empleadoPreseleccionado?: string) => {
    setFormEmpleado(
      empleadoPreseleccionado ||
        fichaSeleccionada?.nombre ||
        EMPLEADOS_BASE[0].nombre
    );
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

  function actualizarAjusteEmpleado(
    nombre: string,
    campo: keyof AjusteEmpleadoLocal,
    valor: string | number
  ) {
    setAjustesEmpleados((prev) => {
      const actual = prev[nombre] || {};
      const siguiente = {
        ...prev,
        [nombre]: {
          ...actual,
          [campo]: valor,
        },
      };
      guardarAjustesLocales(siguiente);
      return siguiente;
    });
  }

  function descargarCsvActual() {
    const hoy = new Date().toISOString().slice(0, 10);
    if (vista === "registro") {
      exportarCsvVacaciones(`ausencias-${hoy}.csv`, [
        [
          "Empleado",
          "Tipo",
          "Fecha inicio",
          "Fecha fin",
          "Días descontar",
          "Cruces",
          "Notas",
        ],
        ...registrosFiltrados.map((r) => [
          r.empleado,
          r.tipo_ausencia,
          r.fecha_inicio,
          r.fecha_fin,
          String(r.dias_descontar),
          String(r.cruces),
          r.notas,
        ]),
      ]);
      return;
    }

    exportarCsvVacaciones(`vacaciones-${hoy}.csv`, [
      [
        "Empleado",
        "Fecha ingreso",
        "Meses trabajados",
        "Días generados",
        "Días disfrutados",
        "Vac. anticipadas",
        "Saldo disponible",
      ],
      ...empleadosFiltrados.map((e) => [
        e.nombre,
        e.fechaIngreso,
        String(e.mesesTrabajados),
        String(e.diasGenerados),
        String(e.diasDisfrutados),
        String(e.vacacionesAnticipadas),
        String(e.saldoDisponible),
      ]),
    ]);
  }

  return (
    <ModuloShell
      titulo="Control de Vacaciones y Días Libres"
      descripcion="Saldo y ausencias por empleado: devengo de 2,5 días/mes, calendario de ausencias y ficha individual."
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-stone-800`}
      >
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

        {/* Cabecera de pestañas y acciones */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["resumen", "Por empleado"],
                ["registro", "Registro de ausencias"],
                ["calendario", "Calendario"],
                ["ficha", "Ficha individual"],
              ] as const
            ).map(([clave, etiqueta]) => (
              <button
                key={clave}
                type="button"
                onClick={() => setVista(clave)}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  vista === clave
                    ? "bg-stone-900 text-white"
                    : "bg-white/95 text-stone-600 border border-stone-200/80 hover:bg-[#FAF9F6]"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 bg-white/95 border border-stone-200/80 rounded-full px-3.5 py-1.5 text-xs text-stone-600">
              <span>Fecha cálculo:</span>
              <input
                type="date"
                value={fechaReferencia}
                onChange={(e) => setFechaReferencia(e.target.value)}
                className="bg-transparent text-stone-900 font-medium focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={descargarCsvActual}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-stone-200/80 bg-white/95 hover:bg-[#FAF9F6] text-xs font-medium text-stone-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-stone-500" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void cargarDatos()}
              disabled={cargando || guardando}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-stone-200/80 bg-white/95 hover:bg-[#FAF9F6] text-xs font-medium text-stone-700 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>

            <button
              type="button"
              onClick={() => abrirModalRegistro()}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-4 py-2 rounded-full transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar ausencia</span>
            </button>
          </div>
        </div>

        {/* Barra de búsqueda y filtros */}
        {(vista === "resumen" || vista === "registro") && (
          <div className="bg-white/95 p-3.5 sm:p-4 rounded-[26px] border border-stone-200/75 space-y-2.5 text-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative w-full sm:w-96">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar empleado, tipo de ausencia o nota..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-4 py-1.5 text-xs bg-[#FAF9F6] border border-stone-200/80 rounded-full text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {vista === "resumen" && (
                  <>
                    <select
                      aria-label="Filtrar por estado de saldo"
                      value={filtroEstadoSaldo}
                      onChange={(e) => setFiltroEstadoSaldo(e.target.value)}
                      className="px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-[11px] font-medium text-stone-700 cursor-pointer"
                    >
                      <option value="TODOS">Todos los empleados</option>
                      <option value="CON_FECHA">Con fecha de ingreso</option>
                      <option value="BAJO">Saldo bajo (≤ 3 días)</option>
                      <option value="NEGATIVO">Saldo negativo</option>
                      <option value="SIN_FECHA">Sin fecha de ingreso</option>
                    </select>

                    <div className="inline-flex rounded-full border border-stone-200/80 bg-[#FAF9F6] p-1">
                      <button
                        type="button"
                        onClick={() => setFormatoResumen("tarjetas")}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                          formatoResumen === "tarjetas"
                            ? "bg-white text-stone-900 border border-stone-200/70"
                            : "text-stone-600"
                        }`}
                      >
                        <LayoutGrid className="w-3 h-3" />
                        Tarjetas
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormatoResumen("tabla")}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                          formatoResumen === "tabla"
                            ? "bg-white text-stone-900 border border-stone-200/70"
                            : "text-stone-600"
                        }`}
                      >
                        <Table2 className="w-3 h-3" />
                        Tabla
                      </button>
                    </div>
                  </>
                )}

                {vista === "registro" && (
                  <>
                    <select
                      aria-label="Filtrar por tipo de ausencia"
                      value={filtroTipoAusencia}
                      onChange={(e) => setFiltroTipoAusencia(e.target.value)}
                      className="px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/80 text-[11px] font-medium text-stone-700 cursor-pointer"
                    >
                      <option value="TODOS">Todos los tipos</option>
                      <option value="Libre">Libre</option>
                      <option value="Vacaciones">Vacaciones</option>
                      <option value="Asuntos propios">Asuntos propios</option>
                      <option value="Baja / Médico">Baja / Médico</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setSoloSolapados((prev) => !prev)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                        soloSolapados
                          ? "bg-amber-100 border-amber-300 text-amber-900"
                          : "bg-[#FAF9F6] border-stone-200/80 text-stone-600"
                      }`}
                    >
                      Solo solapamientos
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VISTA 1: POR EMPLEADO (TARJETAS) */}
        {vista === "resumen" && formatoResumen === "tarjetas" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {empleadosFiltrados.map((emp) => (
              <div
                key={emp.nombre}
                className="bg-white/95 border border-stone-200/75 rounded-[28px] p-5 flex flex-col justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setEmpleadoFicha(emp.nombre);
                          setVista("ficha");
                        }}
                        className="font-semibold text-stone-900 hover:text-indigo-700 text-xs sm:text-sm text-left cursor-pointer"
                      >
                        {emp.nombre}
                      </button>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {emp.fechaIngreso
                          ? `Ingreso: ${emp.fechaIngreso} · ${formatearNumero(emp.mesesTrabajados)} meses`
                          : "Pendiente de fecha de ingreso"}
                      </p>
                    </div>
                    <span className="text-xs font-medium shrink-0">
                      {emp.estadoTexto}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-100 text-[11px]">
                    <div>
                      <span className="text-stone-400 block">Generados</span>
                      <strong className="text-stone-800">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.diasGenerados)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-stone-400 block">Disfrutados</span>
                      <strong className="text-stone-800">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.diasDisfrutados)
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-stone-400 block">
                        Saldo {emp.nombre.split(" ")[0].toLowerCase()}
                      </span>
                      <strong className="text-indigo-700 font-semibold">
                        {emp.fechaIngreso
                          ? `${formatearNumero(emp.saldoDisponible)} d`
                          : "—"}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setEmpleadoFicha(emp.nombre);
                      setVista("ficha");
                    }}
                    className="px-3 py-1 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-stone-700 font-medium cursor-pointer"
                  >
                    Ver ficha
                  </button>
                  <button
                    type="button"
                    onClick={() => abrirModalRegistro(emp.nombre)}
                    className="px-3 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium cursor-pointer"
                  >
                    + Ausencia
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* VISTA 1: POR EMPLEADO (TABLA) */}
        {vista === "resumen" && formatoResumen === "tabla" && (
          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-stone-200/75 text-stone-400 uppercase text-[10px]">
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
                <tbody className="divide-y divide-stone-100">
                  {empleadosFiltrados.map((emp) => (
                    <tr
                      key={emp.nombre}
                      onClick={() => {
                        setEmpleadoFicha(emp.nombre);
                        setVista("ficha");
                      }}
                      className="hover:bg-[#FAF9F6] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-stone-900">
                        {emp.nombre}
                      </td>
                      <td className="py-3 px-4 text-stone-500">
                        {emp.fechaIngreso || "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-stone-600">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.mesesTrabajados)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-stone-600">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.diasGenerados)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-stone-600">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.diasDisfrutados)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right text-stone-600">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.vacacionesAnticipadas)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-stone-900">
                        {emp.fechaIngreso
                          ? formatearNumero(emp.saldoDisponible)
                          : "—"}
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
          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-stone-200/75 text-stone-400 uppercase text-[10px]">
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
                <tbody className="divide-y divide-stone-100">
                  {registrosFiltrados.map((reg) => (
                    <tr key={reg.id} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4 font-semibold text-stone-900">
                        {reg.empleado}
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {reg.tipo_ausencia}
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {reg.fecha_inicio}
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {reg.fecha_fin}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-stone-900">
                        {formatearNumero(reg.dias_descontar)}
                      </td>
                      <td className="py-3 px-4 text-stone-500">
                        {reg.notas || "—"}
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {reg.cruces > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-50/90 text-amber-800 border border-amber-200/80 text-[11px]">
                            ⚠️ COINCIDE CON {reg.cruces} MÁS
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 text-[11px]">
                            ✅ Sin cruce
                          </span>
                        )}
                      </td>
                      {puedeGestionar && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void handleEliminarRegistro(reg.id)}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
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

        {/* VISTA 3: CALENDARIO MENSUAL DE AUSENCIAS */}
        {vista === "calendario" && (
          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarRange className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-semibold text-stone-900">
                  Ausencias por día
                </h3>
              </div>

              <label className="inline-flex items-center gap-2 bg-[#FAF9F6] border border-stone-200/80 rounded-full px-3.5 py-1.5 text-xs text-stone-600">
                <span>Mes:</span>
                <input
                  type="month"
                  value={mesCalendario}
                  onChange={(e) => setMesCalendario(e.target.value)}
                  className="bg-transparent text-stone-900 font-medium focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-medium text-stone-400">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2 text-xs">
              {diasDelCalendario.map((celda, idx) => {
                if (!celda.dia || !celda.fechaISO) {
                  return <div key={`vacio-${idx}`} className="min-h-[82px]" />;
                }
                const numAusentes = celda.ausentes.length;
                return (
                  <div
                    key={celda.fechaISO}
                    className={`min-h-[82px] rounded-2xl border p-2 flex flex-col justify-between ${
                      numAusentes > 1
                        ? "bg-amber-50/70 border-amber-200/80"
                        : numAusentes === 1
                        ? "bg-[#FAF9F6] border-stone-200/80"
                        : "bg-white border-stone-100"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-800 text-[11px]">
                        {celda.dia}
                      </span>
                      {numAusentes > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-white border border-stone-200/70 text-[10px] font-medium text-stone-700">
                          {numAusentes}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 mt-1">
                      {celda.ausentes.slice(0, 2).map((a) => (
                        <p
                          key={`${celda.fechaISO}-${a.id}`}
                          className="text-[10px] text-stone-700 truncate bg-white/80 rounded-lg px-1.5 py-0.5"
                          title={`${a.empleado} (${a.tipo_ausencia})`}
                        >
                          {a.empleado.split(" ")[0]} · {a.tipo_ausencia}
                        </p>
                      ))}
                      {celda.ausentes.length > 2 && (
                        <p className="text-[10px] text-stone-500">
                          +{celda.ausentes.length - 2} más
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VISTA 4: FICHA INDIVIDUAL DE EMPLEADO */}
        {vista === "ficha" && fichaSeleccionada && (
          <div className="space-y-5">
            <div className="bg-white/95 p-5 rounded-[28px] border border-stone-200/75 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FAF9F6] border border-stone-200/80 flex items-center justify-center text-indigo-600">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-stone-400">
                    Seleccione empleado
                  </p>
                  <select
                    value={fichaSeleccionada.nombre}
                    onChange={(e) => setEmpleadoFicha(e.target.value)}
                    className="mt-1 px-3.5 py-1.5 text-xs font-semibold bg-[#FAF9F6] border border-stone-200/80 rounded-full text-stone-900"
                  >
                    {EMPLEADOS_BASE.map((emp) => (
                      <option key={emp.nombre} value={emp.nombre}>
                        {emp.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-stone-500">
                  Estado:{" "}
                  <strong className="text-stone-900">
                    {fichaSeleccionada.estadoTexto}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => abrirModalRegistro(fichaSeleccionada.nombre)}
                  className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                >
                  + Registrar ausencia
                </button>
              </div>
            </div>

            <div className="bg-white/95 p-4 rounded-[26px] border border-stone-200/75 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-stone-600">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                <span>Ajuste de devengo para {fichaSeleccionada.nombre}:</span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-full px-3 py-1">
                  <span className="text-stone-500">Ingreso:</span>
                  <input
                    type="date"
                    value={fichaSeleccionada.fechaIngreso}
                    onChange={(e) =>
                      actualizarAjusteEmpleado(
                        fichaSeleccionada.nombre,
                        "fechaIngreso",
                        e.target.value
                      )
                    }
                    className="bg-transparent text-stone-900 font-medium focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-full px-3 py-1">
                  <span className="text-stone-500">Anticipadas:</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={fichaSeleccionada.vacacionesAnticipadas}
                    onChange={(e) =>
                      actualizarAjusteEmpleado(
                        fichaSeleccionada.nombre,
                        "anticipadas",
                        Number(e.target.value) || 0
                      )
                    }
                    className="w-16 bg-transparent text-stone-900 font-medium focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
              <div className="bg-white/95 p-4 rounded-[24px] border border-stone-200/75">
                <p className="text-[11px] font-medium text-stone-400">
                  Fecha de ingreso
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-1">
                  {fichaSeleccionada.fechaIngreso || "—"}
                </p>
              </div>
              <div className="bg-white/95 p-4 rounded-[24px] border border-stone-200/75">
                <p className="text-[11px] font-medium text-stone-400">
                  Meses trabajados
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-1">
                  {fichaSeleccionada.fechaIngreso
                    ? formatearNumero(fichaSeleccionada.mesesTrabajados)
                    : "—"}
                </p>
              </div>
              <div className="bg-white/95 p-4 rounded-[24px] border border-stone-200/75">
                <p className="text-[11px] font-medium text-stone-400">
                  Días generados
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-1">
                  {fichaSeleccionada.fechaIngreso
                    ? formatearNumero(fichaSeleccionada.diasGenerados)
                    : "—"}
                </p>
              </div>
              <div className="bg-white/95 p-4 rounded-[24px] border border-stone-200/75">
                <p className="text-[11px] font-medium text-stone-400">
                  Días disfrutados
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-1">
                  {formatearNumero(fichaSeleccionada.diasDisfrutados)}
                </p>
              </div>
              <div className="bg-white/95 p-4 rounded-[24px] border border-stone-200/75">
                <p className="text-[11px] font-medium text-stone-400">
                  Vac. anticipadas
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-1">
                  {formatearNumero(fichaSeleccionada.vacacionesAnticipadas)}
                </p>
              </div>
              <div className="bg-[#FAF9F6] p-4 rounded-[24px] border border-indigo-200/80">
                <p className="text-[11px] font-medium text-indigo-700">
                  Saldo disponible
                </p>
                <p className="text-sm font-semibold text-stone-900 mt-1">
                  {fichaSeleccionada.fechaIngreso
                    ? formatearNumero(fichaSeleccionada.saldoDisponible)
                    : "—"}
                </p>
              </div>
            </div>

            <div className="bg-white/95 rounded-[28px] border border-stone-200/75 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-stone-100 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-semibold text-stone-900">
                  Historial de vacaciones y ausencias del empleado
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-stone-200/75 text-stone-400 uppercase text-[10px]">
                      <th className="py-2.5 px-4">Tipo de ausencia</th>
                      <th className="py-2.5 px-4">Fecha inicio</th>
                      <th className="py-2.5 px-4">Fecha fin</th>
                      <th className="py-2.5 px-4 text-right">Días a descontar</th>
                      <th className="py-2.5 px-4">Notas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {historialEmpleado.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-6 px-4 text-center text-stone-400"
                        >
                          Sin ausencias ni vacaciones registradas para este empleado.
                        </td>
                      </tr>
                    ) : (
                      historialEmpleado.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2.5 px-4 font-semibold text-stone-900">
                            {h.tipo_ausencia}
                          </td>
                          <td className="py-2.5 px-4 text-stone-600">
                            {h.fecha_inicio}
                          </td>
                          <td className="py-2.5 px-4 text-stone-600">
                            {h.fecha_fin}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-stone-900">
                            {formatearNumero(h.dias_descontar)}
                          </td>
                          <td className="py-2.5 px-4 text-stone-500">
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
          <div className="fixed inset-0 bg-stone-900/25 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-[#F7F5F0] border border-stone-200/80 rounded-[34px] max-w-lg w-full p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Registrar ausencia o vacaciones
                  </h3>
                  <p className="text-xs text-stone-500">
                    Simula el saldo del empleado elegido y comprueba cruces de fechas.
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

              <form
                onSubmit={handleCrearAusencia}
                className="space-y-3.5 text-xs"
              >
                <div className="space-y-1">
                  <label className="font-medium text-stone-700">
                    Empleado
                  </label>
                  <select
                    value={formEmpleado}
                    onChange={(e) => setFormEmpleado(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                  >
                    {EMPLEADOS_BASE.map((emp) => (
                      <option key={emp.nombre} value={emp.nombre}>
                        {emp.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                {simulacionSaldoFormulario && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-white border border-stone-200/80 flex items-center justify-between text-[11px]">
                    <span className="text-stone-500">
                      Saldo actual de {formEmpleado.split(" ")[0]}:{" "}
                      <strong className="text-stone-900">
                        {formatearNumero(simulacionSaldoFormulario.actual)} d
                      </strong>
                    </span>
                    <span
                      className={`font-semibold ${
                        simulacionSaldoFormulario.estimado < 0
                          ? "text-rose-700"
                          : "text-indigo-700"
                      }`}
                    >
                      Estimado: {formatearNumero(simulacionSaldoFormulario.estimado)} d
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Tipo de ausencia
                    </label>
                    <select
                      value={formTipo}
                      onChange={(e) => setFormTipo(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    >
                      <option value="Libre">Libre</option>
                      <option value="Vacaciones">Vacaciones</option>
                      <option value="Asuntos propios">Asuntos propios</option>
                      <option value="Baja / Médico">Baja / Médico</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Días a descontar
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={formDias}
                      onChange={(e) => setFormDias(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Fecha inicio
                    </label>
                    <input
                      type="date"
                      required
                      value={formInicio}
                      onChange={(e) => {
                        const nuevaInicio = e.target.value;
                        const nuevaFin =
                          !formFin || formFin < nuevaInicio
                            ? nuevaInicio
                            : formFin;
                        setFormInicio(nuevaInicio);
                        setFormFin(nuevaFin);
                        setFormDias(
                          String(calcularDiasEntreFechas(nuevaInicio, nuevaFin))
                        );
                      }}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-stone-700">
                      Fecha fin
                    </label>
                    <input
                      type="date"
                      required
                      value={formFin}
                      onChange={(e) => {
                        const nuevaFin = e.target.value;
                        setFormFin(nuevaFin);
                        if (formInicio) {
                          setFormDias(
                            String(calcularDiasEntreFechas(formInicio, nuevaFin))
                          );
                        }
                      }}
                      className="w-full px-3.5 py-2.5 bg-white border border-stone-200/80 rounded-2xl text-stone-900"
                    />
                  </div>
                </div>

                {crucesEnFormulario.length > 0 && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-900 text-[11px]">
                    Aviso: coinciden{" "}
                    <strong>{crucesEnFormulario.length}</strong> registro(s) en
                    esas fechas ({crucesEnFormulario[0].empleado}).
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-medium text-stone-700">Notas</label>
                  <input
                    type="text"
                    placeholder="Observaciones opcionales"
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