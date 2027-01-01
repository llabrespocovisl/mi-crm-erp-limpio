"use client";

export const dynamic = "force-dynamic";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  LayoutGrid,
  Table as TableIcon,
  Search,
  Download,
  SlidersHorizontal,
  AlertTriangle,
  CheckCircle2,
  Save,
  RotateCcw,
  CalendarRange,
  Calculator,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type ModoVista = "tarjetas" | "tabla";
type PestanaTarjeta = "resumen" | "esquema" | "simular";

interface FilaViabilidad {
  id?: string;
  codObra: string;
  obra: string;
  cliente: string;
  totalHoras: number;
  produccionPartes: number;
  facturacionEmitida: number;
  facturacionFinal: number;
  costeHoras: number;
  gastoGasoilA: number;
  gastoGasoilB: number;
  gastoGasoilTotal: number;
  costeTotal: number;
  beneficio: number;
  margenRealPct: number;
  facturacionSimulada: number;
  margenSimuladoPct: number;
}

interface ToastMsg {
  tipo: "ok" | "error" | "info";
  texto: string;
}

type ColumnaKey =
  | "cliente"
  | "totalHoras"
  | "produccionPartes"
  | "facturacionEmitida"
  | "costeHoras"
  | "gastoGasoilA"
  | "gastoGasoilB"
  | "gastoGasoilTotal"
  | "costeTotal"
  | "facturacionFinal"
  | "beneficio"
  | "margenRealPct"
  | "facturacionSimulada"
  | "margenSimuladoPct";

const COLUMNAS_INFO: { key: ColumnaKey; label: string }[] = [
  { key: "cliente", label: "Cliente" },
  { key: "totalHoras", label: "Total horas" },
  { key: "produccionPartes", label: "Prod. partes" },
  { key: "facturacionEmitida", label: "Fact. emitida" },
  { key: "costeHoras", label: "Coste horas" },
  { key: "gastoGasoilA", label: "Gasoil A" },
  { key: "gastoGasoilB", label: "Gasoil B" },
  { key: "gastoGasoilTotal", label: "Gasoil total" },
  { key: "costeTotal", label: "Coste total" },
  { key: "facturacionFinal", label: "Fact. final" },
  { key: "beneficio", label: "Beneficio" },
  { key: "margenRealPct", label: "Margen real" },
  { key: "facturacionSimulada", label: "Fact. simulada" },
  { key: "margenSimuladoPct", label: "Margen simulado" },
];

function numSeg(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(
    String(v)
      .replace("€", "")
      .replace("%", "")
      .replace(/\s+/g, "")
      .replace(",", ".")
      .trim()
  );
  return Number.isFinite(n) ? n : 0;
}

function divSeg(numerador: number, denominador: number): number {
  if (
    !Number.isFinite(numerador) ||
    !Number.isFinite(denominador) ||
    denominador === 0
  ) {
    return 0;
  }
  const r = numerador / denominador;
  return Number.isFinite(r) ? r : 0;
}

function normCodObra(raw: unknown): string {
  const s = String(raw ?? "").trim().toUpperCase();
  if (!s || s === "SIN OBRA") return "";
  const m = s.match(/\bCOD\.?\s*\d+\b/);
  if (m) return m[0].replace(/\s+/g, "").replace(/^COD(\d+)$/, "COD.$1");
  return s.split("·")[0]?.trim() || s;
}

function normVehiculo(raw: unknown): string {
  return String(raw ?? "").trim().toUpperCase();
}

function detectarTipoGasoil(
  row: Record<string, unknown>,
  depositosMap: Map<string, "A" | "B">
): "A" | "B" {
  const depId = String(row.deposito_id ?? "").trim();
  if (depId && depositosMap.has(depId)) {
    const t = depositosMap.get(depId);
    if (t === "B" || t === "A") return t;
  }
  const txt = [
    row.tipo_gasoleo,
    row.tipo_combustible,
    row.gasoleo,
    row.deposito_nombre,
    row.observaciones,
    row.vehiculo,
    row.matricula,
  ]
    .map((x) => String(x ?? "").toUpperCase())
    .join(" ");
  if (
    txt.includes("GASOIL B") ||
    txt.includes("GASÓLEO B") ||
    txt.includes("B ") ||
    txt.endsWith(" B")
  ) {
    return "B";
  }
  return "A";
}

function fmtEur(n: number): string {
  const val = Number.isFinite(n) ? n : 0;
  return `${val.toFixed(2)} €`;
}

function fmtPct(n: number): string {
  const val = Number.isFinite(n) ? n : 0;
  return `${val.toFixed(1)}%`;
}

