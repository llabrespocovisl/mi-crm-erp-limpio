"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";

interface FilaViabilidadBd {
  id: string;
  cod_obra: string;
  facturacion_simulada?: number | null;
}

interface ObraFila {
  id: string;
  codigo?: string | null;
  nombre?: string | null;
  cliente?: string | null;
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
  coste_hora?: number | null;
}

interface FichaObra {
  codObra: string;
  nombreObra: string;
  cliente: string;
  horas: number;
  produccionPartes: number;
  facturacionEmitida: number;
  facturacionBase: number;
  costeHoras: number;
  gasoilA: number;
  gasoilB: number;
  gasoilTotal: number;
  costeTotal: number;
  beneficioReal: number;
  margenReal: number;
  facturacionSimulada: number;
  beneficioSimulado: number;
  margenSimulado: number;
}

interface ToastItem {
  id: string;
  variante: "exito" | "error";
  titulo: string;
  mensaje: string;
}

function normalizarRol(valorRol: string | null | undefined): RolInterno {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

function normalizarCodigoObra(raw: string | null | undefined): string {
  const limpio = String(raw ?? "").trim().toUpperCase();
  if (!limpio || limpio === "SIN OBRA" || limpio === "REPARTO HORAS") return "";
  const matchCod = limpio.match(/COD\.?\s*\d+/i);
  if (matchCod) return matchCod[0].replace(/\s+/g, "").toUpperCase();
  return limpio.split("·")[0].trim();
}

function resolverTipoGasoleo(
  dep?: DepositoGasoil,
  matricula?: string | null
): "GASOIL_A" | "GASOIL_B" {
  const candidato = String(dep?.tipo_gasoleo ?? "").trim().toUpperCase();
  if (candidato === "B" || candidato === "GASOIL_B" || candidato === "GASOIL B") {
    return "GASOIL_B";
  }
  const textoDep = `${dep?.codigo ?? ""} ${dep?.nombre ?? ""}`.trim().toUpperCase();
  if (
    textoDep.includes("GASOIL_B") ||
    textoDep.includes("GASOIL B") ||
    textoDep.endsWith("_B") ||
    textoDep.endsWith(" B")
  ) {
    return "GASOIL_B";
  }
  const mat = String(matricula ?? "").toUpperCase();
  if (mat.includes("BOBCAT") || mat.includes("TAKEUCHI") || mat.includes("TRACTOR")) {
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
  if (!activo || !fechaRaw) return true;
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

function escaparPdf(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function construirPdfEsquematico(obra: FichaObra, fechaInforme: string): Blob {
  const suelo20 = obra.costeTotal / 0.8;
  const lineas = [
    `Obra: ${obra.codObra} - ${obra.nombreObra}`,
    `Cliente: ${obra.cliente} | Fecha informe: ${fechaInforme}`,
    "========================================================================",
    "ESQUEMA GENERAL: ENTRADAS (BASE)  -->  CONSUMOS REALES  -->  BALANCE",
    `  [1. ENTRADAS: ${formatearMoneda(obra.facturacionBase)}]  -->  [2. CONSUMOS: ${formatearMoneda(obra.costeTotal)}]  -->  [3. BALANCE: ${formatearMoneda(obra.beneficioReal)} (${formatearPorcentaje(obra.margenReal)})]`,
    "========================================================================",
    "APARTADO 1 · ORIGEN DE INGRESOS",
    `  - Facturacion emitida en facturas validas: ${formatearMoneda(obra.facturacionEmitida)}`,
    `  - Produccion registrada en partes diarios: ${formatearMoneda(obra.produccionPartes)}`,
    `  - Importe base de referencia:           ${formatearMoneda(obra.facturacionBase)}`,
    "",
    "APARTADO 2 · DETALLE DE CONSUMOS Y COSTES",
    `  - Horas imputadas:                     ${formatearHoras(obra.horas)}`,
    `  - Coste de horas (operarios/maquinas): ${formatearMoneda(obra.costeHoras)}`,
    `  - Gasto Gasoil A:                      ${formatearMoneda(obra.gasoilA)}`,
    `  - Gasto Gasoil B:                      ${formatearMoneda(obra.gasoilB)}`,
    `  - Gasoil total:                        ${formatearMoneda(obra.gasoilTotal)}`,
    `  - Coste total de obra:                 ${formatearMoneda(obra.costeTotal)}`,
    "",
    "APARTADO 3 · RESULTADO REAL Y ESCENARIO SIMULADO",
    `  - Beneficio real:                      ${formatearMoneda(obra.beneficioReal)} (${formatearPorcentaje(obra.margenReal)})`,
    `  - Facturacion simulada:                ${formatearMoneda(obra.facturacionSimulada)}`,
    `  - Beneficio simulado:                  ${formatearMoneda(obra.beneficioSimulado)} (${formatearPorcentaje(obra.margenSimulado)})`,
    `  - Facturacion orientativa (20% margen): ${formatearMoneda(suelo20)}`,
  ];

  const cmds: string[] = [
    "BT",
    "/F1 15 Tf",
    "40 800 Td",
    `(${escaparPdf("INFORME DE VIABILIDAD DE OBRA - ESQUEMA DETALLADO")}) Tj`,
    "/F1 10 Tf",
    "0 -18 Td",
    `(${escaparPdf("APP GESTION INTEGRA")}) Tj`,
    "0 -22 Td",
  ];

  for (const l of lineas) {
    cmds.push(`(${escaparPdf(l)}) Tj`);
    cmds.push("0 -14 Td");
  }
  cmds.push("ET");

  const streamContent = cmds.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}\nendstream endobj`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + "\n";
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export default function ViabilidadPage() {
  const [rolUsuario, setRolUsuario] = useState<RolInterno>("admin");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [obraAbierta, setObraAbierta] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [usarRangoFecha, setUsarRangoFecha] = useState(false);
  const [fechaDesde, setFechaDesde] = useState("2026-11-01");
  const [fechaHasta, setFechaHasta] = useState("2026-11-30");
  const [simulacionDraft, setSimulacionDraft] = useState<Record<string, number>>({});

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
      }, 4500);
    },
    []
  );

  const cargarDatos = useCallback(async (mostrarToast = false) => {
    setCargando(true);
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

      const inicialSim: Record<string, number> = {};
      listaViab.forEach((row) => {
        const cod = normalizarCodigoObra(row.cod_obra);
        if (cod && row.facturacion_simulada !== null && row.facturacion_simulada !== undefined) {
          inicialSim[cod] = Number(row.facturacion_simulada) || 0;
        }
      });
      setSimulacionDraft((prev) => ({ ...inicialSim, ...prev }));

      if (mostrarToast) {
        pushToast("exito", "Datos actualizados", "Viabilidad sincronizada con partes, gasóleo y facturas.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error cargando datos";
      pushToast("error", "Error", msg);
    } finally {
      setCargando(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void cargarDatos(false);
  }, [cargarDatos]);

  const mapaDepositos = useMemo(() => {
    const m = new Map<string, DepositoGasoil>();
    depositos.forEach((d) => m.set(d.id, d));
    return m;
  }, [depositos]);

  const tarifasOperario = useMemo(() => {
    const m = new Map<string, { precioHora: number; extraMartillo: number }>();
    operarios.forEach((o) => {
      const full = `${String(o.nombre ?? "").trim()} ${String(o.apellidos ?? "").trim()}`
        .trim()
        .toUpperCase();
      if (full) {
        m.set(full, {
          precioHora: Number(o.precio_hora || 0),
          extraMartillo: Number(o.extra_martillo || 0),
        });
      }
    });
    return m;
  }, [operarios]);

  const tarifasVehiculo = useMemo(() => {
    const m = new Map<string, number>();
    vehiculos.forEach((v) => {
      const key = String(v.matricula ?? v.codigo_o_matricula ?? "").trim().toUpperCase();
      if (key) m.set(key, Number(v.coste_hora || 0));
    });
    return m;
  }, [vehiculos]);

  const fichasObras = useMemo<FichaObra[]>(() => {
    const infFiltrados = informes.filter((i) =>
      dentroDeRango(i.fecha, usarRangoFecha, fechaDesde, fechaHasta)
    );
    const facFiltradas = facturas.filter((f) => {
      const st = String(f.estado ?? "").trim().toUpperCase();
      if (st === "ANULADA" || st === "CANCELADA") return false;
      return dentroDeRango(f.fecha, usarRangoFecha, fechaDesde, fechaHasta);
    });
    const repFiltrados = repostajes.filter((r) =>
      dentroDeRango(r.fecha, usarRangoFecha, fechaDesde, fechaHasta)
    );

    const mapaBdSim = new Map<string, number>();
    viabilidadBd.forEach((row) => {
      const cod = normalizarCodigoObra(row.cod_obra);
      if (cod) mapaBdSim.set(cod, Number(row.facturacion_simulada || 0));
    });

    const metaObras = new Map<string, { nombre: string; cliente: string }>();
    obras.forEach((o) => {
      const cod = normalizarCodigoObra(o.codigo ?? o.nombre);
      if (cod) {
        metaObras.set(cod, {
          nombre: String(o.nombre ?? o.codigo ?? cod).trim(),
          cliente: String(o.cliente ?? "—").trim() || "—",
        });
      }
    });

    const horasMap = new Map<string, number>();
    const prodMap = new Map<string, number>();
    const costeHorasMap = new Map<string, number>();
    let totalHorasGlobal = 0;

    for (const inf of infFiltrados) {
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
      const opTar = tarifasOperario.get(opKey);
      const vehTar = tarifasVehiculo.get(vehKey) ?? 0;
      const tarifaBase =
        Number(inf.precio_hora || 0) > 0
          ? Number(inf.precio_hora)
          : (opTar?.precioHora || 0) + vehTar;
      const extraMart = inf.con_martillo && opTar?.extraMartillo ? Number(opTar.extraMartillo) : 0;
      const costeHora = horas * tarifaBase + (inf.con_martillo ? extraMart : 0);

      totalHorasGlobal += horas;
      if (cod) {
        if (!metaObras.has(cod)) {
          metaObras.set(cod, {
            nombre: String(inf.obra ?? cod).trim(),
            cliente: String(inf.cliente ?? "—").trim() || "—",
          });
        } else if (inf.cliente && metaObras.get(cod)?.cliente === "—") {
          metaObras.set(cod, {
            ...metaObras.get(cod)!,
            cliente: String(inf.cliente).trim(),
          });
        }
        horasMap.set(cod, (horasMap.get(cod) || 0) + horas);
        prodMap.set(cod, (prodMap.get(cod) || 0) + prod);
        costeHorasMap.set(cod, (costeHorasMap.get(cod) || 0) + costeHora);
      }
    }

    const facMap = new Map<string, number>();
    for (const fac of facFiltradas) {
      const cod = normalizarCodigoObra(fac.cod_obra ?? fac.obra);
      if (!cod) continue;
      const impRaw =
        fac.total !== undefined && fac.total !== null
          ? Number(fac.total)
          : fac.importe_total !== undefined && fac.importe_total !== null
          ? Number(fac.importe_total)
          : Number(fac.base_imponible || 0);
      const imp = Number.isFinite(impRaw) ? Math.max(0, impRaw) : 0;
      facMap.set(cod, (facMap.get(cod) || 0) + imp);
      if (!metaObras.has(cod)) {
        metaObras.set(cod, {
          nombre: String(fac.obra ?? cod).trim(),
          cliente: String(fac.cliente ?? "—").trim() || "—",
        });
      }
    }

    const gasADir = new Map<string, number>();
    const gasBDir = new Map<string, number>();
    let gasASinObra = 0;
    let gasBSinObra = 0;

    for (const rep of repFiltrados) {
      const dep = rep.deposito_id ? mapaDepositos.get(rep.deposito_id) : undefined;
      const tipo = resolverTipoGasoleo(dep, rep.matricula_o_equipo);
      const litros = Math.max(0, Number(rep.litros || 0));
      const precio = Math.max(0, Number(rep.precio_litro || 0));
      const importe =
        rep.importe_total !== undefined && rep.importe_total !== null
          ? Math.max(0, Number(rep.importe_total))
          : litros * precio;

      const cod = normalizarCodigoObra(rep.obra_nombre);
      if (cod) {
        if (!metaObras.has(cod)) {
          metaObras.set(cod, { nombre: cod, cliente: "—" });
        }
        if (tipo === "GASOIL_B") {
          gasBDir.set(cod, (gasBDir.get(cod) || 0) + importe);
        } else {
          gasADir.set(cod, (gasADir.get(cod) || 0) + importe);
        }
      } else if (tipo === "GASOIL_B") {
        gasBSinObra += importe;
      } else {
        gasASinObra += importe;
      }
    }

    return Array.from(metaObras.keys())
      .map((cod) => {
        const meta = metaObras.get(cod)!;
        const horas = horasMap.get(cod) || 0;
        const prodPartes = prodMap.get(cod) || 0;
        const facEmitida = facMap.get(cod) || 0;
        const facBase = facEmitida > 0 ? facEmitida : prodPartes;
        const costeHoras = costeHorasMap.get(cod) || 0;

        const prop = totalHorasGlobal > 0 ? horas / totalHorasGlobal : 0;
        const gasA = (gasADir.get(cod) || 0) + gasASinObra * prop;
        const gasB = (gasBDir.get(cod) || 0) + gasBSinObra * prop;
        const gasTotal = gasA + gasB;
        const costeTotal = costeHoras + gasTotal;

        const beneficioReal = facBase - costeTotal;
        const margenReal = facBase > 0 ? (beneficioReal / facBase) * 100 : 0;

        const simDraft = simulacionDraft[cod];
        const simBd = mapaBdSim.get(cod);
        const facSim =
          simDraft !== undefined
            ? Math.max(0, Number(simDraft) || 0)
            : simBd !== undefined && simBd > 0
            ? simBd
            : facBase;

        const beneficioSimulado = facSim - costeTotal;
        const margenSimulado = facSim > 0 ? (beneficioSimulado / facSim) * 100 : 0;

        return {
          codObra: cod,
          nombreObra: meta.nombre,
          cliente: meta.cliente,
          horas,
          produccionPartes: prodPartes,
          facturacionEmitida: facEmitida,
          facturacionBase: facBase,
          costeHoras,
          gasoilA: gasA,
          gasoilB: gasB,
          gasoilTotal: gasTotal,
          costeTotal,
          beneficioReal,
          margenReal,
          facturacionSimulada: facSim,
          beneficioSimulado,
          margenSimulado,
        };
      })
      .sort((a, b) => a.codObra.localeCompare(b.codObra, "es"));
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

  const obrasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return fichasObras;
    return fichasObras.filter(
      (o) =>
        o.codObra.toLowerCase().includes(q) ||
        o.nombreObra.toLowerCase().includes(q) ||
        o.cliente.toLowerCase().includes(q)
    );
  }, [fichasObras, busqueda]);

  const obraSeleccionada = useMemo(() => {
    if (!obraAbierta) return null;
    return fichasObras.find((o) => o.codObra === obraAbierta) || null;
  }, [fichasObras, obraAbierta]);

  function cambiarSimulacionObra(cod: string, valor: number) {
    setSimulacionDraft((prev) => ({
      ...prev,
      [cod]: Math.max(0, Number(valor) || 0),
    }));
  }

  async function guardarSimulacion(obra: FichaObra) {
    setGuardando(true);
    try {
      const existente = viabilidadBd.find(
        (r) => normalizarCodigoObra(r.cod_obra) === obra.codObra
      );
      if (existente) {
        const { error } = await supabase
          .from("viabilidad")
          .update({
            facturacion_simulada: obra.facturacionSimulada,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existente.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("viabilidad").insert({
          cod_obra: obra.codObra,
          facturacion_simulada: obra.facturacionSimulada,
        });
        if (error) throw error;
      }
      pushToast(
        "exito",
        "Simulación guardada",
        `${obra.codObra}: ${formatearMoneda(obra.facturacionSimulada)}.`
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error guardando simulación";
      pushToast("error", "Error", msg);
    } finally {
      setGuardando(false);
    }
  }

  function descargarPdfObra(obra: FichaObra) {
    const hoy = new Date().toLocaleDateString("es-ES");
    const blob = construirPdfEsquematico(obra, hoy);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe-viabilidad-${obra.codObra.toLowerCase()}-${new Date()
      .toISOString()
      .slice(0, 10)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(
      "exito",
      "PDF descargado",
      `Informe esquemático de ${obra.codObra} generado.`
    );
  }

  function exportarCsvGeneral() {
    const hoy = new Date().toISOString().slice(0, 10);
    const csv = [
      [
        "Código obra",
        "Obra",
        "Cliente",
        "Horas",
        "Facturación base",
        "Coste horas",
        "Gasoil A",
        "Gasoil B",
        "Gasoil total",
        "Coste total",
        "Beneficio real",
        "Margen real %",
        "Facturación simulada",
        "Margen simulado %",
      ],
      ...obrasFiltradas.map((o) => [
        o.codObra,
        o.nombreObra,
        o.cliente,
        String(o.horas),
        String(o.facturacionBase),
        String(o.costeHoras),
        String(o.gasoilA),
        String(o.gasoilB),
        String(o.gasoilTotal),
        String(o.costeTotal),
        String(o.beneficioReal),
        String(o.margenReal.toFixed(1)),
        String(o.facturacionSimulada),
        String(o.margenSimulado.toFixed(1)),
      ]),
    ]
      .map((row) =>
        row.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `viabilidad-obras-${hoy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (esOperario) {
    return (
      <ModuloShell
        titulo="Viabilidad y rentabilidad"
        descripcion="Vista general obra por obra e informe detallado."
        soloOperarioPermitido={false}
      >
        <div
          className={`${plusJakarta.className} bg-white border border-amber-200 rounded-3xl p-6 text-xs text-amber-950 flex items-center gap-3`}
        >
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <p className="font-medium">Acceso restringido a dirección</p>
            <p className="text-amber-800/85 mt-0.5">
              El rol operario no tiene acceso a datos económicos ni márgenes.
            </p>
          </div>
        </div>
      </ModuloShell>
    );
  }

  return (
    <ModuloShell
      titulo="Viabilidad y rentabilidad"
      descripcion="Vista general obra por obra; pulsa una obra para abrir el detalle completo y generar PDF esquemático."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-slate-800 overflow-x-hidden`}
      >
        {/* Barra superior de control */}
        <section className="bg-gradient-to-r from-indigo-50/70 via-white to-sky-50/60 border border-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
          {obraSeleccionada ? (
            <button
              type="button"
              onClick={() => setObraAbierta(null)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-medium cursor-pointer transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Volver a todas las obras
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar obra por código, nombre o cliente..."
                className="w-full sm:w-80 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUsarRangoFecha((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl cursor-pointer transition-all ${
                usarRangoFecha
                  ? "bg-indigo-600 text-white font-medium"
                  : "bg-white text-slate-700 border border-slate-200"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              {usarRangoFecha ? "Rango activo" : "Todas las fechas"}
            </button>

            {usarRangoFecha && (
              <>
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200"
                />
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => void cargarDatos(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-sky-100/85 hover:bg-sky-200/80 text-sky-950 font-medium cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`} />
              Actualizar
            </button>

            {obraSeleccionada ? (
              <button
                type="button"
                onClick={() => descargarPdfObra(obraSeleccionada)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Generar PDF esquemático
              </button>
            ) : (
              <button
                type="button"
                onClick={exportarCsvGeneral}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-100/85 hover:bg-amber-200/80 text-amber-950 font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </button>
            )}
          </div>
        </section>

        {/* VISTA 2: DETALLE AMPLIO DE OBRA SELECCIONADA */}
        {obraSeleccionada ? (
          <div className="space-y-5 text-xs">
            <section className="rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-800">
                  Ficha detallada de obra
                </span>
                <h2 className="text-lg sm:text-xl font-semibold text-slate-900 mt-1.5">
                  {obraSeleccionada.codObra} · {obraSeleccionada.nombreObra}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cliente: {obraSeleccionada.cliente} · Horas imputadas:{" "}
                  {formatearHoras(obraSeleccionada.horas)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-2.5">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Beneficio real
                  </span>
                  <strong
                    className={`text-base font-semibold ${
                      obraSeleccionada.beneficioReal >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {formatearMoneda(obraSeleccionada.beneficioReal)} (
                    {formatearPorcentaje(obraSeleccionada.margenReal)})
                  </strong>
                </div>

                <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 px-4 py-2.5">
                  <span className="text-[10px] uppercase tracking-wider text-indigo-600 block">
                    Margen simulado
                  </span>
                  <strong className="text-base font-semibold text-indigo-800">
                    {formatearPorcentaje(obraSeleccionada.margenSimulado)}
                  </strong>
                </div>
              </div>
            </section>

            {/* Esquema visual de flujo en grande */}
            <section className="rounded-3xl bg-gradient-to-r from-sky-50/70 via-white to-amber-50/60 border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Esquema de viabilidad de la obra
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white border border-sky-200/80 p-4 space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                    1 · Entradas (Base)
                  </span>
                  <p className="text-lg font-semibold text-slate-900">
                    {formatearMoneda(obraSeleccionada.facturacionBase)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Facturas emitidas:{" "}
                    {formatearMoneda(obraSeleccionada.facturacionEmitida)} ·
                    Partes: {formatearMoneda(obraSeleccionada.produccionPartes)}
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-amber-200/80 p-4 space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                    2 · Consumos reales
                  </span>
                  <p className="text-lg font-semibold text-rose-700">
                    {formatearMoneda(obraSeleccionada.costeTotal)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Horas: {formatearMoneda(obraSeleccionada.costeHoras)} · Gasoil
                    A: {formatearMoneda(obraSeleccionada.gasoilA)} · Gasoil B:{" "}
                    {formatearMoneda(obraSeleccionada.gasoilB)}
                  </p>
                </div>

                <div className="rounded-2xl bg-white border border-indigo-200/80 p-4 space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-800">
                    3 · Balance y margen
                  </span>
                  <p
                    className={`text-lg font-semibold flex items-center gap-1.5 ${
                      obraSeleccionada.beneficioReal >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {obraSeleccionada.beneficioReal >= 0 ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    {formatearMoneda(obraSeleccionada.beneficioReal)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Margen real: {formatearPorcentaje(obraSeleccionada.margenReal)}{" "}
                    · Simulado:{" "}
                    {formatearMoneda(obraSeleccionada.beneficioSimulado)}
                  </p>
                </div>
              </div>
            </section>

            {/* Apartados detallados estilo hoja de cálculo */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
                  Apartado A · Producción e ingresos
                </h3>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Horas registradas</span>
                  <strong className="text-slate-900">
                    {formatearHoras(obraSeleccionada.horas)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Producción partes</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(obraSeleccionada.produccionPartes)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Facturación emitida</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(obraSeleccionada.facturacionEmitida)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-700 font-medium">
                    Facturación base
                  </span>
                  <strong className="text-slate-900">
                    {formatearMoneda(obraSeleccionada.facturacionBase)}
                  </strong>
                </div>
              </div>

              <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
                  Apartado B · Costes y gasóleo
                </h3>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Coste horas</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(obraSeleccionada.costeHoras)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Gasoil A</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(obraSeleccionada.gasoilA)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Gasoil B</span>
                  <strong className="text-slate-900">
                    {formatearMoneda(obraSeleccionada.gasoilB)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Gasoil total</span>
                  <strong className="text-amber-800">
                    {formatearMoneda(obraSeleccionada.gasoilTotal)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-700 font-medium">Coste total</span>
                  <strong className="text-rose-700">
                    {formatearMoneda(obraSeleccionada.costeTotal)}
                  </strong>
                </div>
              </div>

              <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Apartado C · Simulación
                  </h3>
                  <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                </div>

                <label
                  htmlFor="simObraInput"
                  className="block text-[11px] text-slate-500"
                >
                  Facturación simulada (€)
                </label>
                <input
                  id="simObraInput"
                  type="number"
                  step="50"
                  min="0"
                  value={obraSeleccionada.facturacionSimulada}
                  onChange={(e) =>
                    cambiarSimulacionObra(
                      obraSeleccionada.codObra,
                      Number(e.target.value) || 0
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                />

                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500">Beneficio simulado</span>
                  <strong
                    className={
                      obraSeleccionada.beneficioSimulado >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }
                  >
                    {formatearMoneda(obraSeleccionada.beneficioSimulado)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Margen simulado</span>
                  <strong className="text-indigo-700">
                    {formatearPorcentaje(obraSeleccionada.margenSimulado)}
                  </strong>
                </div>

                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => void guardarSimulacion(obraSeleccionada)}
                  className="w-full mt-1 py-2.5 rounded-2xl bg-sky-100/90 hover:bg-sky-200/80 text-sky-950 font-medium cursor-pointer transition-all"
                >
                  {guardando ? "Guardando..." : "Guardar simulación en ficha"}
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* VISTA 1: GENERAL OBRA POR OBRA (LIMPIA) */
          <section className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Listado general por obra ({obrasFiltradas.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Haz clic en una obra para abrir su ficha completa con apartados y
                  generar su PDF esquemático.
                </p>
              </div>
            </div>

            {cargando ? (
              <div className="py-10 text-center text-slate-400">
                Cargando obras...
              </div>
            ) : obrasFiltradas.length === 0 ? (
              <div className="py-10 text-center text-slate-500">
                No se encontraron obras para mostrar.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {obrasFiltradas.map((o) => (
                  <button
                    key={o.codObra}
                    type="button"
                    onClick={() => setObraAbierta(o.codObra)}
                    className="text-left rounded-3xl border border-slate-200/85 hover:border-indigo-300 bg-gradient-to-br from-white via-white to-slate-50/70 p-4 shadow-2xs hover:shadow-sm transition-all cursor-pointer space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-indigo-700 block">
                          {o.codObra}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">
                          {o.nombreObra}
                        </h3>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {o.cliente}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                          o.beneficioReal >= 0
                            ? "bg-emerald-100/90 text-emerald-900"
                            : "bg-rose-100/90 text-rose-900"
                        }`}
                      >
                        {formatearPorcentaje(o.margenReal)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Base
                        </span>
                        <strong className="text-slate-900">
                          {formatearMoneda(o.facturacionBase)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Costes
                        </span>
                        <strong className="text-rose-700">
                          {formatearMoneda(o.costeTotal)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Beneficio
                        </span>
                        <strong
                          className={
                            o.beneficioReal >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }
                        >
                          {formatearMoneda(o.beneficioReal)}
                        </strong>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {toasts.length > 0 && (
          <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto rounded-2xl px-4 py-3 text-xs flex items-start justify-between gap-3 shadow-lg border backdrop-blur-md ${
                  t.variante === "error"
                    ? "bg-rose-50/95 text-rose-900 border-rose-200"
                    : "bg-emerald-50/95 text-emerald-950 border-emerald-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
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