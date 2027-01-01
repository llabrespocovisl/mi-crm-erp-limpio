"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Building2,
  Users,
  Truck,
  LayoutGrid,
  Table as TableIcon,
  RefreshCw,
  Download,
  FileText,
  CheckCircle2,
  AlertTriangle,
  X,
  Calendar,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  Sparkles,
  Scale,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";
type NivelAnalisis = "OBRAS" | "OPERARIOS" | "VEHICULOS";
type VistaModulo = "TARJETAS" | "TABLA";
type PestanaTarjeta = "RESUMEN" | "ESQUEMA" | "SIMULAR" | "DESGLOSE";
type FiltroRentabilidad = "TODOS" | "GANANCIA" | "PERDIDA" | "SIN_FACTURAR";

interface FilaViabilidadBd {
  id: string;
  cod_obra: string;
  obra?: string | null;
  cliente?: string | null;
  facturacion_simulada?: number | null;
  notas?: string | null;
}

interface ObraFila {
  id: string;
  codigo?: string | null;
  nombre?: string | null;
  cliente?: string | null;
  presupuesto?: number | null;
}

interface InformeDiarioFila {
  id: string;
  fecha?: string | null;
  obra?: string | null;
  cod_obra?: string | null;
  cliente?: string | null;
  operario?: string | null;
  vehiculo?: string | null;
  horas?: number | null;
  con_martillo?: boolean | null;
  precio_hora?: number | null;
  importe?: number | null;
  total?: number | null;
  estado?: string | null;
}

interface FacturaFila {
  id: string;
  numero?: string | null;
  fecha?: string | null;
  obra?: string | null;
  cod_obra?: string | null;
  cliente?: string | null;
  total?: number | null;
  importe_total?: number | null;
  base_imponible?: number | null;
  estado?: string | null;
}

interface DepositoGasoil {
  id: string;
  codigo?: string | null;
  nombre?: string | null;
  tipo_gasoleo?: string | null;
}

interface RepostajeFila {
  id: string;
  deposito_id?: string | null;
  fecha?: string | null;
  matricula_o_equipo?: string | null;
  operario_nombre?: string | null;
  obra_nombre?: string | null;
  litros?: number | null;
  precio_litro?: number | null;
  importe_total?: number | null;
}

interface OperarioFila {
  id: string;
  nombre?: string | null;
  apellidos?: string | null;
  precio_hora?: number | null;
  extra_martillo?: number | null;
}

interface VehiculoFila {
  id: string;
  matricula?: string | null;
  codigo_o_matricula?: string | null;
  nombre?: string | null;
  coste_hora?: number | null;
}

interface FilaAnalisis {
  clave: string;
  titulo: string;
  subtitulo: string;
  horas: number;
  produccionPartes: number;
  facturacionEmitida: number;
  facturacionBase: number;
  costeHoras: number;
  gasoilA: number;
  gasoilB: number;
  gasoilTotal: number;
  costeTotal: number;
  beneficio: number;
  margenReal: number;
  facturacionSimulada: number;
  margenSimulado: number;
  sinFacturar: boolean;
  enPerdida: boolean;
}

interface ToastItem {
  id: string;
  variante: "exito" | "alerta" | "error";
  titulo: string;
  mensaje: string;
}

const INPUT_ESTILO =
  "w-full text-xs px-3.5 py-2.5 rounded-2xl bg-slate-50/90 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 border border-slate-200/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all";

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function normalizarCodigoObra(raw: string | null | undefined): string {
  const limpio = String(raw ?? "").trim().toUpperCase();
  if (!limpio || limpio === "SIN OBRA" || limpio === "REPARTO HORAS") {
    return "";
  }
  const matchCod = limpio.match(/COD\.?\s*\d+/i);
  if (matchCod) {
    return matchCod[0].replace(/\s+/g, "").toUpperCase();
  }
  return limpio.split("·")[0].trim();
}

function resolverTipoGasoleo(
  dep?: DepositoGasoil,
  matricula?: string | null
): "GASOIL_A" | "GASOIL_B" {
  const candidato = String(dep?.tipo_gasoleo ?? "").trim().toUpperCase();
  if (
    candidato === "B" ||
    candidato === "GASOIL_B" ||
    candidato === "GASOIL B"
  ) {
    return "GASOIL_B";
  }
  const textoDep = `${dep?.codigo ?? ""} ${dep?.nombre ?? ""}`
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
  const mat = String(matricula ?? "").toUpperCase();
  if (
    mat.includes("BOBCAT") ||
    mat.includes("TAKEUCHI") ||
    mat.includes("TRACTOR")
  ) {
    return "GASOIL_B";
  }
  return "GASOIL_A";
}

function dentroDeRango(
  fechaRaw: string | null | undefined,
  activo: boolean,
  desde: string,
  hasta: string
): boolean {
  if (!activo) return true;
  if (!fechaRaw) return true;
  const f = String(fechaRaw).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return true;
  if (desde && f < desde) return false;
  if (hasta && f > hasta) return false;
  return true;
}

