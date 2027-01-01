"use client";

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
  Building2,
  Users,
  Truck,
  TrendingUp,
  TrendingDown,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type NivelAnalisis = "obras" | "operarios" | "camiones";
type ModoVista = "tarjetas" | "tabla";
type PestanaTarjeta = "resumen" | "esquema" | "simular" | "detalle";
type FiltroRentabilidad = "todos" | "ganancia" | "perdida" | "sin_facturar";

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
  operariosCount: number;
  vehiculosCount: number;
}

interface FilaRecurso {
  clave: string;
  nombre: string;
  subtitulo: string;
  tipo: "operario" | "camion";
  horas: number;
  produccion: number;
  costeHoras: number;
  gasoilA: number;
  gasoilB: number;
  gasoilTotal: number;
  costeTotal: number;
  resultadoNeto: number;
  margenPct: number;
  obras: string[];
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
  const [nivel, setNivel] = useState<NivelAnalisis>("obras");
  const [modoVista, setModoVista] = useState<ModoVista>("tarjetas");
  const [filtroRent, setFiltroRent] = useState<FiltroRentabilidad>("todos");
  const [filtrarPorFecha, setFiltrarPorFecha] = useState<boolean>(false);
  const [fechaDesde, setFechaDesde] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [fechaHasta, setFechaHasta] = useState<string>(() => {
    const d = new Date();
    const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(ultimo).padStart(2, "0")}`;
  });
  const [busqueda, setBusqueda] = useState<string>("");
  const [simulacionesLocales, setSimulacionesLocales] = useState<
    Record<string, number>
  >({});
  const [pestanaPorItem, setPestanaPorItem] = useState<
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

  const [filasObrasBase, setFilasObrasBase] = useState<FilaViabilidad[]>([]);
  const [filasOperarios, setFilasOperarios] = useState<FilaRecurso[]>([]);
  const [filasCamiones, setFilasCamiones] = useState<FilaRecurso[]>([]);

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
      const operariosPorObra = new Map<string, Set<string>>();
      const vehiculosPorObra = new Map<string, Set<string>>();

      const horasObraVehiculo = new Map<string, number>();
      const horasTotalesVehiculo = new Map<string, number>();

      // Agregación por operario
      const opAgg = new Map<
        string,
        {
          nombre: string;
          horas: number;
          prod: number;
          costeHoras: number;
          obras: Set<string>;
        }
      >();

      // Agregación por camión/vehículo
      const camAgg = new Map<
        string,
        {
          nombre: string;
          horas: number;
          prod: number;
          costeHoras: number;
          gasADir: number;
          gasBDir: number;
          obras: Set<string>;
        }
      >();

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
          const operario = String(r.operario ?? "").trim();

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
            if (operario) {
              if (!operariosPorObra.has(cod)) operariosPorObra.set(cod, new Set());
              operariosPorObra.get(cod)?.add(operario);
            }
            if (veh) {
              if (!vehiculosPorObra.has(cod)) vehiculosPorObra.set(cod, new Set());
              vehiculosPorObra.get(cod)?.add(veh);
              if (h > 0) {
                const clave = `${cod}__${veh}`;
                horasObraVehiculo.set(
                  clave,
                  (horasObraVehiculo.get(clave) ?? 0) + h
                );
              }
            }
          }

          if (operario) {
            const actual = opAgg.get(operario) ?? {
              nombre: operario,
              horas: 0,
              prod: 0,
              costeHoras: 0,
              obras: new Set<string>(),
            };
            actual.horas += h;
            actual.prod += prod;
            actual.costeHoras += cHoras;
            if (cod) actual.obras.add(cod);
            opAgg.set(operario, actual);
          }

          if (veh) {
            const actualCam = camAgg.get(veh) ?? {
              nombre: veh,
              horas: 0,
              prod: 0,
              costeHoras: 0,
              gasADir: 0,
              gasBDir: 0,
              obras: new Set<string>(),
            };
            actualCam.horas += h;
            actualCam.prod += prod;
            actualCam.costeHoras += cHoras;
            if (cod) actualCam.obras.add(cod);
            camAgg.set(veh, actualCam);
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

          if (veh) {
            const cam = camAgg.get(veh) ?? {
              nombre: veh,
              horas: 0,
              prod: 0,
              costeHoras: 0,
              gasADir: 0,
              gasBDir: 0,
              obras: new Set<string>(),
            };
            if (tipo === "B") cam.gasBDir += importe;
            else cam.gasADir += importe;
            if (cod) cam.obras.add(cod);
            camAgg.set(veh, cam);
          }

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
            operariosCount: operariosPorObra.get(cod)?.size ?? 0,
            vehiculosCount: vehiculosPorObra.get(cod)?.size ?? 0,
          };
        })
        .sort((a, b) => a.codObra.localeCompare(b.codObra, "es"));

      const listaOperarios: FilaRecurso[] = Array.from(opAgg.entries())
        .map(([nombre, d]) => {
          const costeTotal = Number(d.costeHoras.toFixed(2));
          const resultadoNeto = Number((d.prod - costeTotal).toFixed(2));
          const margenPct =
            d.prod !== 0
              ? Number((divSeg(resultadoNeto, d.prod) * 100).toFixed(1))
              : 0;
          const obrasArr = Array.from(d.obras);
          return {
            clave: `OP__${nombre}`,
            nombre,
            subtitulo:
              obrasArr.length > 0 ? `Obras: ${obrasArr.join(", ")}` : "Sin obra asignada",
            tipo: "operario" as const,
            horas: Number(d.horas.toFixed(2)),
            produccion: Number(d.prod.toFixed(2)),
            costeHoras: costeTotal,
            gasoilA: 0,
            gasoilB: 0,
            gasoilTotal: 0,
            costeTotal,
            resultadoNeto,
            margenPct,
            obras: obrasArr,
          };
        })
        .sort((a, b) => b.resultadoNeto - a.resultadoNeto);

      const listaCamiones: FilaRecurso[] = Array.from(camAgg.entries())
        .map(([veh, d]) => {
          const gasTot = Number((d.gasADir + d.gasBDir).toFixed(2));
          const costeTotal = Number((d.costeHoras + gasTot).toFixed(2));
          const resultadoNeto = Number((d.prod - costeTotal).toFixed(2));
          const margenPct =
            d.prod !== 0
              ? Number((divSeg(resultadoNeto, d.prod) * 100).toFixed(1))
              : 0;
          const obrasArr = Array.from(d.obras);
          return {
            clave: `CAM__${veh}`,
            nombre: veh,
            subtitulo:
              obrasArr.length > 0 ? `Obras: ${obrasArr.join(", ")}` : "Uso general / reparto",
            tipo: "camion" as const,
            horas: Number(d.horas.toFixed(2)),
            produccion: Number(d.prod.toFixed(2)),
            costeHoras: Number(d.costeHoras.toFixed(2)),
            gasoilA: Number(d.gasADir.toFixed(2)),
            gasoilB: Number(d.gasBDir.toFixed(2)),
            gasoilTotal: gasTot,
            costeTotal,
            resultadoNeto,
            margenPct,
            obras: obrasArr,
          };
        })
        .sort((a, b) => b.resultadoNeto - a.resultadoNeto);

      setFilasObrasBase(calculadas);
      setFilasOperarios(listaOperarios);
      setFilasCamiones(listaCamiones);
    } finally {
      setCargando(false);
    }
  }, [filtrarPorFecha, fechaDesde, fechaHasta, simulacionesLocales]);

  useEffect(() => {
    void cargarDatosViabilidad();
  }, [cargarDatosViabilidad]);

  const obrasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return filasObrasBase.filter((f) => {
      if (
        q &&
        !f.codObra.toLowerCase().includes(q) &&
        !f.obra.toLowerCase().includes(q) &&
        !f.cliente.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filtroRent === "ganancia") return f.beneficio > 0;
      if (filtroRent === "perdida") return f.beneficio < 0;
      if (filtroRent === "sin_facturar") return f.facturacionEmitida === 0;
      return true;
    });
  }, [filasObrasBase, busqueda, filtroRent]);

  const recursosFiltrados = useMemo(() => {
    const base = nivel === "operarios" ? filasOperarios : filasCamiones;
    const q = busqueda.trim().toLowerCase();
    return base.filter((r) => {
      if (
        q &&
        !r.nombre.toLowerCase().includes(q) &&
        !r.subtitulo.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filtroRent === "ganancia") return r.resultadoNeto > 0;
      if (filtroRent === "perdida") return r.resultadoNeto < 0;
      return true;
    });
  }, [nivel, filasOperarios, filasCamiones, busqueda, filtroRent]);

  const totalesObras = useMemo(() => {
    return obrasFiltradas.reduce(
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
  }, [obrasFiltradas]);

  const totalesRecursos = useMemo(() => {
    return recursosFiltrados.reduce(
      (acc, r) => {
        acc.horas += r.horas;
        acc.prod += r.produccion;
        acc.coste += r.costeTotal;
        acc.gas += r.gasoilTotal;
        acc.neto += r.resultadoNeto;
        return acc;
      },
      { horas: 0, prod: 0, coste: 0, gas: 0, neto: 0 }
    );
  }, [recursosFiltrados]);

  const setPestana = (clave: string, p: PestanaTarjeta) => {
    setPestanaPorItem((prev) => ({ ...prev, [clave]: p }));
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
    if (nivel === "obras") {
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
        ...obrasFiltradas.map((f) => [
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
    } else {
      descargarCsv(`viabilidad-${nivel}.csv`, [
        [
          nivel === "operarios" ? "Operario" : "Vehículo / Camión",
          "Obras",
          "Horas",
          "Producción (€)",
          "Coste Horas (€)",
          "Gasoil A (€)",
          "Gasoil B (€)",
          "Coste Total (€)",
          "Resultado Neto (€)",
          "Margen (%)",
        ],
        ...recursosFiltrados.map((r) => [
          r.nombre,
          r.obras.join(" | "),
          String(r.horas),
          r.produccion.toFixed(2),
          r.costeHoras.toFixed(2),
          r.gasoilA.toFixed(2),
          r.gasoilB.toFixed(2),
          r.costeTotal.toFixed(2),
          r.resultadoNeto.toFixed(2),
          r.margenPct.toFixed(1),
        ]),
      ]);
    }
    mostrarToast("ok", `CSV de ${nivel} descargado.`);
  };

  const margenGlobalReal =
    totalesObras.factFin !== 0
      ? divSeg(totalesObras.ben, totalesObras.factFin) * 100
      : 0;
  const margenGlobalSim =
    totalesObras.sim !== 0
      ? divSeg(totalesObras.sim - totalesObras.coste, totalesObras.sim) * 100
      : 0;

  return (
    <ModuloShell
      titulo="Viabilidad y rentabilidad"
      descripcion="Ganancias y pérdidas por obras, operarios y camiones con gasóleo A/B, facturas y simulación."
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-slate-800 space-y-5`}
      >
        {/* Selector de nivel: Obras / Operarios / Camiones + Vista Tarjetas / Tabla */}
        <section className="bg-gradient-to-r from-indigo-50/55 via-white to-sky-50/45 rounded-[28px] border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-[0_10px_28px_-14px_rgba(79,70,229,0.12)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="inline-flex items-center bg-white/95 p-1 rounded-full border border-slate-200/80 self-start">
              <button
                type="button"
                onClick={() => setNivel("obras")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  nivel === "obras"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Por obras ({filasObrasBase.length})
              </button>
              <button
                type="button"
                onClick={() => setNivel("operarios")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  nivel === "operarios"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Por operarios ({filasOperarios.length})
              </button>
              <button
                type="button"
                onClick={() => setNivel("camiones")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  nivel === "camiones"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                Por camiones ({filasCamiones.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center bg-white/95 p-1 rounded-full border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setModoVista("tarjetas")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium cursor-pointer ${
                    modoVista === "tarjetas"
                      ? "bg-slate-900 text-white"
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
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <TableIcon className="w-3.5 h-3.5" />
                  Tabla
                </button>
              </div>

              {nivel === "obras" && modoVista === "tabla" && (
                <button
                  type="button"
                  onClick={() => setMostrarSelectorCols((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-sky-50 text-slate-800 border border-slate-200/80 font-medium cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-700" />
                  Columnas
                </button>
              )}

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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 border-t border-slate-200/60">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[210px]">
                <Search className="w-3.5 h-3.5 text-indigo-600/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-1.5 bg-white border border-slate-200/80 rounded-full text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>

              <button
                type="button"
                onClick={() => setFiltrarPorFecha((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-medium cursor-pointer ${
                  filtrarPorFecha
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-700 border-slate-200/80"
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                {filtrarPorFecha ? "Rango activo" : "Todas las fechas"}
              </button>

              {filtrarPorFecha && (
                <>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    className="px-2.5 py-1 bg-white border border-slate-200/80 rounded-full text-slate-900"
                  />
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    className="px-2.5 py-1 bg-white border border-slate-200/80 rounded-full text-slate-900"
                  />
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "todos", label: "Todos" },
                  { id: "ganancia", label: "Con ganancia" },
                  { id: "perdida", label: "En pérdida" },
                  ...(nivel === "obras"
                    ? [{ id: "sin_facturar", label: "Sin facturar" }]
                    : []),
                ] as { id: FiltroRentabilidad; label: string }[]
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFiltroRent(chip.id)}
                  className={`px-3 py-1 rounded-full border font-medium cursor-pointer ${
                    filtroRent === chip.id
                      ? chip.id === "perdida"
                        ? "bg-rose-700 text-white border-rose-700"
                        : chip.id === "ganancia"
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-slate-800 text-white border-slate-800"
                      : "bg-white text-slate-600 border-slate-200/80 hover:bg-slate-50"
                  }`}
                >
                  {chip.label}
                </button>
              ))}

              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200/80 ml-1">
                <Calculator className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-slate-500">Obj.</span>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={margenObjetivoPct}
                  onChange={(e) => setMargenObjetivoPct(numSeg(e.target.value))}
                  className="w-11 text-right font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded px-1"
                />
                <span className="text-slate-500">%</span>
              </div>
            </div>
          </div>
        </section>

        {nivel === "obras" && modoVista === "tabla" && mostrarSelectorCols && (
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
                    className={`px-3 py-1 rounded-full border font-medium cursor-pointer ${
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

        {/* KPIs según nivel */}
        {nivel === "obras" ? (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="bg-gradient-to-b from-indigo-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Total horas</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {totalesObras.horas.toFixed(1)} h
              </p>
            </div>
            <div className="bg-gradient-to-b from-sky-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Fact. final</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {fmtEur(totalesObras.factFin)}
              </p>
            </div>
            <div className="bg-gradient-to-b from-amber-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Coste total</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {fmtEur(totalesObras.coste)}
              </p>
            </div>
            <div className="bg-gradient-to-b from-emerald-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Beneficio real</p>
              <p
                className={`text-base font-semibold mt-0.5 ${
                  totalesObras.ben >= 0 ? "text-emerald-800" : "text-rose-700"
                }`}
              >
                {fmtEur(totalesObras.ben)}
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
        ) : (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-gradient-to-b from-indigo-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Horas acumuladas</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {totalesRecursos.horas.toFixed(1)} h
              </p>
            </div>
            <div className="bg-gradient-to-b from-sky-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Producción partes</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {fmtEur(totalesRecursos.prod)}
              </p>
            </div>
            <div className="bg-gradient-to-b from-amber-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Coste imputado</p>
              <p className="text-base font-semibold text-slate-900 mt-0.5">
                {fmtEur(totalesRecursos.coste)}
              </p>
            </div>
            <div className="bg-gradient-to-b from-emerald-50/70 to-white rounded-2xl p-4 border border-slate-200/80">
              <p className="text-[11px] text-slate-500">Balance neto</p>
              <p
                className={`text-base font-semibold mt-0.5 ${
                  totalesRecursos.neto >= 0
                    ? "text-emerald-800"
                    : "text-rose-700"
                }`}
              >
                {fmtEur(totalesRecursos.neto)}
              </p>
            </div>
          </section>
        )}

        {/* Contenido principal */}
        {cargando ? (
          <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-10 text-center text-xs text-slate-500">
            Calculando ganancias, pérdidas y costes...
          </div>
        ) : nivel === "obras" ? (
          obrasFiltradas.length === 0 ? (
            <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-10 text-center text-xs text-slate-500 space-y-2">
              <p>No hay obras que coincidan con el filtro seleccionado.</p>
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
              {obrasFiltradas.map((f) => {
                const pestana: PestanaTarjeta =
                  pestanaPorItem[f.codObra] ?? "resumen";
                const benSim = f.facturacionSimulada - f.costeTotal;
                const maxVal = Math.max(f.facturacionFinal, f.costeTotal, 1);
                const pctIngresos = Math.min(
                  100,
                  Math.max(0, (f.facturacionFinal / maxVal) * 100)
                );
                const pctCostes = Math.min(
                  100,
                  Math.max(0, (f.costeTotal / maxVal) * 100)
                );

                return (
                  <article
                    key={f.codObra}
                    className="bg-gradient-to-br from-indigo-50/35 via-white to-sky-50/30 rounded-[28px] border border-slate-200/80 p-5 space-y-4 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-mono font-semibold bg-indigo-100/85 text-indigo-950 border border-indigo-200/80 px-2.5 py-0.5 rounded-full">
                            {f.codObra}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                              f.beneficio >= 0
                                ? "bg-emerald-100/80 text-emerald-900 border-emerald-200/80"
                                : "bg-rose-100/85 text-rose-900 border-rose-200/80"
                            }`}
                          >
                            {f.beneficio >= 0 ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : (
                              <TrendingDown className="w-3 h-3" />
                            )}
                            {fmtPct(f.margenRealPct)}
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
                          {f.beneficio >= 0 ? "Ganancia" : "Pérdida"}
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

                    {/* Pestaña interactiva dentro de la tarjeta */}
                    <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-full border border-slate-200/80 w-full justify-between">
                      {(
                        [
                          { id: "resumen", label: "Resumen" },
                          { id: "esquema", label: "Esquema" },
                          { id: "simular", label: "Simular" },
                          { id: "detalle", label: "Detalle" },
                        ] as { id: PestanaTarjeta; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPestana(f.codObra, tab.id)}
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
                            Fact. final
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
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-sky-900 font-medium">
                              Ingresos (Fact. final)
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
                            Gasoil total:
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
                            Resultado / Margen sim.:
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

                    {pestana === "detalle" && (
                      <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-200/75 space-y-1.5 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Prod. partes:</span>
                          <span className="font-medium text-slate-800">
                            {fmtEur(f.produccionPartes)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Fact. emitida:</span>
                          <span className="font-medium text-slate-800">
                            {fmtEur(f.facturacionEmitida)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Operarios / Vehículos:</span>
                          <span className="font-medium text-slate-800">
                            {f.operariosCount} op. · {f.vehiculosCount} veh.
                          </span>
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
                    {obrasFiltradas.map((f) => (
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
          )
        ) : recursosFiltrados.length === 0 ? (
          <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-10 text-center text-xs text-slate-500">
            No hay registros de {nivel} para el filtro actual.
          </div>
        ) : modoVista === "tarjetas" ? (
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-xs">
            {recursosFiltrados.map((r) => {
              const pestana: PestanaTarjeta =
                pestanaPorItem[r.clave] ?? "resumen";
              const maxVal = Math.max(r.produccion, r.costeTotal, 1);
              const pctProd = Math.min(
                100,
                Math.max(0, (r.produccion / maxVal) * 100)
              );
              const pctCoste = Math.min(
                100,
                Math.max(0, (r.costeTotal / maxVal) * 100)
              );

              return (
                <article
                  key={r.clave}
                  className="bg-gradient-to-br from-indigo-50/35 via-white to-sky-50/30 rounded-[28px] border border-slate-200/80 p-5 space-y-4 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-semibold bg-sky-100/85 text-sky-950 border border-sky-200/80 px-2.5 py-0.5 rounded-full">
                          {r.tipo === "operario" ? "Operario" : "Camión / Vehículo"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                            r.resultadoNeto >= 0
                              ? "bg-emerald-100/80 text-emerald-900 border-emerald-200/80"
                              : "bg-rose-100/85 text-rose-900 border-rose-200/80"
                          }`}
                        >
                          {fmtPct(r.margenPct)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-1.5 truncate">
                        {r.nombre}
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        {r.subtitulo} · {r.horas.toFixed(1)} h
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-400 uppercase">
                        {r.resultadoNeto >= 0 ? "Ganancia" : "Pérdida"}
                      </p>
                      <p
                        className={`text-sm font-bold ${
                          r.resultadoNeto >= 0
                            ? "text-emerald-800"
                            : "text-rose-700"
                        }`}
                      >
                        {fmtEur(r.resultadoNeto)}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-full border border-slate-200/80 w-full justify-between">
                    {(
                      [
                        { id: "resumen", label: "Resumen" },
                        { id: "esquema", label: "Esquema" },
                        { id: "detalle", label: "Obras" },
                      ] as { id: PestanaTarjeta; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPestana(r.clave, tab.id)}
                        className={`flex-1 py-1 rounded-full font-semibold cursor-pointer ${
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
                          Producción partes
                        </span>
                        <span className="font-semibold text-slate-900">
                          {fmtEur(r.produccion)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Coste total
                        </span>
                        <span className="font-semibold text-slate-900">
                          {fmtEur(r.costeTotal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Coste horas
                        </span>
                        <span className="font-medium text-slate-700">
                          {fmtEur(r.costeHoras)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Gasoil A / B
                        </span>
                        <span className="font-medium text-amber-950">
                          {fmtEur(r.gasoilA)} / {fmtEur(r.gasoilB)}
                        </span>
                      </div>
                    </div>
                  )}

                  {pestana === "esquema" && (
                    <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-200/75 space-y-2.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-sky-900 font-medium">
                          Producción partes
                        </span>
                        <span className="font-semibold">
                          {fmtEur(r.produccion)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-sky-500 rounded-full"
                          style={{ width: `${pctProd}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] pt-1">
                        <span className="text-amber-950 font-medium">
                          Coste imputado
                        </span>
                        <span className="font-semibold">
                          {fmtEur(r.costeTotal)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${pctCoste}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {pestana === "detalle" && (
                    <div className="bg-white/90 rounded-2xl p-3.5 border border-slate-200/75 text-[11px] space-y-1">
                      <span className="text-[10px] text-slate-400 block">
                        Obras vinculadas ({r.obras.length})
                      </span>
                      <p className="font-medium text-slate-800">
                        {r.obras.length > 0
                          ? r.obras.join(", ")
                          : "Sin obra asignada"}
                      </p>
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
                    <th className="py-3 px-4">
                      {nivel === "operarios" ? "Operario" : "Vehículo / Camión"}
                    </th>
                    <th className="py-3 px-3">Obras</th>
                    <th className="py-3 px-3 text-right">Horas</th>
                    <th className="py-3 px-3 text-right">Producción</th>
                    <th className="py-3 px-3 text-right">Coste horas</th>
                    <th className="py-3 px-3 text-right">Gasoil A</th>
                    <th className="py-3 px-3 text-right">Gasoil B</th>
                    <th className="py-3 px-3 text-right">Coste total</th>
                    <th className="py-3 px-3 text-right">Ganancia / Pérdida</th>
                    <th className="py-3 px-3 text-right">Margen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recursosFiltrados.map((r) => (
                    <tr key={r.clave} className="hover:bg-indigo-50/30">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {r.nombre}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {r.obras.join(", ") || "—"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {r.horas.toFixed(1)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {fmtEur(r.produccion)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {fmtEur(r.costeHoras)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {fmtEur(r.gasoilA)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {fmtEur(r.gasoilB)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">
                        {fmtEur(r.costeTotal)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-semibold ${
                          r.resultadoNeto >= 0
                            ? "text-emerald-800"
                            : "text-rose-700"
                        }`}
                      >
                        {fmtEur(r.resultadoNeto)}
                      </td>
                      <td className="py-3 px-3 text-right font-medium">
                        {fmtPct(r.margenPct)}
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