function descargarCsv(nombre: string, filas: string[][]) {
  const csv = filas
    .map((r) =>
      r.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
    )
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ViabilidadPage() {
  const [modoVista, setModoVista] = useState<ModoVista>("tarjetas");
  const [filtrarPorFecha, setFiltrarPorFecha] = useState<boolean>(false);
  const [fechaDesde, setFechaDesde] = useState<string>("");
  const [fechaHasta, setFechaHasta] = useState<string>("");
  const [busqueda, setBusqueda] = useState<string>("");
  const [simulacionesLocales, setSimulacionesLocales] = useState<
    Record<string, number>
  >({});
  const [pestanaPorObra, setPestanaPorObra] = useState<
    Record<string, PestanaTarjeta>
  >({});
  const [margenObjetivoPct, setMargenObjetivoPct] = useState<number>(20);
  const [columnasVisibles, setColumnasVisibles] = useState<
    Record<ColumnaKey, boolean>
  >({
    cliente: true,
    totalHoras: true,
    produccionPartes: true,
    facturacionEmitida: true,
    costeHoras: true,
    gastoGasoilA: true,
    gastoGasoilB: true,
    gastoGasoilTotal: true,
    costeTotal: true,
    facturacionFinal: true,
    beneficio: true,
    margenRealPct: true,
    facturacionSimulada: true,
    margenSimuladoPct: true,
  });
  const [mostrarSelectorCols, setMostrarSelectorCols] =
    useState<boolean>(false);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [cargando, setCargando] = useState<boolean>(false);
  const [filasBase, setFilasBase] = useState<FilaViabilidad[]>([]);

  useEffect(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const ultimo = new Date(y, d.getMonth() + 1, 0).getDate();
    setFechaDesde((prev) => prev || `${y}-${m}-01`);
    setFechaHasta((prev) => prev || `${y}-${m}-${String(ultimo).padStart(2, "0")}`);
  }, []);

  const mostrarToast = useCallback(
    (tipo: ToastMsg["tipo"], texto: string) => {
      setToast({ tipo, texto });
      setTimeout(() => {
        setToast((prev) => (prev?.texto === texto ? null : prev));
      }, 4500);
    },
    []
  );

  const cargarDatosViabilidad = useCallback(async () => {
    if (!supabase) return;
    setCargando(true);

    try {
      const [obrasRes, partesRes, repRes, depRes, factRes, viabRes] =
        await Promise.allSettled([
          supabase.from("obras").select("codigo, nombre, cliente"),
          supabase.from("informes_diarios").select("*"),
          supabase.from("repostajes_gasoil").select("*"),
          supabase.from("depositos_gasoil").select("*"),
          supabase.from("facturas").select("*"),
          supabase.from("viabilidad").select("*"),
        ]);

      const mapaObras = new Map<string, { nombre: string; cliente: string }>();
      if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
        for (const r of (obrasRes.value.data ?? []) as Record<
          string,
          unknown
        >[]) {
          const cod = normCodObra(r.codigo ?? r.nombre);
          const nom = String(r.nombre ?? r.codigo ?? cod).trim();
          const cli = String(r.cliente ?? "Sin cliente asignado").trim();
          if (cod) {
            mapaObras.set(cod, {
              nombre: nom || cod,
              cliente: cli || "Sin cliente asignado",
            });
          }
        }
      }

      const viabGuardada = new Map<
        string,
        {
          id?: string;
          facturacionSimulada: number;
          obra?: string;
          cliente?: string;
        }
      >();
      if (viabRes.status === "fulfilled" && !viabRes.value.error) {
        for (const r of (viabRes.value.data ?? []) as Record<
          string,
          unknown
        >[]) {
          const cod = normCodObra(r.cod_obra ?? r.obra);
          if (cod) {
            viabGuardada.set(cod, {
              id: r.id ? String(r.id) : undefined,
              facturacionSimulada: numSeg(r.facturacion_simulada),
              obra: String(r.obra ?? "").trim(),
              cliente: String(r.cliente ?? "").trim(),
            });
          }
        }
      }

      const enRango = (fechaRaw: unknown): boolean => {
        if (!filtrarPorFecha) return true;
        const f = String(fechaRaw ?? "").slice(0, 10);
        if (!f) return true;
        if (fechaDesde && f < fechaDesde) return false;
        if (fechaHasta && f > fechaHasta) return false;
        return true;
      };

      const horasPorObra = new Map<string, number>();
      const prodPorObra = new Map<string, number>();
      const costeHorasPorObra = new Map<string, number>();
      const clientePorObra = new Map<string, string>();
      const nombreObraMap = new Map<string, string>();
      const horasObraVehiculo = new Map<string, number>();
      const horasTotalesVehiculo = new Map<string, number>();

      if (partesRes.status === "fulfilled" && !partesRes.value.error) {
        for (const r of (partesRes.value.data ?? []) as Record<
          string,
          unknown
        >[]) {
          if (!enRango(r.fecha ?? r.created_at)) continue;
          const cod = normCodObra(r.cod_obra ?? r.obra);
          const h = numSeg(r.horas ?? r.horas_totales);
          const imp = numSeg(r.importe_total ?? r.importe ?? r.total);
          const prod = imp > 0 ? imp : h * numSeg(r.precio_hora);
          const cHoras =
            numSeg(r.coste_mano_obra) > 0
              ? numSeg(r.coste_mano_obra)
              : h * 30;
          const veh = normVehiculo(r.vehiculo ?? r.matricula);

          if (veh && h > 0) {
            horasTotalesVehiculo.set(
              veh,
              (horasTotalesVehiculo.get(veh) ?? 0) + h
            );
          }

          if (cod) {
            horasPorObra.set(cod, (horasPorObra.get(cod) ?? 0) + h);
            prodPorObra.set(cod, (prodPorObra.get(cod) ?? 0) + prod);
            costeHorasPorObra.set(
              cod,
              (costeHorasPorObra.get(cod) ?? 0) + cHoras
            );
            if (!nombreObraMap.has(cod)) {
              nombreObraMap.set(
                cod,
                mapaObras.get(cod)?.nombre ||
                  String(r.obra ?? cod).trim() ||
                  cod
              );
            }
            if (!clientePorObra.has(cod)) {
              const cli =
                String(r.cliente ?? "").trim() ||
                mapaObras.get(cod)?.cliente ||
                "Sin cliente asignado";
              clientePorObra.set(cod, cli);
            }
            if (veh && h > 0) {
              const clave = `${cod}__${veh}`;
              horasObraVehiculo.set(
                clave,
                (horasObraVehiculo.get(clave) ?? 0) + h
              );
            }
          }
        }
      }

      const depositosTipo = new Map<string, "A" | "B">();
      if (depRes.status === "fulfilled" && !depRes.value.error) {
        for (const d of (depRes.value.data ?? []) as Record<
          string,
          unknown
        >[]) {
          const id = String(d.id ?? "").trim();
          const txt =
            `${d.tipo_gasoleo ?? ""} ${d.codigo ?? ""} ${d.nombre ?? ""}`.toUpperCase();
          if (id) {
            depositosTipo.set(
              id,
              txt.includes("B") && !txt.includes("A") ? "B" : "A"
            );
          }
        }
      }

      const gasoilADirecto = new Map<string, number>();
      const gasoilBDirecto = new Map<string, number>();
      const gasoilASinObraVeh = new Map<string, number>();
      const gasoilBSinObraVeh = new Map<string, number>();

      if (repRes.status === "fulfilled" && !repRes.value.error) {
        for (const r of (repRes.value.data ?? []) as Record<
          string,
          unknown
        >[]) {
          if (!enRango(r.fecha ?? r.created_at)) continue;
          const litros = numSeg(r.litros);
          const precio = numSeg(r.precio_litro ?? r.precio);
          const importe =
            numSeg(r.total ?? r.importe) > 0
              ? numSeg(r.total ?? r.importe)
              : litros * precio;
          if (importe <= 0) continue;

          const tipo = detectarTipoGasoil(r, depositosTipo);
          const cod = normCodObra(r.cod_obra ?? r.obra_nombre ?? r.obra);
          const veh = normVehiculo(r.vehiculo ?? r.matricula);

          if (cod) {
            if (tipo === "B") {
              gasoilBDirecto.set(cod, (gasoilBDirecto.get(cod) ?? 0) + importe);
            } else {
              gasoilADirecto.set(cod, (gasoilADirecto.get(cod) ?? 0) + importe);
            }
          } else if (veh) {
            if (tipo === "B") {
              gasoilBSinObraVeh.set(
                veh,
                (gasoilBSinObraVeh.get(veh) ?? 0) + importe
              );
            } else {
              gasoilASinObraVeh.set(
                veh,
                (gasoilASinObraVeh.get(veh) ?? 0) + importe
              );
            }
          }
        }
      }

      const gasoilAProp = new Map<string, number>();
      const gasoilBProp = new Map<string, number>();

      for (const [clave, hObraVeh] of horasObraVehiculo.entries()) {
        const [cod, veh] = clave.split("__");
        const hTotVeh = horasTotalesVehiculo.get(veh) ?? 0;
        const prop = divSeg(hObraVeh, hTotVeh);
        const sinA = gasoilASinObraVeh.get(veh) ?? 0;
        const sinB = gasoilBSinObraVeh.get(veh) ?? 0;
        if (sinA > 0) {
          gasoilAProp.set(cod, (gasoilAProp.get(cod) ?? 0) + sinA * prop);
        }
        if (sinB > 0) {
          gasoilBProp.set(cod, (gasoilBProp.get(cod) ?? 0) + sinB * prop);
        }
      }

      const factPorObra = new Map<string, number>();
      if (factRes.status === "fulfilled" && !factRes.value.error) {
        for (const f of (factRes.value.data ?? []) as Record<
          string,
          unknown
        >[]) {
          const estado = String(f.estado ?? "").trim().toUpperCase();
          if (estado === "ANULADA" || estado === "CANCELADA") continue;
          if (!enRango(f.fecha ?? f.fecha_emision ?? f.created_at)) continue;
          const cod = normCodObra(f.cod_obra ?? f.obra);
          if (!cod) continue;
          const imp =
            numSeg(f.base_imponible) > 0
              ? numSeg(f.base_imponible)
              : numSeg(f.importe_base) > 0
              ? numSeg(f.importe_base)
              : numSeg(f.total) > 0
              ? numSeg(f.total)
              : numSeg(f.importe_total);
          factPorObra.set(cod, (factPorObra.get(cod) ?? 0) + imp);
        }
      }

      const codigosTodos = new Set<string>([
        ...mapaObras.keys(),
        ...viabGuardada.keys(),
        ...horasPorObra.keys(),
        ...factPorObra.keys(),
        ...gasoilADirecto.keys(),
        ...gasoilBDirecto.keys(),
      ]);

      const calculadas: FilaViabilidad[] = Array.from(codigosTodos)
        .filter(Boolean)
        .map((cod) => {
          const totalHoras = numSeg(horasPorObra.get(cod));
          const produccionPartes = numSeg(prodPorObra.get(cod));
          const facturacionEmitida = numSeg(factPorObra.get(cod));
          const facturacionFinal =
            facturacionEmitida > 0 ? facturacionEmitida : produccionPartes;
          const costeHoras = numSeg(costeHorasPorObra.get(cod));
          const gastoGasoilA = numSeg(
            (gasoilADirecto.get(cod) ?? 0) + (gasoilAProp.get(cod) ?? 0)
          );
          const gastoGasoilB = numSeg(
            (gasoilBDirecto.get(cod) ?? 0) + (gasoilBProp.get(cod) ?? 0)
          );
          const gastoGasoilTotal = Number(
            (gastoGasoilA + gastoGasoilB).toFixed(2)
          );
          const costeTotal = Number((costeHoras + gastoGasoilTotal).toFixed(2));
          const beneficio = Number(
            (facturacionFinal - costeTotal).toFixed(2)
          );
          const margenRealPct =
            facturacionFinal !== 0
              ? Number((divSeg(beneficio, facturacionFinal) * 100).toFixed(1))
              : 0;

          const guardada = viabGuardada.get(cod);
          const factSim =
            simulacionesLocales[cod] !== undefined
              ? simulacionesLocales[cod]
              : guardada?.facturacionSimulada ?? facturacionFinal;
          const benSim = factSim - costeTotal;
          const margenSimuladoPct =
            factSim !== 0
              ? Number((divSeg(benSim, factSim) * 100).toFixed(1))
              : 0;

          return {
            id: guardada?.id,
            codObra: cod,
            obra:
              guardada?.obra ||
              nombreObraMap.get(cod) ||
              mapaObras.get(cod)?.nombre ||
              cod,
            cliente:
              guardada?.cliente ||
              clientePorObra.get(cod) ||
              mapaObras.get(cod)?.cliente ||
              "Sin cliente asignado",
            totalHoras: Number(totalHoras.toFixed(2)),
            produccionPartes: Number(produccionPartes.toFixed(2)),
            facturacionEmitida: Number(facturacionEmitida.toFixed(2)),
            facturacionFinal: Number(facturacionFinal.toFixed(2)),
            costeHoras: Number(costeHoras.toFixed(2)),
            gastoGasoilA: Number(gastoGasoilA.toFixed(2)),
            gastoGasoilB: Number(gastoGasoilB.toFixed(2)),
            gastoGasoilTotal,
            costeTotal,
            beneficio,
            margenRealPct,
            facturacionSimulada: Number(factSim.toFixed(2)),
            margenSimuladoPct,
          };
        })
        .sort((a, b) => a.codObra.localeCompare(b.codObra, "es"));

      setFilasBase(calculadas);
    } finally {
      setCargando(false);
    }
  }, [filtrarPorFecha, fechaDesde, fechaHasta, simulacionesLocales]);

  useEffect(() => {
    void cargarDatosViabilidad();
  }, [cargarDatosViabilidad]);

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return filasBase;
    return filasBase.filter(
      (f) =>
        f.codObra.toLowerCase().includes(q) ||
        f.obra.toLowerCase().includes(q) ||
        f.cliente.toLowerCase().includes(q)
    );
  }, [filasBase, busqueda]);

  const totales = useMemo(() => {
    return filasFiltradas.reduce(
      (acc, f) => {
        acc.horas += f.totalHoras;
        acc.prod += f.produccionPartes;
        acc.fact += f.facturacionEmitida;
        acc.cHoras += f.costeHoras;
        acc.gasA += f.gastoGasoilA;
        acc.gasB += f.gastoGasoilB;
        acc.gasTot += f.gastoGasoilTotal;
        acc.coste += f.costeTotal;
        acc.factFin += f.facturacionFinal;
        acc.ben += f.beneficio;
        acc.sim += f.facturacionSimulada;
        return acc;
      },
      {
        horas: 0,
        prod: 0,
        fact: 0,
        cHoras: 0,
        gasA: 0,
        gasB: 0,
        gasTot: 0,
        coste: 0,
        factFin: 0,
        ben: 0,
        sim: 0,
      }
    );
  }, [filasFiltradas]);

  const setPestanaTarjeta = (codObra: string, pestana: PestanaTarjeta) => {
    setPestanaPorObra((prev) => ({ ...prev, [codObra]: pestana }));
  };

  const handleCambioSimulacion = (codObra: string, valorStr: string) => {
    const val = numSeg(valorStr);
    setSimulacionesLocales((prev) => ({ ...prev, [codObra]: val }));
  };

  const handleAplicarMargenObjetivo = (fila: FilaViabilidad) => {
    const ratio = Math.min(0.9, Math.max(0, margenObjetivoPct / 100));
    const factNecesaria =
      ratio < 1
        ? Number((fila.costeTotal / (1 - ratio)).toFixed(2))
        : fila.costeTotal;
    setSimulacionesLocales((prev) => ({
      ...prev,
      [fila.codObra]: factNecesaria,
    }));
    mostrarToast(
      "info",
      `${fila.codObra}: facturación simulada ajustada a ${fmtEur(
        factNecesaria
      )} para un ${margenObjetivoPct}% de margen.`
    );
  };

  const handleGuardarSimulacion = async (fila: FilaViabilidad) => {
    const simVal =
      simulacionesLocales[fila.codObra] ?? fila.facturacionSimulada;
    const benSim = simVal - fila.costeTotal;
    const mSim =
      simVal !== 0 ? (divSeg(benSim, simVal) * 100).toFixed(1) : "0.0";

    if (supabase) {
      const payload = {
        cod_obra: fila.codObra,
        obra: fila.obra,
        cliente: fila.cliente,
        fecha_desde: filtrarPorFecha && fechaDesde ? fechaDesde : null,
        fecha_hasta: filtrarPorFecha && fechaHasta ? fechaHasta : null,
        facturacion_simulada: simVal,
        updated_at: new Date().toISOString(),
      };

      const { error } = fila.id
        ? await supabase
            .from("viabilidad")
            .update(payload)
            .eq("id", fila.id)
        : await supabase.from("viabilidad").insert(payload);

      if (error) {
        mostrarToast(
          "error",
          `No se pudo guardar en viabilidad: ${error.message}`
        );
        return;
      }
    }

    mostrarToast(
      "ok",
      `Guardado ${fila.codObra} (margen simulado ${mSim}%).`
    );
    void cargarDatosViabilidad();
  };

  const handleResetSimulaciones = () => {
    setSimulacionesLocales({});
    mostrarToast(
      "info",
      "Simulaciones restablecidas a valores reales/guardados."
    );
  };

  const handleExportarCsv = () => {
    descargarCsv("viabilidad-obras.csv", [
      [
        "Cód. Obra",
        "Obra",
        "Cliente",
        "Horas",
        "Prod. Partes (€)",
        "Fact. Emitida (€)",
        "Coste Horas (€)",
        "Gasoil A (€)",
        "Gasoil B (€)",
        "Gasoil Total (€)",
        "Coste Total (€)",
        "Fact. Final (€)",
        "Beneficio (€)",
        "Margen Real (%)",
        "Fact. Simulada (€)",
        "Margen Simulado (%)",
      ],
      ...filasFiltradas.map((f) => [
        f.codObra,
        f.obra,
        f.cliente,
        String(f.totalHoras),
        f.produccionPartes.toFixed(2),
        f.facturacionEmitida.toFixed(2),
        f.costeHoras.toFixed(2),
        f.gastoGasoilA.toFixed(2),
        f.gastoGasoilB.toFixed(2),
        f.gastoGasoilTotal.toFixed(2),
        f.costeTotal.toFixed(2),
        f.facturacionFinal.toFixed(2),
        f.beneficio.toFixed(2),
        f.margenRealPct.toFixed(1),
        f.facturacionSimulada.toFixed(2),
        f.margenSimuladoPct.toFixed(1),
      ]),
    ]);
    mostrarToast("ok", "CSV de viabilidad descargado.");
  };

  const margenGlobalReal =
    totales.factFin !== 0 ? divSeg(totales.ben, totales.factFin) * 100 : 0;
  const margenGlobalSim =
    totales.sim !== 0
      ? divSeg(totales.sim - totales.coste, totales.sim) * 100
      : 0;

  return (
    <ModuloShell
      titulo="Viabilidad por obra"
      descripcion="Cruce de informes diarios, gasóleo A/B y facturas emitidas con vista en tarjeta y simulación."
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-slate-800 space-y-5`}
      >
        {/* Barra superior de filtros y vista */}
        <section className="bg-gradient-to-r from-indigo-50/55 via-white to-sky-50/45 rounded-[28px] border border-slate-200/80 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_10px_28px_-14px_rgba(79,70,229,0.12)]">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="relative min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-indigo-600/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar código, obra o cliente..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200/80 rounded-full text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <button
              type="button"
              onClick={() => setFiltrarPorFecha((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-medium cursor-pointer transition-colors ${
                filtrarPorFecha
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              {filtrarPorFecha ? "Filtro fecha activo" : "Todas las fechas"}
            </button>

            {filtrarPorFecha && (
              <>
                <label className="inline-flex items-center gap-1 text-slate-600 font-medium">
                  <span>Desde</span>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-200/80 rounded-full text-slate-900"
                  />
                </label>
                <label className="inline-flex items-center gap-1 text-slate-600 font-medium">
                  <span>Hasta</span>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-200/80 rounded-full text-slate-900"
                  />
                </label>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center bg-white/95 p-1 rounded-full border border-slate-200/80">
              <button
                type="button"
                onClick={() => setModoVista("tarjetas")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium cursor-pointer ${
                  modoVista === "tarjetas"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Tarjetas
              </button>
              <button
                type="button"
                onClick={() => setModoVista("tabla")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium cursor-pointer ${
                  modoVista === "tabla"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                Tabla
              </button>
            </div>

            {modoVista === "tabla" && (
              <button
                type="button"
                onClick={() => setMostrarSelectorCols((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-sky-50 text-slate-800 border border-slate-200/80 font-medium cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-700" />
                Columnas
              </button>
            )}

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/80">
              <Calculator className="w-3.5 h-3.5 text-indigo-600" />
              <span className="text-slate-600">Objetivo</span>
              <input
                type="number"
                min={0}
                max={90}
                value={margenObjetivoPct}
                onChange={(e) => setMargenObjetivoPct(numSeg(e.target.value))}
                className="w-12 text-right font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-1 py-0.5"
              />
              <span className="text-slate-500">%</span>
            </div>

            <button
              type="button"
              onClick={handleResetSimulaciones}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/80 font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-800" />
              Reset sim.
            </button>

            <button
              type="button"
              onClick={handleExportarCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sky-100/80 hover:bg-sky-200/80 text-sky-950 border border-sky-200/80 font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-800" />
              CSV
            </button>
          </div>
        </section>

        {modoVista === "tabla" && mostrarSelectorCols && (
          <section className="bg-white/95 rounded-[24px] border border-slate-200/80 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">
                Mostrar / ocultar columnas
              </span>
              <button
                type="button"
                onClick={() => setMostrarSelectorCols(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {COLUMNAS_INFO.map((col) => {
                const activa = columnasVisibles[col.key];
                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() =>
                      setColumnasVisibles((prev) => ({
                        ...prev,
                        [col.key]: !prev[col.key],
                      }))
                    }
                    className={`px-3 py-1 rounded-full border font-medium cursor-pointer transition-colors ${
                      activa
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 text-slate-500 border-slate-200"
                    }`}
                  >
                    {col.label}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* KPIs globales */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="bg-gradient-to-b from-indigo-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
            <p className="text-[11px] text-slate-500">Total horas</p>
            <p className="text-base font-semibold text-slate-900 mt-0.5">
              {totales.horas.toFixed(1)} h
            </p>
          </div>
          <div className="bg-gradient-to-b from-sky-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
            <p className="text-[11px] text-slate-500">Fact. final</p>
            <p className="text-base font-semibold text-slate-900 mt-0.5">
              {fmtEur(totales.factFin)}
            </p>
          </div>
          <div className="bg-gradient-to-b from-amber-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
            <p className="text-[11px] text-slate-500">Coste total</p>
            <p className="text-base font-semibold text-slate-900 mt-0.5">
              {fmtEur(totales.coste)}
            </p>
          </div>
          <div className="bg-gradient-to-b from-emerald-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
            <p className="text-[11px] text-slate-500">Beneficio real</p>
            <p
              className={`text-base font-semibold mt-0.5 ${
                totales.ben >= 0 ? "text-emerald-800" : "text-rose-700"
              }`}
            >
              {fmtEur(totales.ben)}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
            <p className="text-[11px] text-slate-500">Margen real</p>
            <p className="text-base font-semibold text-slate-900 mt-0.5">
              {fmtPct(margenGlobalReal)}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80">
            <p className="text-[11px] text-slate-500">Margen simulado</p>
            <p className="text-base font-semibold text-indigo-800 mt-0.5">
              {fmtPct(margenGlobalSim)}
            </p>
          </div>
        </section>

        {/* Contenido: Vista en Tarjeta (con pestaña interactiva Resumen / Esquema / Simular) o Tabla */}
        {cargando ? (
          <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-10 text-center text-xs text-slate-500">
            Calculando viabilidad...
          </div>
        ) : filasFiltradas.length === 0 ? (
          <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-10 text-center text-xs text-slate-500 space-y-2">
            <p>No hay datos de viabilidad para los filtros seleccionados.</p>
            {filtrarPorFecha && (
              <button
                type="button"
                onClick={() => setFiltrarPorFecha(false)}
                className="px-4 py-1.5 rounded-full bg-indigo-600 text-white font-medium cursor-pointer"
              >
                Mostrar todas las fechas
              </button>
            )}
          </div>
        ) : modoVista === "tarjetas" ? (
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-xs">
            {filasFiltradas.map((f) => {
              const pestana: PestanaTarjeta =
                pestanaPorObra[f.codObra] ?? "resumen";
              const benSim = f.facturacionSimulada - f.costeTotal;
              const pctIngresos =
                f.facturacionFinal > 0
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        (f.facturacionFinal /
                          Math.max(f.facturacionFinal, f.costeTotal)) *
                          100
                      )
                    )
                  : 0;
              const pctCostes =
                Math.max(f.facturacionFinal, f.costeTotal) > 0
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        (f.costeTotal /
                          Math.max(f.facturacionFinal, f.costeTotal)) *
                          100
                      )
                    )
                  : 0;

              return (
                <article
                  key={f.codObra}
                  className="bg-gradient-to-br from-indigo-50/35 via-white to-sky-50/30 rounded-[28px] border border-slate-200/80 p-5 space-y-4 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono font-semibold bg-indigo-100/85 text-indigo-950 border border-indigo-200/80 px-2.5 py-0.5 rounded-full">
                          {f.codObra}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            f.beneficio >= 0
                              ? "bg-emerald-100/80 text-emerald-900 border-emerald-200/80"
                              : "bg-rose-100/85 text-rose-900 border-rose-200/80"
                          }`}
                        >
                          Margen {fmtPct(f.margenRealPct)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-1.5 truncate">
                        {f.obra}
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        {f.cliente} · {f.totalHoras.toFixed(1)} h
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-400 uppercase">
                        Beneficio
                      </p>
                      <p
                        className={`text-sm font-bold ${
                          f.beneficio >= 0
                            ? "text-emerald-800"
                            : "text-rose-700"
                        }`}
                      >
                        {fmtEur(f.beneficio)}
                      </p>
                    </div>
                  </div>

                  {/* Pestañas interactivas dentro de la tarjeta */}
                  <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-full border border-slate-200/80 w-full justify-between">
                    {(
                      [
                        { id: "resumen", label: "Resumen" },
                        { id: "esquema", label: "Esquema" },
                        { id: "simular", label: "Simular" },
                      ] as { id: PestanaTarjeta; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPestanaTarjeta(f.codObra, tab.id)}
                        className={`flex-1 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                          pestana === tab.id
                            ? "bg-white text-slate-950 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {pestana === "resumen" && (
                    <div className="grid grid-cols-2 gap-2.5 bg-white/90 rounded-2xl p-3.5 border border-slate-200/75">
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Fact. final (emitida / partes)
                        </span>
                        <span className="font-semibold text-slate-900">
                          {fmtEur(f.facturacionFinal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Coste total
                        </span>
                        <span className="font-semibold text-slate-900">
                          {fmtEur(f.costeTotal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Coste horas
                        </span>
                        <span className="font-medium text-slate-700">
                          {fmtEur(f.costeHoras)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Gasoil A / B
                        </span>
                        <span className="font-medium text-amber-950">
                          {fmtEur(f.gastoGasoilA)} / {fmtEur(f.gastoGasoilB)}
                        </span>
                      </div>
                    </div>
                  )}

                  {pestana === "esquema" && (
                    <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-200/75 space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-700">
                        <span>
                          Partes ({f.totalHoras.toFixed(1)}h) + Facturas
                        </span>
                        <span className="font-semibold text-sky-900">
                          {fmtEur(f.facturacionEmitida)} emit.
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-sky-900 font-medium">
                            Facturación final
                          </span>
                          <span className="font-semibold">
                            {fmtEur(f.facturacionFinal)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-sky-500 rounded-full"
                            style={{ width: `${pctIngresos}%` }}
                          />
                        </div>

                        <div className="flex justify-between text-[11px] pt-1">
                          <span className="text-amber-950 font-medium">
                            Costes (Horas + Gasoil A/B)
                          </span>
                          <span className="font-semibold">
                            {fmtEur(f.costeTotal)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${pctCostes}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          Gasoil repartido/directo:
                        </span>
                        <strong className="text-slate-900">
                          {fmtEur(f.gastoGasoilTotal)}
                        </strong>
                      </div>
                    </div>
                  )}

                  {pestana === "simular" && (
                    <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-200/75 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-medium text-slate-600">
                          Fact. simulada (€)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={f.facturacionSimulada}
                          onChange={(e) =>
                            handleCambioSimulacion(f.codObra, e.target.value)
                          }
                          className="w-28 px-2.5 py-1 text-right bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900"
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          Beneficio / Margen sim.:
                        </span>
                        <strong className="text-indigo-900">
                          {fmtEur(benSim)} ({fmtPct(f.margenSimuladoPct)})
                        </strong>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleAplicarMargenObjetivo(f)}
                          className="px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-200/80 text-[11px] font-medium cursor-pointer"
                        >
                          Aplicar {margenObjetivoPct}% obj.
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleGuardarSimulacion(f)}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium cursor-pointer"
                        >
                          <Save className="w-3 h-3" />
                          Guardar
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        ) : (
          <section className="bg-white/95 rounded-[28px] border border-slate-200/80 overflow-hidden shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4 sticky left-0 bg-slate-50/95">
                      Cód. Obra
                    </th>
                    <th className="py-3 px-4">Obra</th>
                    {columnasVisibles.cliente && (
                      <th className="py-3 px-3">Cliente</th>
                    )}
                    {columnasVisibles.totalHoras && (
                      <th className="py-3 px-3 text-right">Horas</th>
                    )}
                    {columnasVisibles.produccionPartes && (
                      <th className="py-3 px-3 text-right">Prod. partes</th>
                    )}
                    {columnasVisibles.facturacionEmitida && (
                      <th className="py-3 px-3 text-right">Fact. emitida</th>
                    )}
                    {columnasVisibles.costeHoras && (
                      <th className="py-3 px-3 text-right">Coste horas</th>
                    )}
                    {columnasVisibles.gastoGasoilA && (
                      <th className="py-3 px-3 text-right">Gasoil A</th>
                    )}
                    {columnasVisibles.gastoGasoilB && (
                      <th className="py-3 px-3 text-right">Gasoil B</th>
                    )}
                    {columnasVisibles.gastoGasoilTotal && (
                      <th className="py-3 px-3 text-right">Gasoil tot.</th>
                    )}
                    {columnasVisibles.costeTotal && (
                      <th className="py-3 px-3 text-right">Coste tot.</th>
                    )}
                    {columnasVisibles.facturacionFinal && (
                      <th className="py-3 px-3 text-right">Fact. final</th>
                    )}
                    {columnasVisibles.beneficio && (
                      <th className="py-3 px-3 text-right">Beneficio</th>
                    )}
                    {columnasVisibles.margenRealPct && (
                      <th className="py-3 px-3 text-right">Margen</th>
                    )}
                    {columnasVisibles.facturacionSimulada && (
                      <th className="py-3 px-3 text-right">Fact. sim.</th>
                    )}
                    {columnasVisibles.margenSimuladoPct && (
                      <th className="py-3 px-3 text-right">Margen sim.</th>
                    )}
                    <th className="py-3 px-4 text-center">Guardar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filasFiltradas.map((f) => (
                    <tr
                      key={f.codObra}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-950 sticky left-0 bg-white">
                        {f.codObra}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {f.obra}
                      </td>
                      {columnasVisibles.cliente && (
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {f.cliente}
                        </td>
                      )}
                      {columnasVisibles.totalHoras && (
                        <td className="py-3 px-3 text-right font-medium text-slate-800">
                          {f.totalHoras.toFixed(1)}
                        </td>
                      )}
                      {columnasVisibles.produccionPartes && (
                        <td className="py-3 px-3 text-right text-slate-700">
                          {fmtEur(f.produccionPartes)}
                        </td>
                      )}
                      {columnasVisibles.facturacionEmitida && (
                        <td className="py-3 px-3 text-right text-slate-700">
                          {fmtEur(f.facturacionEmitida)}
                        </td>
                      )}
                      {columnasVisibles.costeHoras && (
                        <td className="py-3 px-3 text-right text-slate-700">
                          {fmtEur(f.costeHoras)}
                        </td>
                      )}
                      {columnasVisibles.gastoGasoilA && (
                        <td className="py-3 px-3 text-right text-slate-700">
                          {fmtEur(f.gastoGasoilA)}
                        </td>
                      )}
                      {columnasVisibles.gastoGasoilB && (
                        <td className="py-3 px-3 text-right text-slate-700">
                          {fmtEur(f.gastoGasoilB)}
                        </td>
                      )}
                      {columnasVisibles.gastoGasoilTotal && (
                        <td className="py-3 px-3 text-right font-medium text-amber-950">
                          {fmtEur(f.gastoGasoilTotal)}
                        </td>
                      )}
                      {columnasVisibles.costeTotal && (
                        <td className="py-3 px-3 text-right font-semibold text-slate-900">
                          {fmtEur(f.costeTotal)}
                        </td>
                      )}
                      {columnasVisibles.facturacionFinal && (
                        <td className="py-3 px-3 text-right font-semibold text-slate-900">
                          {fmtEur(f.facturacionFinal)}
                        </td>
                      )}
                      {columnasVisibles.beneficio && (
                        <td
                          className={`py-3 px-3 text-right font-semibold ${
                            f.beneficio >= 0
                              ? "text-emerald-800"
                              : "text-rose-700"
                          }`}
                        >
                          {fmtEur(f.beneficio)}
                        </td>
                      )}
                      {columnasVisibles.margenRealPct && (
                        <td className="py-3 px-3 text-right font-medium text-slate-800">
                          {fmtPct(f.margenRealPct)}
                        </td>
                      )}
                      {columnasVisibles.facturacionSimulada && (
                        <td className="py-3 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={f.facturacionSimulada}
                            onChange={(e) =>
                              handleCambioSimulacion(f.codObra, e.target.value)
                            }
                            className="w-24 px-2 py-1 text-right bg-slate-50 border border-slate-200/80 rounded-lg font-semibold text-slate-900"
                          />
                        </td>
                      )}
                      {columnasVisibles.margenSimuladoPct && (
                        <td className="py-3 px-3 text-right font-semibold text-indigo-800">
                          {fmtPct(f.margenSimuladoPct)}
                        </td>
                      )}
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => void handleGuardarSimulacion(f)}
                          title="Guardar simulación"
                          className="inline-flex items-center justify-center p-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/80 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {toast && (
          <div
            className={`fixed bottom-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs font-medium shadow-lg text-white flex items-center gap-2.5 ${
              toast.tipo === "error"
                ? "bg-rose-700"
                : toast.tipo === "ok"
                ? "bg-emerald-700"
                : "bg-slate-900"
            }`}
          >
            {toast.tipo === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.texto}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-0.5 rounded-full hover:bg-black/15 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}