function formatearMoneda(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0,00 €";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function formatearHoras(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0 h";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })} h`;
}

function formatearPorcentaje(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  if (!Number.isFinite(num)) return "0,0%";
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export default function ViabilidadPage() {
  const [rolUsuario, setRolUsuario] = useState<RolInterno>("admin");
  const [cargando, setCargando] = useState(true);
  const [guardandoSimId, setGuardandoSimId] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [nivel, setNivel] = useState<NivelAnalisis>("OBRAS");
  const [vista, setVista] = useState<VistaModulo>("TARJETAS");
  const [filtroRentabilidad, setFiltroRentabilidad] =
    useState<FiltroRentabilidad>("TODOS");
  const [busqueda, setBusqueda] = useState("");

  const [usarRangoFecha, setUsarRangoFecha] = useState(false);
  const [fechaDesde, setFechaDesde] = useState("2026-11-01");
  const [fechaHasta, setFechaHasta] = useState("2026-11-30");

  const [pestanaPorClave, setPestanaPorClave] = useState<
    Record<string, PestanaTarjeta>
  >({});
  const [simulacionDraft, setSimulacionDraft] = useState<Record<string, string>>(
    {}
  );
  const [margenObjetivo, setMargenObjetivo] = useState("20");
  const [descuentoPrueba, setDescuentoPrueba] = useState("10");

  const [viabilidadBd, setViabilidadBd] = useState<FilaViabilidadBd[]>([]);
  const [obras, setObras] = useState<ObraFila[]>([]);
  const [informes, setInformes] = useState<InformeDiarioFila[]>([]);
  const [facturas, setFacturas] = useState<FacturaFila[]>([]);
  const [depositos, setDepositos] = useState<DepositoGasoil[]>([]);
  const [repostajes, setRepostajes] = useState<RepostajeFila[]>([]);
  const [operarios, setOperarios] = useState<OperarioFila[]>([]);
  const [vehiculos, setVehiculos] = useState<VehiculoFila[]>([]);

  const esOperario = rolUsuario === "operario";

  const pushToast = useCallback(
    (variante: ToastItem["variante"], titulo: string, mensaje: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variante, titulo, mensaje }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  const cargarDatos = useCallback(
    async (mostrarToast = false) => {
      setCargando(true);
      setErrorCarga(null);

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const user = sessionData.session?.user;
        let rolDetectado: RolInterno = "admin";

        if (user) {
          const meta = (user.user_metadata || {}) as Record<string, unknown>;
          const { data: profile } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", user.id)
            .single();
          const p = (profile || {}) as Record<string, unknown>;
          rolDetectado = normalizarRol(String(p.rol || meta.rol || "admin"));
        }
        setRolUsuario(rolDetectado);

        if (rolDetectado === "operario") {
          setCargando(false);
          return;
        }

        const [
          { data: viabData },
          { data: obrasData },
          { data: infData },
          { data: facData },
          { data: depData },
          { data: repData },
          { data: opData },
          { data: vehData },
        ] = await Promise.all([
          supabase.from("viabilidad").select("*"),
          supabase.from("obras").select("*"),
          supabase.from("informes_diarios").select("*"),
          supabase.from("facturas").select("*"),
          supabase.from("depositos_gasoil").select("*"),
          supabase.from("repostajes_gasoil").select("*"),
          supabase.from("operarios").select("*"),
          supabase.from("vehiculos").select("*"),
        ]);

        const listaViab = (viabData ?? []) as FilaViabilidadBd[];
        setViabilidadBd(listaViab);
        setObras((obrasData ?? []) as ObraFila[]);
        setInformes((infData ?? []) as InformeDiarioFila[]);
        setFacturas((facData ?? []) as FacturaFila[]);
        setDepositos((depData ?? []) as DepositoGasoil[]);
        setRepostajes((repData ?? []) as RepostajeFila[]);
        setOperarios((opData ?? []) as OperarioFila[]);
        setVehiculos((vehData ?? []) as VehiculoFila[]);

        const inicialSim: Record<string, string> = {};
        listaViab.forEach((row) => {
          const cod = normalizarCodigoObra(row.cod_obra);
          if (
            cod &&
            row.facturacion_simulada !== undefined &&
            row.facturacion_simulada !== null
          ) {
            inicialSim[cod] = String(row.facturacion_simulada);
          }
        });
        setSimulacionDraft((prev) => ({ ...inicialSim, ...prev }));

        if (mostrarToast) {
          pushToast(
            "exito",
            "Viabilidad actualizada",
            "Datos cruzados con informes diarios, gasóleo y facturas."
          );
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Error cargando datos de viabilidad";
        setErrorCarga(msg);
        pushToast("error", "Error de carga", msg);
      } finally {
        setCargando(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    void cargarDatos(false);
  }, [cargarDatos]);

  const mapaDepositos = useMemo(() => {
    const map = new Map<string, DepositoGasoil>();
    depositos.forEach((d) => map.set(d.id, d));
    return map;
  }, [depositos]);

  const tarifasOperario = useMemo(() => {
    const map = new Map<string, { precioHora: number; extraMartillo: number }>();
    operarios.forEach((o) => {
      const full = `${String(o.nombre ?? "").trim()} ${String(
        o.apellidos ?? ""
      ).trim()}`
        .trim()
        .toUpperCase();
      if (full) {
        map.set(full, {
          precioHora: Number(o.precio_hora || 0),
          extraMartillo: Number(o.extra_martillo || 0),
        });
      }
    });
    return map;
  }, [operarios]);

  const tarifasVehiculo = useMemo(() => {
    const map = new Map<string, number>();
    vehiculos.forEach((v) => {
      const clave = String(v.matricula ?? v.codigo_o_matricula ?? "")
        .trim()
        .toUpperCase();
      if (clave) {
        map.set(clave, Number(v.coste_hora || 0));
      }
    });
    return map;
  }, [vehiculos]);

  const calculosCompletos = useMemo(() => {
    const informesValidos = informes.filter((inf) =>
      dentroDeRango(inf.fecha, usarRangoFecha, fechaDesde, fechaHasta)
    );

    const facturasValidas = facturas.filter((fac) => {
      const st = String(fac.estado ?? "").trim().toUpperCase();
      if (st === "ANULADA" || st === "CANCELADA") return false;
      return dentroDeRango(fac.fecha, usarRangoFecha, fechaDesde, fechaHasta);
    });

    const repostajesValidos = repostajes.filter((rep) =>
      dentroDeRango(rep.fecha, usarRangoFecha, fechaDesde, fechaHasta)
    );

    const mapaBdSim = new Map<string, number>();
    viabilidadBd.forEach((row) => {
      const cod = normalizarCodigoObra(row.cod_obra);
      if (cod) {
        mapaBdSim.set(cod, Number(row.facturacion_simulada || 0));
      }
    });

    const obrasMeta = new Map<string, { nombre: string; cliente: string }>();
    obras.forEach((ob) => {
      const cod = normalizarCodigoObra(ob.codigo ?? ob.nombre);
      if (cod) {
        obrasMeta.set(cod, {
          nombre: String(ob.nombre ?? ob.codigo ?? cod).trim(),
          cliente: String(ob.cliente ?? "—").trim() || "—",
        });
      }
    });

    const horasPorObra = new Map<string, number>();
    const produccionPorObra = new Map<string, number>();
    const costeHorasPorObra = new Map<string, number>();

    let totalHorasGlobal = 0;

    for (const inf of informesValidos) {
      const cod = normalizarCodigoObra(inf.cod_obra ?? inf.obra);
      const horas = Math.max(0, Number(inf.horas || 0));
      const prodRaw =
        inf.total !== undefined && inf.total !== null
          ? Number(inf.total)
          : inf.importe !== undefined && inf.importe !== null
          ? Number(inf.importe)
          : horas * Number(inf.precio_hora || 0);
      const prod = Number.isFinite(prodRaw) ? Math.max(0, prodRaw) : 0;

      const opKey = String(inf.operario ?? "").trim().toUpperCase();
      const vehKey = String(inf.vehiculo ?? "").trim().toUpperCase();
      const opTarifa = tarifasOperario.get(opKey);
      const vehTarifa = tarifasVehiculo.get(vehKey) ?? 0;
      const tarifaBase =
        Number(inf.precio_hora || 0) > 0
          ? Number(inf.precio_hora)
          : (opTarifa?.precioHora || 0) + vehTarifa;
      const extraMart =
        inf.con_martillo && opTarifa?.extraMartillo
          ? Number(opTarifa.extraMartillo)
          : 0;
      const costeHoraCalc =
        horas * tarifaBase + (inf.con_martillo ? extraMart : 0);

      if (inf.cliente && cod && !obrasMeta.has(cod)) {
        obrasMeta.set(cod, {
          nombre: String(inf.obra ?? cod).trim(),
          cliente: String(inf.cliente).trim(),
        });
      } else if (inf.cliente && cod && obrasMeta.get(cod)?.cliente === "—") {
        const metaAct = obrasMeta.get(cod)!;
        obrasMeta.set(cod, { ...metaAct, cliente: String(inf.cliente).trim() });
      }

      totalHorasGlobal += horas;

      if (cod) {
        horasPorObra.set(cod, (horasPorObra.get(cod) || 0) + horas);
        produccionPorObra.set(cod, (produccionPorObra.get(cod) || 0) + prod);
        costeHorasPorObra.set(
          cod,
          (costeHorasPorObra.get(cod) || 0) + costeHoraCalc
        );
      }
    }

    const facturacionPorObra = new Map<string, number>();
    for (const fac of facturasValidas) {
      const cod = normalizarCodigoObra(fac.cod_obra ?? fac.obra);
      if (!cod) continue;
      const impRaw =
        fac.total !== undefined && fac.total !== null
          ? Number(fac.total)
          : fac.importe_total !== undefined && fac.importe_total !== null
          ? Number(fac.importe_total)
          : Number(fac.base_imponible || 0);
      const imp = Number.isFinite(impRaw) ? Math.max(0, impRaw) : 0;
      facturacionPorObra.set(cod, (facturacionPorObra.get(cod) || 0) + imp);
      if (!obrasMeta.has(cod)) {
        obrasMeta.set(cod, {
          nombre: String(fac.obra ?? cod).trim(),
          cliente: String(fac.cliente ?? "—").trim() || "—",
        });
      }
    }

    const gasoilADirectoObra = new Map<string, number>();
    const gasoilBDirectoObra = new Map<string, number>();
    let gasoilASinObra = 0;
    let gasoilBSinObra = 0;

    const gasoilAPorVehiculo = new Map<string, number>();
    const gasoilBPorVehiculo = new Map<string, number>();

    for (const rep of repostajesValidos) {
      const dep = rep.deposito_id
        ? mapaDepositos.get(rep.deposito_id)
        : undefined;
      const tipoGas = resolverTipoGasoleo(dep, rep.matricula_o_equipo);
      const litros = Math.max(0, Number(rep.litros || 0));
      const precio = Math.max(0, Number(rep.precio_litro || 0));
      const importe =
        rep.importe_total !== undefined && rep.importe_total !== null
          ? Math.max(0, Number(rep.importe_total))
          : litros * precio;

      const codObra = normalizarCodigoObra(rep.obra_nombre);
      const matVeh = String(rep.matricula_o_equipo ?? "")
        .trim()
        .toUpperCase();

      if (matVeh) {
        if (tipoGas === "GASOIL_B") {
          gasoilBPorVehiculo.set(
            matVeh,
            (gasoilBPorVehiculo.get(matVeh) || 0) + importe
          );
        } else {
          gasoilAPorVehiculo.set(
            matVeh,
            (gasoilAPorVehiculo.get(matVeh) || 0) + importe
          );
        }
      }

      if (codObra) {
        if (!obrasMeta.has(codObra)) {
          obrasMeta.set(codObra, { nombre: codObra, cliente: "—" });
        }
        if (tipoGas === "GASOIL_B") {
          gasoilBDirectoObra.set(
            codObra,
            (gasoilBDirectoObra.get(codObra) || 0) + importe
          );
        } else {
          gasoilADirectoObra.set(
            codObra,
            (gasoilADirectoObra.get(codObra) || 0) + importe
          );
        }
      } else {
        if (tipoGas === "GASOIL_B") {
          gasoilBSinObra += importe;
        } else {
          gasoilASinObra += importe;
        }
      }
    }

    const todasLasObras = Array.from(obrasMeta.keys());

    const filasObras: FilaAnalisis[] = todasLasObras.map((cod) => {
      const meta = obrasMeta.get(cod)!;
      const horas = horasPorObra.get(cod) || 0;
      const prodPartes = produccionPorObra.get(cod) || 0;
      const facEmitida = facturacionPorObra.get(cod) || 0;
      const facBase = facEmitida > 0 ? facEmitida : prodPartes;
      const costeHoras = costeHorasPorObra.get(cod) || 0;

      const propHoras = totalHorasGlobal > 0 ? horas / totalHorasGlobal : 0;

      const gasA =
        (gasoilADirectoObra.get(cod) || 0) + gasoilASinObra * propHoras;
      const gasB =
        (gasoilBDirectoObra.get(cod) || 0) + gasoilBSinObra * propHoras;
      const gasTotal = gasA + gasB;

      const costeTotal = costeHoras + gasTotal;
      const beneficio = facBase - costeTotal;
      const margenReal = facBase > 0 ? (beneficio / facBase) * 100 : 0;

      const simGuardada = mapaBdSim.get(cod);
      const simDraft = simulacionDraft[cod];
      const facSim =
        simDraft !== undefined && simDraft !== ""
          ? Math.max(0, Number(simDraft) || 0)
          : simGuardada !== undefined && simGuardada > 0
          ? simGuardada
          : facBase;

      const benSim = facSim - costeTotal;
      const margenSim = facSim > 0 ? (benSim / facSim) * 100 : 0;

      return {
        clave: cod,
        titulo: `${cod} · ${meta.nombre}`,
        subtitulo: `Cliente: ${meta.cliente}`,
        horas,
        produccionPartes: prodPartes,
        facturacionEmitida: facEmitida,
        facturacionBase: facBase,
        costeHoras,
        gasoilA: gasA,
        gasoilB: gasB,
        gasoilTotal: gasTotal,
        costeTotal,
        beneficio,
        margenReal,
        facturacionSimulada: facSim,
        margenSimulado: margenSim,
        sinFacturar: facEmitida <= 0 && prodPartes <= 0,
        enPerdida: beneficio < 0,
      };
    });

    const mapaOperarios = new Map<
      string,
      { horas: number; prod: number; costeHoras: number; obras: Set<string> }
    >();

    for (const inf of informesValidos) {
      const nombreOp = String(inf.operario ?? "").trim() || "Sin operario";
      const key = nombreOp.toUpperCase();
      const horas = Math.max(0, Number(inf.horas || 0));
      const prodRaw =
        inf.total !== undefined && inf.total !== null
          ? Number(inf.total)
          : inf.importe !== undefined && inf.importe !== null
          ? Number(inf.importe)
          : horas * Number(inf.precio_hora || 0);
      const prod = Number.isFinite(prodRaw) ? Math.max(0, prodRaw) : 0;
      const opTarifa = tarifasOperario.get(key);
      const costeHoraCalc =
        horas *
        (Number(inf.precio_hora || 0) > 0
          ? Number(inf.precio_hora)
          : opTarifa?.precioHora || 0);

      const act = mapaOperarios.get(key) || {
        horas: 0,
        prod: 0,
        costeHoras: 0,
        obras: new Set<string>(),
      };
      act.horas += horas;
      act.prod += prod;
      act.costeHoras += costeHoraCalc;
      const cod = normalizarCodigoObra(inf.cod_obra ?? inf.obra);
      if (cod) act.obras.add(cod);
      mapaOperarios.set(key, act);
    }

    const filasOperarios: FilaAnalisis[] = Array.from(
      mapaOperarios.entries()
    ).map(([key, item]) => {
      const beneficio = item.prod - item.costeHoras;
      const margen = item.prod > 0 ? (beneficio / item.prod) * 100 : 0;
      return {
        clave: `OP-${key}`,
        titulo: key,
        subtitulo:
          item.obras.size > 0
            ? `Obras: ${Array.from(item.obras).join(", ")}`
            : "Sin obra asignada",
        horas: item.horas,
        produccionPartes: item.prod,
        facturacionEmitida: 0,
        facturacionBase: item.prod,
        costeHoras: item.costeHoras,
        gasoilA: 0,
        gasoilB: 0,
        gasoilTotal: 0,
        costeTotal: item.costeHoras,
        beneficio,
        margenReal: margen,
        facturacionSimulada: item.prod,
        margenSimulado: margen,
        sinFacturar: item.prod <= 0,
        enPerdida: beneficio < 0,
      };
    });

    const mapaVehiculos = new Map<
      string,
      { horas: number; prod: number; costeHoras: number }
    >();

    for (const inf of informesValidos) {
      const mat = String(inf.vehiculo ?? "").trim().toUpperCase();
      if (!mat) continue;
      const horas = Math.max(0, Number(inf.horas || 0));
      const prodRaw =
        inf.total !== undefined && inf.total !== null
          ? Number(inf.total)
          : inf.importe !== undefined && inf.importe !== null
          ? Number(inf.importe)
          : horas * Number(inf.precio_hora || 0);
      const prod = Number.isFinite(prodRaw) ? Math.max(0, prodRaw) : 0;
      const costeHoraVeh = horas * (tarifasVehiculo.get(mat) || 0);

      const act = mapaVehiculos.get(mat) || {
        horas: 0,
        prod: 0,
        costeHoras: 0,
      };
      act.horas += horas;
      act.prod += prod;
      act.costeHoras += costeHoraVeh;
      mapaVehiculos.set(mat, act);
    }

    const clavesVehiculos = new Set<string>([
      ...mapaVehiculos.keys(),
      ...gasoilAPorVehiculo.keys(),
      ...gasoilBPorVehiculo.keys(),
    ]);

    const filasVehiculos: FilaAnalisis[] = Array.from(clavesVehiculos).map(
      (mat) => {
        const infoVeh = mapaVehiculos.get(mat) || {
          horas: 0,
          prod: 0,
          costeHoras: 0,
        };
        const gA = gasoilAPorVehiculo.get(mat) || 0;
        const gB = gasoilBPorVehiculo.get(mat) || 0;
        const gTot = gA + gB;
        const costeTot = infoVeh.costeHoras + gTot;
        const beneficio = infoVeh.prod - costeTot;
        const margen = infoVeh.prod > 0 ? (beneficio / infoVeh.prod) * 100 : 0;

        return {
          clave: `VEH-${mat}`,
          titulo: mat,
          subtitulo: "Vehículo / máquina",
          horas: infoVeh.horas,
          produccionPartes: infoVeh.prod,
          facturacionEmitida: 0,
          facturacionBase: infoVeh.prod,
          costeHoras: infoVeh.costeHoras,
          gasoilA: gA,
          gasoilB: gB,
          gasoilTotal: gTot,
          costeTotal: costeTot,
          beneficio,
          margenReal: margen,
          facturacionSimulada: infoVeh.prod,
          margenSimulado: margen,
          sinFacturar: infoVeh.prod <= 0,
          enPerdida: beneficio < 0,
        };
      }
    );

    return {
      OBRAS: filasObras.sort((a, b) => b.facturacionBase - a.facturacionBase),
      OPERARIOS: filasOperarios.sort((a, b) => b.horas - a.horas),
      VEHICULOS: filasVehiculos.sort((a, b) => b.gasoilTotal - a.gasoilTotal),
    };
  }, [
    informes,
    facturas,
    repostajes,
    obras,
    viabilidadBd,
    simulacionDraft,
    mapaDepositos,
    tarifasOperario,
    tarifasVehiculo,
    usarRangoFecha,
    fechaDesde,
    fechaHasta,
  ]);

  const filasActivas = useMemo(() => {
    const base = calculosCompletos[nivel] || [];
    const texto = busqueda.trim().toLowerCase();

    return base.filter((f) => {
      if (filtroRentabilidad === "GANANCIA" && f.beneficio <= 0) return false;
      if (filtroRentabilidad === "PERDIDA" && !f.enPerdida) return false;
      if (filtroRentabilidad === "SIN_FACTURAR" && !f.sinFacturar) return false;
      if (!texto) return true;
      return (
        f.titulo.toLowerCase().includes(texto) ||
        f.subtitulo.toLowerCase().includes(texto) ||
        f.clave.toLowerCase().includes(texto)
      );
    });
  }, [calculosCompletos, nivel, filtroRentabilidad, busqueda]);

  const kpisGlobales = useMemo(() => {
    const ingresos = filasActivas.reduce((acc, f) => acc + f.facturacionBase, 0);
    const costes = filasActivas.reduce((acc, f) => acc + f.costeTotal, 0);
    const beneficio = ingresos - costes;
    const margen = ingresos > 0 ? (beneficio / ingresos) * 100 : 0;
    const gasoil = filasActivas.reduce((acc, f) => acc + f.gasoilTotal, 0);
    return { ingresos, costes, beneficio, margen, gasoil };
  }, [filasActivas]);

  async function guardarSimulacionObra(codObra: string, valorSimulado: number) {
    setGuardandoSimId(codObra);
    try {
      const existente = viabilidadBd.find(
        (r) => normalizarCodigoObra(r.cod_obra) === codObra
      );
      if (existente) {
        const { error } = await supabase
          .from("viabilidad")
          .update({
            facturacion_simulada: valorSimulado,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existente.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("viabilidad").insert({
          cod_obra: codObra,
          facturacion_simulada: valorSimulado,
        });
        if (error) throw error;
      }
      pushToast(
        "exito",
        "Simulación guardada",
        `${codObra}: ${formatearMoneda(valorSimulado)}.`
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo guardar simulación";
      pushToast("error", "Error", msg);
    } finally {
      setGuardandoSimId(null);
    }
  }

  function exportarCsv() {
    const hoy = new Date().toISOString().slice(0, 10);
    const csv = [
      [
        "Elemento",
        "Horas",
        "Ingresos / Producción",
        "Coste horas",
        "Gasoil A",
        "Gasoil B",
        "Gasoil total",
        "Coste total",
        "Beneficio",
        "Margen real %",
        "Facturación simulada",
        "Margen simulado %",
      ],
      ...filasActivas.map((f) => [
        f.titulo,
        String(f.horas),
        String(f.facturacionBase),
        String(f.costeHoras),
        String(f.gasoilA),
        String(f.gasoilB),
        String(f.gasoilTotal),
        String(f.costeTotal),
        String(f.beneficio),
        String(f.margenReal.toFixed(1)),
        String(f.facturacionSimulada),
        String(f.margenSimulado.toFixed(1)),
      ]),
    ]
      .map((r) =>
        r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `viabilidad-${nivel.toLowerCase()}-${hoy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportarPdf(filaUnica?: FilaAnalisis) {
    const lista = filaUnica ? [filaUnica] : filasActivas;
    const tituloInforme = filaUnica
      ? `Informe de Viabilidad · ${filaUnica.titulo}`
      : `Informe de Viabilidad (${nivel.toLowerCase()})`;
    const fechaHoy = new Date().toLocaleDateString("es-ES");

    const filasHtml = lista
      .map(
        (f) => `
      <div style="border:1px solid #e2e8f0;border-radius:16px;padding:16px;margin-bottom:14px;background:#ffffff;page-break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #f1f5f9;padding-bottom:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:14px;font-weight:600;color:#0f172a;">${f.titulo}</div>
            <div style="font-size:11px;color:#64748b;">${f.subtitulo} · ${formatearHoras(f.horas)}</div>
          </div>
          <div style="font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;background:${
            f.beneficio < 0 ? "#fff1f2" : "#ecfdf5"
          };color:${f.beneficio < 0 ? "#be123c" : "#047857"};">
            ${formatearMoneda(f.beneficio)} (${formatearPorcentaje(f.margenReal)})
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:11px;margin-bottom:10px;">
          <div style="background:#f8fafc;padding:8px 10px;border-radius:10px;">
            <span style="color:#64748b;display:block;font-size:10px;">Ingresos / prod.</span>
            <strong style="color:#0f172a;">${formatearMoneda(f.facturacionBase)}</strong>
          </div>
          <div style="background:#f8fafc;padding:8px 10px;border-radius:10px;">
            <span style="color:#64748b;display:block;font-size:10px;">Coste horas</span>
            <strong style="color:#0f172a;">${formatearMoneda(f.costeHoras)}</strong>
          </div>
          <div style="background:#f8fafc;padding:8px 10px;border-radius:10px;">
            <span style="color:#64748b;display:block;font-size:10px;">Gasoil A / B</span>
            <strong style="color:#0f172a;">${formatearMoneda(f.gasoilA)} / ${formatearMoneda(f.gasoilB)}</strong>
          </div>
          <div style="background:#f8fafc;padding:8px 10px;border-radius:10px;">
            <span style="color:#64748b;display:block;font-size:10px;">Coste total</span>
            <strong style="color:#0f172a;">${formatearMoneda(f.costeTotal)}</strong>
          </div>
        </div>
        <div style="font-size:11px;color:#334155;background:#eef2ff;padding:8px 12px;border-radius:10px;">
          Esquema: <strong>Entradas</strong> (${formatearMoneda(f.facturacionBase)}) − <strong>Costes</strong> (${formatearMoneda(f.costeTotal)}) = <strong>${formatearMoneda(f.beneficio)}</strong> · Margen: <strong>${formatearPorcentaje(f.margenReal)}</strong>
        </div>
      </div>
    `
      )
      .join("");

    const ventana = window.open("", "_blank", "width=920,height=720");
    if (!ventana) {
      pushToast(
        "alerta",
        "Ventana bloqueada",
        "Permite ventanas emergentes para generar el PDF."
      );
      return;
    }

    ventana.document.write(`
      <!doctype html>
      <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>${tituloInforme}</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; padding: 28px; color: #0f172a; background: #f8fafc; }
          h1 { font-size: 20px; margin: 0 0 4px 0; }
          .sub { font-size: 12px; color: #64748b; margin-bottom: 18px; }
          @media print { body { background: #ffffff; padding: 12px; } }
        </style>
      </head>
      <body>
        <h1>${tituloInforme}</h1>
        <div class="sub">Generado el ${fechaHoy} · Margen objetivo configurado: ${margenObjetivo}%</div>
        ${filasHtml}
        <script>
          window.onload = function () { window.print(); };
        </script>
      </body>
      </html>
    `);
    ventana.document.close();
  }

  if (esOperario) {
    return (
      <ModuloShell
        titulo="Viabilidad y rentabilidad"
        descripcion="Análisis económico por obras, operarios y vehículos."
        soloOperarioPermitido={false}
      >
        <div
          className={`${plusJakarta.className} bg-white border border-amber-200 rounded-3xl p-6 text-xs text-amber-950 flex items-center gap-3`}
        >
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <p className="font-medium">Acceso restringido a dirección</p>
            <p className="text-amber-800/85 mt-0.5">
              El rol operario no tiene acceso a datos económicos, márgenes ni
              balances de viabilidad.
            </p>
          </div>
        </div>
      </ModuloShell>
    );
  }

  return (
    <ModuloShell
      titulo="Viabilidad y rentabilidad"
      descripcion="Cruce de informes diarios, Gasoil A/B (directo y proporcional por horas) y facturas emitidas."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-slate-800 overflow-x-hidden`}
      >
        {errorCarga && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200/80 px-5 py-3 text-xs font-medium text-rose-900 shadow-sm">
            {errorCarga}
          </div>
        )}

        {/* Barra superior estilo Gasóleo */}
        <section className="bg-gradient-to-r from-indigo-50/65 via-white to-sky-50/55 border border-slate-200/80 rounded-3xl p-4 sm:px-5 shadow-[0_12px_28px_-14px_rgba(79,70,229,0.12)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="inline-flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setNivel("OBRAS")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl cursor-pointer font-medium transition-all ${
                nivel === "OBRAS"
                  ? "bg-sky-100 text-sky-950 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Obras
            </button>
            <button
              type="button"
              onClick={() => setNivel("OPERARIOS")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl cursor-pointer font-medium transition-all ${
                nivel === "OPERARIOS"
                  ? "bg-indigo-100 text-indigo-950 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Operarios
            </button>
            <button
              type="button"
              onClick={() => setNivel("VEHICULOS")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl cursor-pointer font-medium transition-all ${
                nivel === "VEHICULOS"
                  ? "bg-amber-100 text-amber-950 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              Vehículos
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/70">
              <button
                type="button"
                onClick={() => setVista("TARJETAS")}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl cursor-pointer transition-all ${
                  vista === "TARJETAS"
                    ? "bg-indigo-100 text-indigo-950 font-medium"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Tarjetas
              </button>
              <button
                type="button"
                onClick={() => setVista("TABLA")}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl cursor-pointer transition-all ${
                  vista === "TABLA"
                    ? "bg-indigo-100 text-indigo-950 font-medium"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                Tabla
              </button>
            </div>

            <button
              type="button"
              onClick={() => void cargarDatos(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-100/85 hover:bg-sky-200/80 text-sky-950 font-medium cursor-pointer transition-all"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              Actualizar
            </button>

            <button
              type="button"
              onClick={() => exportarPdf()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer transition-all"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>

            <button
              type="button"
              onClick={exportarCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100/80 hover:bg-amber-200/75 text-amber-950 font-medium cursor-pointer transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </section>

        {/* Bloque de filtros y parámetros de defensa de precio */}
        <section className="bg-gradient-to-br from-amber-50/55 via-white to-indigo-50/40 border border-slate-200/80 rounded-3xl p-5 space-y-3.5 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.10)] text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código, obra, cliente, operario o matrícula..."
              className={`${INPUT_ESTILO} max-w-sm bg-white`}
            />

            <div className="inline-flex flex-wrap items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/70 text-[11px]">
              {(
                [
                  { id: "TODOS", label: "Todos" },
                  { id: "GANANCIA", label: "Con ganancia" },
                  { id: "PERDIDA", label: "En pérdida" },
                  { id: "SIN_FACTURAR", label: "Sin facturar" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFiltroRentabilidad(item.id)}
                  className={`px-3 py-1 rounded-xl cursor-pointer transition-all ${
                    filtroRentabilidad === item.id
                      ? "bg-indigo-100 text-indigo-950 font-medium"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setUsarRangoFecha((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl cursor-pointer transition-all ${
                  usarRangoFecha
                    ? "bg-indigo-600 text-white font-medium"
                    : "bg-white/90 hover:bg-white text-slate-700 border border-slate-200/75"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                {usarRangoFecha ? "Filtro fecha activo" : "Todas las fechas"}
              </button>

              {usarRangoFecha && (
                <>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-800"
                  />
                  <span className="text-slate-400">a</span>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-slate-800"
                  />
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1 rounded-xl border border-slate-200/75">
                <span className="text-slate-500">Margen obj. (%):</span>
                <input
                  type="number"
                  value={margenObjetivo}
                  onChange={(e) => setMargenObjetivo(e.target.value)}
                  className="w-14 bg-transparent text-slate-900 font-medium focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-white/90 px-3 py-1 rounded-xl border border-slate-200/75">
                <span className="text-slate-500">Prueba dto. (%):</span>
                <input
                  type="number"
                  value={descuentoPrueba}
                  onChange={(e) => setDescuentoPrueba(e.target.value)}
                  className="w-14 bg-transparent text-slate-900 font-medium focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* KPIs globales */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <div className="bg-gradient-to-r from-sky-50/75 to-white border border-sky-200/60 rounded-2xl px-4 py-3.5 shadow-2xs">
            <span className="text-[11px] uppercase tracking-wider text-slate-500 block">
              Ingresos / producción
            </span>
            <strong className="text-sm font-medium text-slate-900 mt-1 block">
              {formatearMoneda(kpisGlobales.ingresos)}
            </strong>
          </div>
          <div className="bg-gradient-to-r from-amber-50/75 to-white border border-amber-200/60 rounded-2xl px-4 py-3.5 shadow-2xs">
            <span className="text-[11px] uppercase tracking-wider text-slate-500 block">
              Costes totales (horas + gasóleo)
            </span>
            <strong className="text-sm font-medium text-slate-900 mt-1 block">
              {formatearMoneda(kpisGlobales.costes)}
            </strong>
          </div>
          <div
            className={`rounded-2xl px-4 py-3.5 border shadow-2xs ${
              kpisGlobales.beneficio < 0
                ? "bg-rose-50/85 border-rose-200"
                : "bg-gradient-to-r from-emerald-50/75 to-white border-emerald-200/60"
            }`}
          >
            <span className="text-[11px] uppercase tracking-wider text-slate-500 block">
              Beneficio neto
            </span>
            <strong
              className={`text-sm font-medium mt-1 block ${
                kpisGlobales.beneficio < 0
                  ? "text-rose-700"
                  : "text-emerald-700"
              }`}
            >
              {formatearMoneda(kpisGlobales.beneficio)}
            </strong>
          </div>
          <div className="bg-gradient-to-r from-indigo-50/75 to-white border border-indigo-200/60 rounded-2xl px-4 py-3.5 shadow-2xs">
            <span className="text-[11px] uppercase tracking-wider text-slate-500 block">
              Margen real / gasóleo
            </span>
            <strong className="text-sm font-medium text-indigo-900 mt-1 block">
              {formatearPorcentaje(kpisGlobales.margen)} ·{" "}
              {formatearMoneda(kpisGlobales.gasoil)}
            </strong>
          </div>
        </section>

        {cargando ? (
          <div className="bg-white border border-slate-200/80 rounded-3xl p-10 text-center text-xs text-slate-400">
            Calculando viabilidad...
          </div>
        ) : filasActivas.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-3xl p-10 text-center text-xs text-slate-500">
            No hay datos de viabilidad para los filtros seleccionados.
          </div>
        ) : vista === "TARJETAS" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {filasActivas.map((fila) => {
              const pestana = pestanaPorClave[fila.clave] || "RESUMEN";
              const objNum = Math.min(
                95,
                Math.max(0, Number(margenObjetivo) || 0)
              );
              const dtoNum = Math.min(
                90,
                Math.max(0, Number(descuentoPrueba) || 0)
              );
              const factNecesaria =
                100 - objNum > 0
                  ? fila.costeTotal / (1 - objNum / 100)
                  : fila.costeTotal;
              const factConDto = fila.facturacionBase * (1 - dtoNum / 100);
              const margenConDto =
                factConDto > 0
                  ? ((factConDto - fila.costeTotal) / factConDto) * 100
                  : 0;

              const baseBarra = Math.max(
                fila.facturacionBase,
                fila.costeTotal,
                1
              );
              const pctHoras = Math.min(
                100,
                Math.max(0, (fila.costeHoras / baseBarra) * 100)
              );
              const pctGasA = Math.min(
                100,
                Math.max(0, (fila.gasoilA / baseBarra) * 100)
              );
              const pctGasB = Math.min(
                100,
                Math.max(0, (fila.gasoilB / baseBarra) * 100)
              );

              return (
                <article
                  key={fila.clave}
                  className="bg-gradient-to-br from-sky-50/45 via-white to-indigo-50/35 border border-slate-200/80 rounded-3xl p-5 space-y-4 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.10)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-900 flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-medium text-slate-900">
                          {fila.titulo}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {fila.subtitulo} · {formatearHoras(fila.horas)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                          fila.beneficio < 0
                            ? "bg-rose-100/90 text-rose-900"
                            : "bg-emerald-100/85 text-emerald-900"
                        }`}
                      >
                        {fila.beneficio < 0 ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : (
                          <TrendingUp className="w-3 h-3" />
                        )}
                        {formatearMoneda(fila.beneficio)} (
                        {formatearPorcentaje(fila.margenReal)})
                      </span>

                      <button
                        type="button"
                        onClick={() => exportarPdf(fila)}
                        className="p-1.5 rounded-xl bg-white/90 hover:bg-indigo-50 text-indigo-900 border border-slate-200/75 cursor-pointer"
                        title="Exportar PDF de esta ficha"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Barra visual de costes vs ingresos */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>
                        Costes: horas ({formatearMoneda(fila.costeHoras)}) +
                        gasóleo ({formatearMoneda(fila.gasoilTotal)})
                      </span>
                      <span>Ingreso: {formatearMoneda(fila.facturacionBase)}</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
                      <div
                        style={{ width: `${pctHoras}%` }}
                        className="h-full bg-indigo-500"
                        title="Coste horas"
                      />
                      <div
                        style={{ width: `${pctGasA}%` }}
                        className="h-full bg-sky-500"
                        title="Gasoil A"
                      />
                      <div
                        style={{ width: `${pctGasB}%` }}
                        className="h-full bg-amber-500"
                        title="Gasoil B"
                      />
                    </div>
                  </div>

                  {/* Pestañas internas sin bordes duros */}
                  <div className="inline-flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/70 text-[11px]">
                    {(
                      [
                        { id: "RESUMEN", label: "Resumen" },
                        { id: "ESQUEMA", label: "Esquema" },
                        { id: "SIMULAR", label: "Defender precio" },
                        { id: "DESGLOSE", label: "Desglose" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setPestanaPorClave((prev) => ({
                            ...prev,
                            [fila.clave]: tab.id,
                          }))
                        }
                        className={`px-3 py-1 rounded-xl cursor-pointer transition-all ${
                          pestana === tab.id
                            ? "bg-indigo-100 text-indigo-950 font-medium"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {pestana === "RESUMEN" && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="bg-white/95 rounded-2xl p-3 border border-slate-200/75 shadow-2xs">
                        <span className="text-[10px] text-slate-400 block">
                          Ingresos / prod.
                        </span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.facturacionBase)}
                        </strong>
                      </div>
                      <div className="bg-white/95 rounded-2xl p-3 border border-slate-200/75 shadow-2xs">
                        <span className="text-[10px] text-slate-400 block">
                          Coste total
                        </span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.costeTotal)}
                        </strong>
                      </div>
                      <div className="bg-white/95 rounded-2xl p-3 border border-slate-200/75 shadow-2xs">
                        <span className="text-[10px] text-slate-400 block">
                          Gasóleo total
                        </span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.gasoilTotal)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {pestana === "ESQUEMA" && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="rounded-2xl bg-sky-50/85 border border-sky-200/65 p-3">
                        <span className="text-[10px] text-sky-800 block">
                          1 · Origen
                        </span>
                        <strong className="text-slate-900">
                          Partes {formatearMoneda(fila.produccionPartes)} · Fact.{" "}
                          {formatearMoneda(fila.facturacionEmitida)}
                        </strong>
                      </div>
                      <div className="rounded-2xl bg-amber-50/85 border border-amber-200/65 p-3">
                        <span className="text-[10px] text-amber-800 block">
                          2 · Consumos
                        </span>
                        <strong className="text-slate-900">
                          Horas {formatearMoneda(fila.costeHoras)} · Gasoil{" "}
                          {formatearMoneda(fila.gasoilTotal)}
                        </strong>
                      </div>
                      <div className="rounded-2xl bg-indigo-50/85 border border-indigo-200/65 p-3">
                        <span className="text-[10px] text-indigo-800 block">
                          3 · Balance
                        </span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.beneficio)} (
                          {formatearPorcentaje(fila.margenReal)})
                        </strong>
                      </div>
                    </div>
                  )}

                  {pestana === "SIMULAR" && (
                    <div className="space-y-3 bg-white/95 rounded-2xl p-3.5 border border-slate-200/75">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-amber-50/70 border border-amber-200/60 rounded-xl px-3 py-2">
                        <span className="inline-flex items-center gap-1 text-amber-950">
                          <Scale className="w-3.5 h-3.5 text-amber-700" />
                          Si bajas un <strong>{dtoNum}%</strong> (
                          {formatearMoneda(factConDto)}):
                        </span>
                        <strong
                          className={
                            factConDto - fila.costeTotal < 0
                              ? "text-rose-700"
                              : "text-slate-900"
                          }
                        >
                          Margen {formatearPorcentaje(margenConDto)} (
                          {formatearMoneda(factConDto - fila.costeTotal)})
                        </strong>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-slate-700 flex items-center gap-1.5">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                          Facturación simulada (€):
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={
                              simulacionDraft[fila.clave] ??
                              String(fila.facturacionSimulada)
                            }
                            onChange={(e) =>
                              setSimulacionDraft((prev) => ({
                                ...prev,
                                [fila.clave]: e.target.value,
                              }))
                            }
                            className="w-28 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-900"
                          />
                          {nivel === "OBRAS" && (
                            <button
                              type="button"
                              disabled={guardandoSimId === fila.clave}
                              onClick={() =>
                                void guardarSimulacionObra(
                                  fila.clave,
                                  Number(
                                    simulacionDraft[fila.clave] ??
                                      fila.facturacionSimulada
                                  ) || 0
                                )
                              }
                              className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                            >
                              Guardar
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span>
                          Margen simulado:{" "}
                          <strong className="text-slate-900">
                            {formatearPorcentaje(fila.margenSimulado)}
                          </strong>
                        </span>
                        <span>
                          Suelo para {objNum}% margen:{" "}
                          <strong className="text-indigo-900">
                            {formatearMoneda(factNecesaria)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  )}

                  {pestana === "DESGLOSE" && (
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="bg-white/95 border border-slate-200/75 rounded-xl p-2.5 flex justify-between">
                        <span className="text-slate-500">Coste horas:</span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.costeHoras)}
                        </strong>
                      </div>
                      <div className="bg-white/95 border border-slate-200/75 rounded-xl p-2.5 flex justify-between">
                        <span className="text-slate-500">Gasoil A:</span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.gasoilA)}
                        </strong>
                      </div>
                      <div className="bg-white/95 border border-slate-200/75 rounded-xl p-2.5 flex justify-between">
                        <span className="text-slate-500">Gasoil B:</span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.gasoilB)}
                        </strong>
                      </div>
                      <div className="bg-white/95 border border-slate-200/75 rounded-xl p-2.5 flex justify-between">
                        <span className="text-slate-500">Facturas emitidas:</span>
                        <strong className="text-slate-900">
                          {formatearMoneda(fila.facturacionEmitida)}
                        </strong>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto bg-white border border-slate-200/80 rounded-3xl p-3 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.09)]">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
                  <th className="py-2.5 px-3 font-medium">Elemento</th>
                  <th className="py-2.5 px-2 text-right font-medium">Horas</th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Ingresos
                  </th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Coste horas
                  </th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Gasoil A
                  </th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Gasoil B
                  </th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Coste total
                  </th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Beneficio
                  </th>
                  <th className="py-2.5 px-2 text-right font-medium">
                    Margen
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filasActivas.map((f) => (
                  <tr key={f.clave} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {f.titulo}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600">
                      {formatearHoras(f.horas)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-900">
                      {formatearMoneda(f.facturacionBase)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600">
                      {formatearMoneda(f.costeHoras)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600">
                      {formatearMoneda(f.gasoilA)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600">
                      {formatearMoneda(f.gasoilB)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-900">
                      {formatearMoneda(f.costeTotal)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-medium ${
                        f.beneficio < 0 ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {formatearMoneda(f.beneficio)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-indigo-900 font-medium">
                      {formatearPorcentaje(f.margenReal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {toasts.length > 0 && (
          <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto rounded-2xl px-4 py-3 text-xs flex items-start justify-between gap-3 shadow-lg border backdrop-blur-md ${
                  t.variante === "error"
                    ? "bg-rose-50/95 text-rose-900 border-rose-200"
                    : t.variante === "alerta"
                    ? "bg-amber-50/95 text-amber-950 border-amber-300"
                    : "bg-emerald-50/95 text-emerald-950 border-emerald-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  {t.variante === "alerta" ? (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium">{t.titulo}</p>
                    <p className="text-[11px] opacity-85 mt-0.5">{t.mensaje}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((item) => item.id !== t.id))
                  }
                  className="p-0.5 rounded-full hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModuloShell>
  );
}