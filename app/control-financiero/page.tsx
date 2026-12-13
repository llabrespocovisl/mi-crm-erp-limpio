"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  RefreshCw,
  RotateCcw,
  ChevronRight,
  ArrowLeft,
  BarChart3,
  Wallet,
  CalendarClock,
  Receipt,
  BellRing,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const STORAGE_KEY_V15 = "erp_control_financiero_v15";

type VistaPrincipal =
  | "RESUMEN_MENSUAL"
  | "DETALLE_MES"
  | "FIJOS"
  | "COBROS_PAGARES";
type TipoPagoMes = "FIJO" | "FACTURA_PAGO" | "CONFIRMING" | "PRESTAMO";
type MedioCobro = "TRANSFERENCIA" | "PAGARE" | "CONFIRMACION_PAGO";
type FiltroPago = "TODOS" | "PENDIENTE" | "PAGADO";
type FiltroCobro = "TODOS" | "PENDIENTE" | "CONFIRMADO" | "COBRADO";

interface FijoRecurrente {
  id: string;
  concepto: string;
  importe: number;
  diaMes: number;
  mesInicio: string;
  activo: boolean;
}

interface AjusteFijoMes {
  [clave: string]: {
    importe?: number;
    pagado?: boolean;
  };
}

interface PagoProgramado {
  id: string;
  tipo: TipoPagoMes;
  concepto: string;
  referencia: string;
  fechaVencimiento: string;
  importe: number;
  estado: "PENDIENTE" | "PAGADO";
}

interface CobroProgramado {
  id: string;
  cliente: string;
  numFactura: string;
  medio: MedioCobro;
  fechaPrevista: string;
  importe: number;
  estado: "PENDIENTE" | "CONFIRMADO" | "COBRADO";
}

const MESES_BASE = ["2026-11", "2026-12", "2027-01", "2027-02"];

const FIJOS_BASE: FijoRecurrente[] = [
  { id: "f-1", concepto: "Nóminas", importe: 23000, diaMes: 28, mesInicio: "2026-11", activo: true },
  { id: "f-2", concepto: "Hacienda", importe: 0, diaMes: 20, mesInicio: "2026-11", activo: true },
  { id: "f-3", concepto: "Seguridad Social", importe: 0, diaMes: 28, mesInicio: "2026-11", activo: true },
];

const PAGOS_BASE: PagoProgramado[] = [
  { id: "pg-1", tipo: "PRESTAMO", concepto: "Cuota préstamo (1/3)", referencia: "PREST-01", fechaVencimiento: "2026-11-23", importe: 4532, estado: "PAGADO" },
  { id: "pg-2", tipo: "FACTURA_PAGO", concepto: "Aplazamiento / Documentación Hacienda", referencia: "Hac-2026", fechaVencimiento: "2026-12-05", importe: 6244.68, estado: "PENDIENTE" },
  { id: "pg-3", tipo: "CONFIRMING", concepto: "Vencimiento Confirming (1/2)", referencia: "CONF-01", fechaVencimiento: "2026-12-14", importe: 14201.04, estado: "PENDIENTE" },
  { id: "pg-4", tipo: "PRESTAMO", concepto: "Cuota préstamo (2/3)", referencia: "PREST-01", fechaVencimiento: "2026-12-23", importe: 4532, estado: "PENDIENTE" },
  { id: "pg-5", tipo: "CONFIRMING", concepto: "Vencimiento Confirming (2/2)", referencia: "CONF-02", fechaVencimiento: "2026-12-31", importe: 5624, estado: "PENDIENTE" },
  { id: "pg-6", tipo: "PRESTAMO", concepto: "Cuota préstamo (3/3 - última)", referencia: "PREST-01", fechaVencimiento: "2027-01-23", importe: 4532, estado: "PENDIENTE" },
];

const COBROS_BASE: CobroProgramado[] = [
  { id: "cb-1", cliente: "TOMEU BARCELO", numFactura: "FAC-2026-101", medio: "TRANSFERENCIA", fechaPrevista: "2026-11-30", importe: 20000, estado: "COBRADO" },
  { id: "cb-2", cliente: "CANTERA SINEU", numFactura: "FAC-2026-102", medio: "TRANSFERENCIA", fechaPrevista: "2026-11-30", importe: 2190, estado: "COBRADO" },
  { id: "cb-3", cliente: "COLOMETA", numFactura: "FAC-2026-103", medio: "TRANSFERENCIA", fechaPrevista: "2026-12-01", importe: 14017, estado: "COBRADO" },
  { id: "cb-4", cliente: "INGENIATECH", numFactura: "FAC-2026-104", medio: "PAGARE", fechaPrevista: "2026-11-30", importe: 10000, estado: "CONFIRMADO" },
  { id: "cb-5", cliente: "AGRICOLA", numFactura: "FAC-2026-105", medio: "PAGARE", fechaPrevista: "2026-12-22", importe: 16000, estado: "CONFIRMADO" },
  { id: "cb-6", cliente: "KIKE SA MORRUDA", numFactura: "FAC-2026-106", medio: "TRANSFERENCIA", fechaPrevista: "2026-12-10", importe: 15000, estado: "COBRADO" },
  { id: "cb-7", cliente: "COLOMETA", numFactura: "FAC-2026-107", medio: "CONFIRMACION_PAGO", fechaPrevista: "2026-12-31", importe: 7151.1, estado: "CONFIRMADO" },
  { id: "cb-8", cliente: "KIKE SA MORRUDA", numFactura: "FAC-2026-108", medio: "PAGARE", fechaPrevista: "2026-12-12", importe: 15000, estado: "PENDIENTE" },
  { id: "cb-9", cliente: "TOMEU BARCELO", numFactura: "FAC-2026-109", medio: "CONFIRMACION_PAGO", fechaPrevista: "2026-12-31", importe: 13898.83, estado: "PENDIENTE" },
  { id: "cb-10", cliente: "TORO", numFactura: "FAC-2027-001", medio: "PAGARE", fechaPrevista: "2027-01-30", importe: 23000, estado: "PENDIENTE" },
  { id: "cb-11", cliente: "TORO", numFactura: "FAC-2027-002", medio: "PAGARE", fechaPrevista: "2027-02-28", importe: 23000, estado: "PENDIENTE" },
];

function eur(n: number): string {
  return `${Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function etiquetaTipoPago(t: TipoPagoMes): string {
  if (t === "FIJO") return "Gasto fijo";
  if (t === "CONFIRMING") return "Confirming";
  if (t === "PRESTAMO") return "Préstamo";
  return "Factura por pagar";
}

function etiquetaMedioCobro(m: MedioCobro): string {
  if (m === "PAGARE") return "Pagaré";
  if (m === "CONFIRMACION_PAGO") return "Confirmación cobro";
  return "Transferencia";
}

function normalizarFecha(v: unknown, fallback = "2026-12-31"): string {
  if (!v) return fallback;
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

function diasHasta(fechaStr: string): number {
  const hoy = new Date();
  const baseHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const partes = fechaStr.split("-").map(Number);
  if (partes.length !== 3 || partes.some((x) => !Number.isFinite(x))) return 999;
  const target = new Date(partes[0], partes[1] - 1, partes[2]);
  return Math.round((target.getTime() - baseHoy.getTime()) / (1000 * 60 * 60 * 24));
}

function etiquetaAgenda(dias: number): string {
  if (dias < 0) return `Vencido hace ${Math.abs(dias)} d`;
  if (dias === 0) return "Vence HOY";
  if (dias === 1) return "En 1 día";
  return `En ${dias} días`;
}

function leerNumero(row: Record<string, unknown>, claves: string[]): number {
  for (const k of claves) {
    const val = row[k];
    if (val !== null && val !== undefined && val !== "") {
      const n = Number(val);
      if (Number.isFinite(n) && n !== 0) return n;
    }
  }
  for (const k of claves) {
    const val = row[k];
    if (val !== null && val !== undefined && val !== "") {
      const n = Number(val);
      if (Number.isFinite(n)) return n;
    }
  }
  return 0;
}

function mapFactura(row: Record<string, unknown>, i: number): CobroProgramado {
  const est = String(row.estado ?? row.status ?? "").toUpperCase();
  const cobBool = Boolean(row.cobrado ?? row.pagada);
  let estado: "PENDIENTE" | "CONFIRMADO" | "COBRADO" = "PENDIENTE";
  if (cobBool || est.includes("COBR") || est.includes("PAG")) estado = "COBRADO";
  else if (est.includes("CONF")) estado = "CONFIRMADO";

  const medioRaw = String(row.medio ?? row.forma_pago ?? row.tipo_cobro ?? "").toUpperCase();
  let medio: MedioCobro = "TRANSFERENCIA";
  if (medioRaw.includes("PAGAR")) medio = "PAGARE";
  else if (medioRaw.includes("CONF")) medio = "CONFIRMACION_PAGO";

  return {
    id: String(row.id ?? `sb-cb-${i}`),
    numFactura: String(row.num_factura ?? row.numero ?? `FAC-${i + 1}`),
    cliente: String(row.cliente ?? row.cliente_nombre ?? "CLIENTE").toUpperCase(),
    medio,
    fechaPrevista: normalizarFecha(
      row.fecha_prevista ?? row.fecha_vencimiento ?? row.vencimiento ?? row.fecha
    ),
    importe: leerNumero(row, ["importe", "total", "monto", "importe_total"]),
    estado,
  };
}

export default function ControlFinancieroPage() {
  const [vista, setVista] = useState<VistaPrincipal>("RESUMEN_MENSUAL");
  const [mesDetalle, setMesDetalle] = useState<string>("2026-12");

  const [filtroPagoMes, setFiltroPagoMes] = useState<FiltroPago>("TODOS");
  const [filtroCobroMes, setFiltroCobroMes] = useState<FiltroCobro>("TODOS");
  const [filtroCobroGlobal, setFiltroCobroGlobal] = useState<FiltroCobro>("TODOS");
  const [filtroPagoGlobal, setFiltroPagoGlobal] = useState<FiltroPago>("TODOS");

  const [saldoBanco, setSaldoBanco] = useState<number>(26156.66);
  const [fijos, setFijos] = useState<FijoRecurrente[]>(FIJOS_BASE);
  const [ajustesFijos, setAjustesFijos] = useState<AjusteFijoMes>({});
  const [pagos, setPagos] = useState<PagoProgramado[]>(PAGOS_BASE);
  const [cobros, setCobros] = useState<CobroProgramado[]>(COBROS_BASE);
  const [hidratado, setHidratado] = useState<boolean>(false);
  const [sincronizando, setSincronizando] = useState<boolean>(false);

  // Alta / edición de pago o factura por pagar o confirming
  const [pgTipo, setPgTipo] = useState<TipoPagoMes>("FACTURA_PAGO");
  const [pgConcepto, setPgConcepto] = useState<string>("");
  const [pgRef, setPgRef] = useState<string>("");
  const [pgFecha, setPgFecha] = useState<string>("2026-12-20");
  const [pgImporte, setPgImporte] = useState<string>("");

  const [editPgId, setEditPgId] = useState<string | null>(null);
  const [editPgTipo, setEditPgTipo] = useState<TipoPagoMes>("FACTURA_PAGO");
  const [editPgConcepto, setEditPgConcepto] = useState<string>("");
  const [editPgRef, setEditPgRef] = useState<string>("");
  const [editPgFecha, setEditPgFecha] = useState<string>("");
  const [editPgImporte, setEditPgImporte] = useState<string>("");
  const [editPgEstado, setEditPgEstado] = useState<"PENDIENTE" | "PAGADO">("PENDIENTE");

  // Alta / edición de fijo mensual
  const [fConcepto, setFConcepto] = useState<string>("");
  const [fImporte, setFImporte] = useState<string>("");
  const [fDia, setFDia] = useState<string>("25");

  const [editFId, setEditFId] = useState<string | null>(null);
  const [editFConcepto, setEditFConcepto] = useState<string>("");
  const [editFImporte, setEditFImporte] = useState<string>("");
  const [editFDia, setEditFDia] = useState<string>("25");

  // Alta / edición de cobro / pagaré / confirmación de pago
  const [cCliente, setCCliente] = useState<string>("");
  const [cFactura, setCFactura] = useState<string>("");
  const [cMedio, setCMedio] = useState<MedioCobro>("PAGARE");
  const [cFecha, setCFecha] = useState<string>("2026-12-28");
  const [cImporte, setCImporte] = useState<string>("");
  const [cEstado, setCEstado] = useState<"PENDIENTE" | "CONFIRMADO" | "COBRADO">("CONFIRMADO");

  const [editCId, setEditCId] = useState<string | null>(null);
  const [editCCliente, setEditCCliente] = useState<string>("");
  const [editCFactura, setEditCFactura] = useState<string>("");
  const [editCMedio, setEditCMedio] = useState<MedioCobro>("PAGARE");
  const [editCFecha, setEditCFecha] = useState<string>("");
  const [editCImporte, setEditCImporte] = useState<string>("");
  const [editCEstado, setEditCEstado] = useState<"PENDIENTE" | "CONFIRMADO" | "COBRADO">("PENDIENTE");

  const syncSupabase = useCallback(async () => {
    if (!supabase) return;
    setSincronizando(true);
    try {
      for (const t of ["facturas", "cobros"]) {
        const res = await supabase.from(t).select("*").limit(200);
        if (!res.error && Array.isArray(res.data) && res.data.length > 0) {
          const mapeados = res.data.map((r, idx) =>
            mapFactura(r as Record<string, unknown>, idx)
          );
          const suma = mapeados.reduce((a, b) => a + b.importe, 0);
          if (suma > 0) {
            setCobros(mapeados);
          }
          break;
        }
      }
    } catch {
      // Mantiene datos actuales
    } finally {
      setSincronizando(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_V15);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.saldoBanco === "number") setSaldoBanco(p.saldoBanco);
        if (Array.isArray(p.fijos) && p.fijos.length > 0) setFijos(p.fijos);
        if (p.ajustesFijos && typeof p.ajustesFijos === "object") setAjustesFijos(p.ajustesFijos);
        if (Array.isArray(p.pagos) && p.pagos.length > 0) setPagos(p.pagos);
        if (
          Array.isArray(p.cobros) &&
          p.cobros.length > 0 &&
          p.cobros.some((x: CobroProgramado) => Number(x.importe) > 0)
        ) {
          setCobros(p.cobros);
        }
      }
    } catch {
      // Ignora error local
    } finally {
      setHidratado(true);
    }
    void syncSupabase();
  }, [syncSupabase]);

  useEffect(() => {
    if (!hidratado || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY_V15,
        JSON.stringify({ saldoBanco, fijos, ajustesFijos, pagos, cobros })
      );
    } catch {
      // Ignora error local
    }
  }, [hidratado, saldoBanco, fijos, ajustesFijos, pagos, cobros]);

  const agendaAvisos = useMemo(() => {
    const avisosPagos = pagos
      .filter((p) => p.estado !== "PAGADO")
      .map((p) => ({
        id: `av-pg-${p.id}`,
        clase: "PAGO" as const,
        titulo: `${etiquetaTipoPago(p.tipo)}: ${p.concepto}`,
        fecha: p.fechaVencimiento,
        dias: diasHasta(p.fechaVencimiento),
        importe: p.importe,
        mes: p.fechaVencimiento.slice(0, 7),
      }))
      .filter((a) => a.dias <= 7);

    const avisosCobros = cobros
      .filter((c) => c.estado !== "COBRADO")
      .map((c) => ({
        id: `av-cb-${c.id}`,
        clase: "COBRO" as const,
        titulo: `${etiquetaMedioCobro(c.medio)} · ${c.cliente}`,
        fecha: c.fechaPrevista,
        dias: diasHasta(c.fechaPrevista),
        importe: c.importe,
        mes: c.fechaPrevista.slice(0, 7),
      }))
      .filter((a) => a.dias <= 7);

    return [...avisosPagos, ...avisosCobros].sort((a, b) => a.dias - b.dias);
  }, [pagos, cobros]);

  const mesesLista = useMemo(() => {
    const s = new Set<string>(MESES_BASE);
    cobros.forEach((c) => c.fechaPrevista && s.add(c.fechaPrevista.slice(0, 7)));
    pagos.forEach((p) => p.fechaVencimiento && s.add(p.fechaVencimiento.slice(0, 7)));
    fijos.forEach((f) => f.mesInicio && s.add(f.mesInicio));
    return Array.from(s).sort();
  }, [cobros, pagos, fijos]);

  const resumenMensual = useMemo(() => {
    const meses = mesesLista.map((mes) => {
      const fijosMes = fijos
        .filter((f) => f.activo && mes >= f.mesInicio)
        .map((f) => {
          const clave = `${mes}__${f.id}`;
          const aj = ajustesFijos[clave] || {};
          const imp = typeof aj.importe === "number" ? aj.importe : f.importe;
          const pagado = Boolean(aj.pagado);
          return {
            clave,
            id: f.id,
            concepto: f.concepto,
            diaMes: f.diaMes,
            importe: imp,
            pagado,
          };
        });

      const totalFijosPend = fijosMes
        .filter((x) => !x.pagado)
        .reduce((a, b) => a + b.importe, 0);
      const totalFijosPagados = fijosMes
        .filter((x) => x.pagado)
        .reduce((a, b) => a + b.importe, 0);

      const pagosMes = pagos.filter((p) => p.fechaVencimiento.slice(0, 7) === mes);
      const totalPagosPend = pagosMes
        .filter((p) => p.estado !== "PAGADO")
        .reduce((a, b) => a + b.importe, 0);
      const totalPagosPagados = pagosMes
        .filter((p) => p.estado === "PAGADO")
        .reduce((a, b) => a + b.importe, 0);

      const dineroNecesario = Number((totalFijosPend + totalPagosPend).toFixed(2));
      const totalPagadoMes = Number((totalFijosPagados + totalPagosPagados).toFixed(2));

      const cobrosMes = cobros.filter((c) => c.fechaPrevista.slice(0, 7) === mes);
      const cobradoMes = cobrosMes
        .filter((c) => c.estado === "COBRADO")
        .reduce((a, b) => a + b.importe, 0);
      const confirmadoMes = cobrosMes
        .filter((c) => c.estado === "CONFIRMADO")
        .reduce((a, b) => a + b.importe, 0);
      const pendienteCobroMes = cobrosMes
        .filter((c) => c.estado === "PENDIENTE")
        .reduce((a, b) => a + b.importe, 0);

      const totalPorCobrarMes = Number((confirmadoMes + pendienteCobroMes).toFixed(2));
      const netoMes = Number((totalPorCobrarMes - dineroNecesario).toFixed(2));

      return {
        mes,
        fijosMes,
        pagosMes,
        cobrosMes,
        totalFijosPend,
        totalPagosPend,
        dineroNecesario,
        totalPagadoMes,
        cobradoMes,
        confirmadoMes,
        pendienteCobroMes,
        totalPorCobrarMes,
        netoMes,
      };
    });

    let corr = saldoBanco;
    return meses.map((m) => {
      corr = Number((corr + m.netoMes).toFixed(2));
      return { ...m, saldoFinal: corr };
    });
  }, [mesesLista, fijos, ajustesFijos, pagos, cobros, saldoBanco]);

  const maxVolumenMes = useMemo(() => {
    const valores = resumenMensual.flatMap((m) => [
      m.dineroNecesario,
      m.totalPorCobrarMes,
      m.cobradoMes,
    ]);
    return Math.max(1000, ...valores);
  }, [resumenMensual]);

  const mesActualObj = useMemo(
    () => resumenMensual.find((m) => m.mes === mesDetalle) || resumenMensual[0] || null,
    [resumenMensual, mesDetalle]
  );

  function abrirMes(mes: string) {
    setMesDetalle(mes);
    setPgFecha(`${mes}-20`);
    setCFecha(`${mes}-25`);
    setVista("DETALLE_MES");
  }

  function crearPago(e: React.FormEvent) {
    e.preventDefault();
    const imp = Number(pgImporte);
    if (!pgConcepto.trim() || !Number.isFinite(imp) || imp <= 0) return;
    setPagos((prev) => [
      ...prev,
      {
        id: `pg-${Date.now()}`,
        tipo: pgTipo,
        concepto: pgConcepto.trim(),
        referencia: pgRef.trim() || etiquetaTipoPago(pgTipo),
        fechaVencimiento: normalizarFecha(pgFecha, `${mesDetalle}-25`),
        importe: imp,
        estado: "PENDIENTE",
      },
    ]);
    setPgConcepto("");
    setPgRef("");
    setPgImporte("");
  }

  function guardarPago(id: string) {
    const imp = Math.max(0, Number(editPgImporte) || 0);
    setPagos((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              tipo: editPgTipo,
              concepto: editPgConcepto.trim() || p.concepto,
              referencia: editPgRef.trim() || p.referencia,
              fechaVencimiento: normalizarFecha(editPgFecha, p.fechaVencimiento),
              importe: imp,
              estado: editPgEstado,
            }
          : p
      )
    );
    setEditPgId(null);
  }

  function togglePago(id: string) {
    setPagos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const sig = p.estado === "PAGADO" ? "PENDIENTE" : "PAGADO";
        setSaldoBanco((s) =>
          Number((sig === "PAGADO" ? s - p.importe : s + p.importe).toFixed(2))
        );
        return { ...p, estado: sig };
      })
    );
  }

  function crearFijo(e: React.FormEvent) {
    e.preventDefault();
    const imp = Number(fImporte);
    if (!fConcepto.trim() || !Number.isFinite(imp) || imp < 0) return;
    setFijos((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}`,
        concepto: fConcepto.trim(),
        importe: imp,
        diaMes: Math.min(28, Math.max(1, parseInt(fDia || "25", 10) || 25)),
        mesInicio: "2026-11",
        activo: true,
      },
    ]);
    setFConcepto("");
    setFImporte("");
  }

  function guardarFijo(id: string) {
    const imp = Math.max(0, Number(editFImporte) || 0);
    setFijos((prev) =>
      prev.map((f) =>
        f.id === id
          ? {
              ...f,
              concepto: editFConcepto.trim() || f.concepto,
              importe: imp,
              diaMes: Math.min(28, Math.max(1, parseInt(editFDia || "25", 10) || 25)),
            }
          : f
      )
    );
    setEditFId(null);
  }

  function crearCobro(e: React.FormEvent) {
    e.preventDefault();
    const imp = Number(cImporte);
    if (!cCliente.trim() || !Number.isFinite(imp) || imp <= 0) return;
    setCobros((prev) => [
      ...prev,
      {
        id: `cb-${Date.now()}`,
        cliente: cCliente.trim().toUpperCase(),
        numFactura:
          cFactura.trim() || `FAC-${new Date().getFullYear()}-${cobros.length + 1}`,
        medio: cMedio,
        fechaPrevista: normalizarFecha(cFecha, `${mesDetalle}-28`),
        importe: imp,
        estado: cEstado,
      },
    ]);
    setCCliente("");
    setCFactura("");
    setCImporte("");
  }

  function guardarCobro(id: string) {
    const imp = Math.max(0, Number(editCImporte) || 0);
    setCobros((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              cliente: (editCCliente.trim() || c.cliente).toUpperCase(),
              numFactura: editCFactura.trim() || c.numFactura,
              medio: editCMedio,
              fechaPrevista: normalizarFecha(editCFecha, c.fechaPrevista),
              importe: imp,
              estado: editCEstado,
            }
          : c
      )
    );
    setEditCId(null);
  }

  function ciclarEstadoCobro(id: string) {
    setCobros((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        if (c.estado === "PENDIENTE") return { ...c, estado: "CONFIRMADO" };
        if (c.estado === "CONFIRMADO") {
          setSaldoBanco((s) => Number((s + c.importe).toFixed(2)));
          return { ...c, estado: "COBRADO" };
        }
        setSaldoBanco((s) => Number((s - c.importe).toFixed(2)));
        return { ...c, estado: "PENDIENTE" };
      })
    );
  }

  function restaurar() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY_V15);
    }
    setSaldoBanco(26156.66);
    setFijos(FIJOS_BASE);
    setAjustesFijos({});
    setPagos(PAGOS_BASE);
    setCobros(COBROS_BASE);
  }

  const fijosMesFiltrados = useMemo(() => {
    if (!mesActualObj) return [];
    if (filtroPagoMes === "PENDIENTE") return mesActualObj.fijosMes.filter((x) => !x.pagado);
    if (filtroPagoMes === "PAGADO") return mesActualObj.fijosMes.filter((x) => x.pagado);
    return mesActualObj.fijosMes;
  }, [mesActualObj, filtroPagoMes]);

  const pagosMesFiltrados = useMemo(() => {
    if (!mesActualObj) return [];
    if (filtroPagoMes === "PENDIENTE") return mesActualObj.pagosMes.filter((p) => p.estado !== "PAGADO");
    if (filtroPagoMes === "PAGADO") return mesActualObj.pagosMes.filter((p) => p.estado === "PAGADO");
    return mesActualObj.pagosMes;
  }, [mesActualObj, filtroPagoMes]);

  const cobrosMesFiltrados = useMemo(() => {
    if (!mesActualObj) return [];
    if (filtroCobroMes === "TODOS") return mesActualObj.cobrosMes;
    return mesActualObj.cobrosMes.filter((c) => c.estado === filtroCobroMes);
  }, [mesActualObj, filtroCobroMes]);

  const cobrosGlobalesFiltrados = useMemo(() => {
    if (filtroCobroGlobal === "TODOS") return cobros;
    return cobros.filter((c) => c.estado === filtroCobroGlobal);
  }, [cobros, filtroCobroGlobal]);

  const pagosGlobalesFiltrados = useMemo(() => {
    if (filtroPagoGlobal === "TODOS") return pagos;
    return pagos.filter((p) => p.estado === filtroPagoGlobal);
  }, [pagos, filtroPagoGlobal]);

  return (
    <ModuloShell
      titulo="Control financiero"
      descripcion="Modo agenda con avisos, esquema mensual y filtros claros de cobrado, confirmado, pendiente y pagado."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 overflow-x-hidden tabular-nums`}
      >
        {/* CABECERA CON NAVEGACIÓN Y SALDO EN BANCO */}
        <div className="bg-white/95 backdrop-blur rounded-[28px] p-4 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.10)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setVista("RESUMEN_MENSUAL")}
              className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                vista === "RESUMEN_MENSUAL"
                  ? "bg-slate-900 text-white font-medium shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Resumen mensual
            </button>
            <button
              type="button"
              onClick={() => setVista("DETALLE_MES")}
              className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                vista === "DETALLE_MES"
                  ? "bg-slate-900 text-white font-medium shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Mes {mesDetalle}
            </button>
            <button
              type="button"
              onClick={() => setVista("FIJOS")}
              className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                vista === "FIJOS"
                  ? "bg-slate-900 text-white font-medium shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Gastos y pagos ({fijos.length + pagos.length})
            </button>
            <button
              type="button"
              onClick={() => setVista("COBROS_PAGARES")}
              className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                vista === "COBROS_PAGARES"
                  ? "bg-slate-900 text-white font-medium shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Cobros y pagarés ({cobros.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-indigo-50/90 border border-indigo-200/70 px-3 py-1.5 rounded-full">
              <Wallet className="w-3.5 h-3.5 text-indigo-700" />
              <span className="text-[11px] text-indigo-900">Banco:</span>
              <input
                type="number"
                step="0.01"
                value={saldoBanco}
                onChange={(e) => setSaldoBanco(Number(e.target.value) || 0)}
                className="w-24 bg-transparent font-medium text-slate-900 focus:outline-none text-right"
              />
            </div>

            <button
              type="button"
              onClick={() => void syncSupabase()}
              disabled={sincronizando}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${sincronizando ? "animate-spin" : ""}`}
              />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={restaurar}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Base</span>
            </button>
          </div>
        </div>

        {/* MODO AGENDA: AVISOS PRÓXIMOS (7 DÍAS / VENCIDOS) */}
        <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-medium text-slate-900">
                Agenda de avisos · Próximos 7 días y vencimientos
              </h2>
            </div>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
              {agendaAvisos.length} avisos activos
            </span>
          </div>

          {agendaAvisos.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              No hay confirmings, pagos ni cobros pendientes en los próximos 7 días.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {agendaAvisos.map((av) => (
                <div
                  key={av.id}
                  onClick={() => abrirMes(av.mes)}
                  className={`rounded-[20px] p-3 border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                    av.clase === "PAGO"
                      ? "bg-rose-50/60 border-rose-200/80 hover:border-rose-300"
                      : "bg-emerald-50/60 border-emerald-200/80 hover:border-emerald-300"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {av.titulo}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {av.fecha} · <strong>{etiquetaAgenda(av.dias)}</strong>
                    </p>
                  </div>
                  <span
                    className={`font-medium shrink-0 ${
                      av.clase === "PAGO" ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    {av.clase === "PAGO" ? "-" : "+"}
                    {eur(av.importe)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* VISTA 1: ESQUEMA VISUAL MENSUAL */}
        {vista === "RESUMEN_MENSUAL" && (
          <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-medium text-slate-900">
                  Esquema mensual: dinero necesario, cobros por entrar y ya cobrado
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Necesitas pagar
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Por cobrar (pend./conf.)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                  Ya cobrado
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {resumenMensual.map((m) => {
                const pctSalida = Math.min(
                  100,
                  Math.round((m.dineroNecesario / maxVolumenMes) * 100)
                );
                const pctEntrada = Math.min(
                  100,
                  Math.round((m.totalPorCobrarMes / maxVolumenMes) * 100)
                );

                return (
                  <div
                    key={m.mes}
                    onClick={() => abrirMes(m.mes)}
                    className="group rounded-[24px] bg-gradient-to-b from-slate-50/90 to-white border border-slate-200/80 hover:border-indigo-300 p-4 space-y-3 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-900">
                        {m.mes}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                          m.saldoFinal >= 0
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200/70"
                            : "bg-rose-50 text-rose-800 border border-rose-200/70"
                        }`}
                      >
                        Fin: {eur(m.saldoFinal)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-600">Necesitas</span>
                          <span className="font-medium text-rose-700">
                            {eur(m.dineroNecesario)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-rose-100/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-rose-500 transition-all"
                            style={{ width: `${pctSalida}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-600">Por cobrar</span>
                          <span className="font-medium text-emerald-700">
                            {eur(m.totalPorCobrarMes)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-emerald-100/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pctEntrada}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                      <div className="flex justify-between">
                        <span>Confirmado: {eur(m.confirmadoMes)}</span>
                        <span>Pendiente: {eur(m.pendienteCobroMes)}</span>
                      </div>
                      <div className="flex justify-between text-sky-800">
                        <span>Ya cobrado: {eur(m.cobradoMes)}</span>
                        <span>Pagado: {eur(m.totalPagadoMes)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-medium text-indigo-700 pt-0.5">
                      <span>Abrir esquema del mes</span>
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VISTA 2: ESQUEMA DETALLADO DE UN MES CON FILTROS */}
        {vista === "DETALLE_MES" && mesActualObj && (
          <div className="space-y-5 text-xs">
            <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVista("RESUMEN_MENSUAL")}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Resumen mensual</span>
                  </button>
                  <h2 className="text-sm font-medium text-slate-900">
                    Esquema de tesorería · {mesActualObj.mes}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {mesesLista.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => abrirMes(m)}
                      className={`px-3 py-1 rounded-full cursor-pointer ${
                        mesDetalle === m
                          ? "bg-slate-900 text-white font-medium"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="rounded-[22px] bg-gradient-to-br from-rose-50/90 to-white border border-rose-200/70 p-4">
                  <p className="text-[11px] text-rose-800">Dinero necesario (pendiente)</p>
                  <p className="text-base font-medium text-rose-950 mt-0.5">
                    {eur(mesActualObj.dineroNecesario)}
                  </p>
                  <p className="text-[10px] text-rose-700/80 mt-1">
                    Pagado este mes: {eur(mesActualObj.totalPagadoMes)}
                  </p>
                </div>

                <div className="rounded-[22px] bg-gradient-to-br from-emerald-50/90 to-white border border-emerald-200/70 p-4">
                  <p className="text-[11px] text-emerald-800">Por cobrar (pendiente + conf.)</p>
                  <p className="text-base font-medium text-emerald-950 mt-0.5">
                    {eur(mesActualObj.totalPorCobrarMes)}
                  </p>
                  <p className="text-[10px] text-emerald-700/80 mt-1">
                    Conf: {eur(mesActualObj.confirmadoMes)} · Pend: {eur(mesActualObj.pendienteCobroMes)}
                  </p>
                </div>

                <div className="rounded-[22px] bg-gradient-to-br from-sky-50/90 to-white border border-sky-200/70 p-4">
                  <p className="text-[11px] text-sky-900">Ya cobrado en el mes</p>
                  <p className="text-base font-medium text-sky-950 mt-0.5">
                    {eur(mesActualObj.cobradoMes)}
                  </p>
                  <p className="text-[10px] text-sky-800/80 mt-1">
                    Entradas ya ingresadas
                  </p>
                </div>

                <div className="rounded-[22px] bg-gradient-to-br from-indigo-50/90 to-white border border-indigo-200/70 p-4">
                  <p className="text-[11px] text-indigo-900">Saldo estimado fin de mes</p>
                  <p className="text-base font-medium text-slate-900 mt-0.5">
                    {eur(mesActualObj.saldoFinal)}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Neto: {mesActualObj.netoMes >= 0 ? "+" : ""}
                    {eur(mesActualObj.netoMes)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* IZQUIERDA: PAGOS, FACTURAS POR PAGAR, CONFIRMINGS Y FIJOS */}
              <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-rose-600" />
                    <h3 className="text-sm font-medium text-slate-900">
                      Pagos, fijos y confirmings
                    </h3>
                  </div>

                  <div className="inline-flex gap-1 bg-slate-100 p-0.5 rounded-full text-[11px]">
                    {(
                      [
                        ["TODOS", "Todos"],
                        ["PENDIENTE", "Pendiente"],
                        ["PAGADO", "Pagado"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFiltroPagoMes(k)}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          filtroPagoMes === k
                            ? "bg-white text-slate-900 font-medium shadow-2xs"
                            : "text-slate-600"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={crearPago}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-[20px] bg-slate-50/80 p-3 border border-slate-200/60"
                >
                  <select
                    value={pgTipo}
                    onChange={(e) => setPgTipo(e.target.value as TipoPagoMes)}
                    className="px-3 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                  >
                    <option value="FACTURA_PAGO">Factura por pagar</option>
                    <option value="CONFIRMING">Confirming</option>
                    <option value="PRESTAMO">Préstamo</option>
                    <option value="FIJO">Pago fijo</option>
                  </select>
                  <input
                    type="date"
                    value={pgFecha}
                    onChange={(e) => setPgFecha(e.target.value)}
                    className="px-3 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={pgConcepto}
                    onChange={(e) => setPgConcepto(e.target.value)}
                    placeholder="Concepto / proveedor"
                    className="px-3.5 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={pgImporte}
                      onChange={(e) => setPgImporte(e.target.value)}
                      placeholder="Importe €"
                      className="w-full px-3 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-rose-600 hover:bg-rose-700 text-white font-medium px-3 py-2 cursor-pointer shrink-0"
                    >
                      + Pago
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {fijosMesFiltrados.map((fm) => (
                    <div
                      key={fm.clave}
                      className="rounded-[20px] bg-slate-50/70 border border-slate-200/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-medium text-slate-800">
                          {fm.concepto}{" "}
                          <span className="text-[10px] text-indigo-800 bg-indigo-50 border border-indigo-200/60 px-2 py-0.5 rounded-full ml-1">
                            Fijo mensual
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Día {fm.diaMes} de {mesActualObj.mes}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.01"
                          value={fm.importe}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setAjustesFijos((prev) => ({
                              ...prev,
                              [fm.clave]: { ...(prev[fm.clave] || {}), importe: val },
                            }));
                          }}
                          className="w-24 px-2.5 py-1 rounded-full bg-white text-slate-800 border border-slate-200 text-right"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setAjustesFijos((prev) => {
                              const act = prev[fm.clave] || {};
                              const sig = !act.pagado;
                              setSaldoBanco((s) =>
                                Number(
                                  (sig ? s - fm.importe : s + fm.importe).toFixed(2)
                                )
                              );
                              return {
                                ...prev,
                                [fm.clave]: { ...act, pagado: sig },
                              };
                            });
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                            fm.pagado
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {fm.pagado ? "PAGADO" : "PENDIENTE"}
                        </button>
                      </div>
                    </div>
                  ))}

                  {pagosMesFiltrados.map((p) => {
                    const edit = editPgId === p.id;
                    return (
                      <div
                        key={p.id}
                        className="rounded-[20px] bg-slate-50/70 border border-slate-200/60 px-3.5 py-2.5"
                      >
                        {edit ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editPgConcepto}
                              onChange={(e) => setEditPgConcepto(e.target.value)}
                              className="px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                            />
                            <input
                              type="date"
                              value={editPgFecha}
                              onChange={(e) => setEditPgFecha(e.target.value)}
                              className="px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                            />
                            <input
                              type="number"
                              step="0.01"
                              value={editPgImporte}
                              onChange={(e) => setEditPgImporte(e.target.value)}
                              className="px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <select
                                value={editPgEstado}
                                onChange={(e) =>
                                  setEditPgEstado(
                                    e.target.value as "PENDIENTE" | "PAGADO"
                                  )
                                }
                                className="px-2.5 py-1 rounded-full bg-white text-slate-800 border border-slate-200 text-[10px]"
                              >
                                <option value="PENDIENTE">PENDIENTE</option>
                                <option value="PAGADO">PAGADO</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => guardarPago(p.id)}
                                className="p-1.5 rounded-full bg-emerald-600 text-white cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditPgId(null)}
                                className="p-1.5 rounded-full bg-slate-200 text-slate-700 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-medium text-slate-800">
                                {p.concepto}{" "}
                                <span className="text-[10px] text-rose-800 bg-rose-50 border border-rose-200/60 px-2 py-0.5 rounded-full ml-1">
                                  {etiquetaTipoPago(p.tipo)}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Vence: <strong>{p.fechaVencimiento}</strong> · {p.referencia}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-rose-700">
                                -{eur(p.importe)}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePago(p.id)}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                                  p.estado === "PAGADO"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {p.estado}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditPgId(p.id);
                                  setEditPgTipo(p.tipo);
                                  setEditPgConcepto(p.concepto);
                                  setEditPgRef(p.referencia);
                                  setEditPgFecha(p.fechaVencimiento);
                                  setEditPgImporte(String(p.importe));
                                  setEditPgEstado(p.estado);
                                }}
                                className="p-1.5 rounded-full text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPagos((prev) => prev.filter((x) => x.id !== p.id))
                                }
                                className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* DERECHA: PAGARÉS, CONFIRMACIONES DE PAGO Y COBROS PREVISTOS */}
              <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-medium text-slate-900">
                      Pagarés, confirmaciones y cobros
                    </h3>
                  </div>

                  <div className="inline-flex flex-wrap gap-1 bg-slate-100 p-0.5 rounded-full text-[11px]">
                    {(
                      [
                        ["TODOS", "Todos"],
                        ["PENDIENTE", "Pendiente"],
                        ["CONFIRMADO", "Confirmado"],
                        ["COBRADO", "Cobrado"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFiltroCobroMes(k)}
                        className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                          filtroCobroMes === k
                            ? "bg-white text-slate-900 font-medium shadow-2xs"
                            : "text-slate-600"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={crearCobro}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-[20px] bg-slate-50/80 p-3 border border-slate-200/60"
                >
                  <input
                    type="text"
                    value={cCliente}
                    onChange={(e) => setCCliente(e.target.value)}
                    placeholder="Cliente"
                    className="px-3.5 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                  />
                  <select
                    value={cMedio}
                    onChange={(e) => setCMedio(e.target.value as MedioCobro)}
                    className="px-3 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                  >
                    <option value="PAGARE">Pagaré</option>
                    <option value="CONFIRMACION_PAGO">Confirmación pago</option>
                    <option value="TRANSFERENCIA">Transferencia</option>
                  </select>
                  <input
                    type="date"
                    value={cFecha}
                    onChange={(e) => setCFecha(e.target.value)}
                    className="px-3 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={cImporte}
                      onChange={(e) => setCImporte(e.target.value)}
                      placeholder="Importe €"
                      className="w-full px-3 py-2 rounded-full bg-white text-slate-800 border border-slate-200"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-3 py-2 cursor-pointer shrink-0"
                    >
                      + Cobro
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {cobrosMesFiltrados.map((c) => {
                    const edit = editCId === c.id;
                    return (
                      <div
                        key={c.id}
                        className="rounded-[20px] bg-slate-50/70 border border-slate-200/60 px-3.5 py-2.5"
                      >
                        {edit ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editCCliente}
                              onChange={(e) => setEditCCliente(e.target.value)}
                              className="px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                            />
                            <select
                              value={editCMedio}
                              onChange={(e) => setEditCMedio(e.target.value as MedioCobro)}
                              className="px-2.5 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200 text-[11px]"
                            >
                              <option value="PAGARE">Pagaré</option>
                              <option value="CONFIRMACION_PAGO">Confirmación pago</option>
                              <option value="TRANSFERENCIA">Transferencia</option>
                            </select>
                            <input
                              type="date"
                              value={editCFecha}
                              onChange={(e) => setEditCFecha(e.target.value)}
                              className="px-2.5 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                step="0.01"
                                value={editCImporte}
                                onChange={(e) => setEditCImporte(e.target.value)}
                                className="w-24 px-2.5 py-1 rounded-full bg-white text-slate-800 border border-slate-200"
                              />
                              <button
                                type="button"
                                onClick={() => guardarCobro(c.id)}
                                className="p-1.5 rounded-full bg-emerald-600 text-white cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditCId(null)}
                                className="p-1.5 rounded-full bg-slate-200 text-slate-700 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-medium text-slate-800">
                                {c.cliente}{" "}
                                <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full ml-1">
                                  {etiquetaMedioCobro(c.medio)}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {c.numFactura} · Fecha cobro: <strong>{c.fechaPrevista}</strong>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-emerald-700">
                                +{eur(c.importe)}
                              </span>
                              <button
                                type="button"
                                onClick={() => ciclarEstadoCobro(c.id)}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                                  c.estado === "COBRADO"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : c.estado === "CONFIRMADO"
                                    ? "bg-sky-100 text-sky-900"
                                    : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {c.estado}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditCId(c.id);
                                  setEditCCliente(c.cliente);
                                  setEditCFactura(c.numFactura);
                                  setEditCMedio(c.medio);
                                  setEditCFecha(c.fechaPrevista);
                                  setEditCImporte(String(c.importe));
                                  setEditCEstado(c.estado);
                                }}
                                className="p-1.5 rounded-full text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCobros((prev) => prev.filter((x) => x.id !== c.id))
                                }
                                className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VISTA 3: GASTOS FIJOS RECURRENTES Y PAGOS PROGRAMADOS CON FILTROS */}
        {vista === "FIJOS" && (
          <div className="space-y-5 text-xs">
            <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4">
              <h2 className="text-sm font-medium text-slate-900">
                Gastos fijos recurrentes cada mes (nóminas, Hacienda, SS...)
              </h2>

              <form
                onSubmit={crearFijo}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <input
                  type="text"
                  value={fConcepto}
                  onChange={(e) => setFConcepto(e.target.value)}
                  placeholder="Concepto fijo"
                  className="sm:col-span-2 px-3.5 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200"
                />
                <input
                  type="number"
                  step="0.01"
                  value={fImporte}
                  onChange={(e) => setFImporte(e.target.value)}
                  placeholder="Importe mensual €"
                  className="px-3.5 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={fDia}
                    onChange={(e) => setFDia(e.target.value)}
                    className="w-14 px-2 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200 text-center"
                  />
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-3 py-2 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {fijos.map((f) => {
                  const edit = editFId === f.id;
                  return (
                    <div
                      key={f.id}
                      className="rounded-[20px] bg-slate-50/70 border border-slate-200/60 px-4 py-3"
                    >
                      {edit ? (
                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                          <input
                            type="text"
                            value={editFConcepto}
                            onChange={(e) => setEditFConcepto(e.target.value)}
                            className="sm:col-span-2 px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={editFImporte}
                            onChange={(e) => setEditFImporte(e.target.value)}
                            className="px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                          />
                          <input
                            type="number"
                            min="1"
                            max="28"
                            value={editFDia}
                            onChange={(e) => setEditFDia(e.target.value)}
                            className="px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200 text-center"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => guardarFijo(f.id)}
                              className="p-1.5 rounded-full bg-emerald-600 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditFId(null)}
                              className="p-1.5 rounded-full bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-medium text-slate-800">{f.concepto}</p>
                            <p className="text-[11px] text-slate-500">
                              Cada mes · Día {f.diaMes}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-rose-700">
                              -{eur(f.importe)}/mes
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditFId(f.id);
                                setEditFConcepto(f.concepto);
                                setEditFImporte(String(f.importe));
                                setEditFDia(String(f.diaMes));
                              }}
                              className="p-1.5 rounded-full text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setFijos((prev) => prev.filter((x) => x.id !== f.id))
                              }
                              className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* TODOS LOS PAGOS / FACTURAS POR PAGAR / CONFIRMINGS CON FILTRO */}
            <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-medium text-slate-900">
                  Pagos, facturas por pagar y confirmings
                </h2>

                <div className="inline-flex gap-1 bg-slate-100 p-0.5 rounded-full text-[11px]">
                  {(
                    [
                      ["TODOS", "Todos"],
                      ["PENDIENTE", "Pendiente"],
                      ["PAGADO", "Pagado"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFiltroPagoGlobal(k)}
                      className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                        filtroPagoGlobal === k
                          ? "bg-white text-slate-900 font-medium shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {pagosGlobalesFiltrados.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-[20px] bg-slate-50/70 border border-slate-200/60 px-4 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-slate-800">
                        {p.concepto}{" "}
                        <span className="text-[10px] text-rose-800 bg-rose-50 border border-rose-200/60 px-2 py-0.5 rounded-full ml-1">
                          {etiquetaTipoPago(p.tipo)}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Vence: <strong>{p.fechaVencimiento}</strong> · {p.referencia}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-rose-700">
                        -{eur(p.importe)}
                      </span>
                      <button
                        type="button"
                        onClick={() => togglePago(p.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                          p.estado === "PAGADO"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {p.estado}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VISTA 4: TODOS LOS COBROS, PAGARÉS Y CONFIRMACIONES CON FILTROS */}
        {vista === "COBROS_PAGARES" && (
          <div className="bg-white rounded-[28px] p-5 border border-slate-200/70 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.08)] space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-slate-900">
                Cobros, pagarés y confirmaciones de pago
              </h2>

              <div className="inline-flex flex-wrap gap-1 bg-slate-100 p-0.5 rounded-full text-[11px]">
                {(
                  [
                    ["TODOS", "Todos"],
                    ["PENDIENTE", "Pendiente"],
                    ["CONFIRMADO", "Confirmado"],
                    ["COBRADO", "Cobrado"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFiltroCobroGlobal(k)}
                    className={`px-2.5 py-0.5 rounded-full cursor-pointer ${
                      filtroCobroGlobal === k
                        ? "bg-white text-slate-900 font-medium shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={crearCobro}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2"
            >
              <input
                type="text"
                value={cCliente}
                onChange={(e) => setCCliente(e.target.value)}
                placeholder="Cliente"
                className="sm:col-span-2 px-3.5 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200"
              />
              <select
                value={cMedio}
                onChange={(e) => setCMedio(e.target.value as MedioCobro)}
                className="px-3 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200"
              >
                <option value="PAGARE">Pagaré</option>
                <option value="CONFIRMACION_PAGO">Confirmación pago</option>
                <option value="TRANSFERENCIA">Transferencia</option>
              </select>
              <input
                type="date"
                value={cFecha}
                onChange={(e) => setCFecha(e.target.value)}
                className="px-3 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200"
              />
              <input
                type="number"
                step="0.01"
                value={cImporte}
                onChange={(e) => setCImporte(e.target.value)}
                placeholder="Importe €"
                className="px-3 py-2 rounded-full bg-slate-50 text-slate-800 border border-slate-200"
              />
              <button
                type="submit"
                className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-3 py-2 cursor-pointer"
              >
                + Añadir
              </button>
            </form>

            <div className="space-y-2">
              {cobrosGlobalesFiltrados.map((c) => {
                const edit = editCId === c.id;
                return (
                  <div
                    key={c.id}
                    className="rounded-[20px] bg-slate-50/70 border border-slate-200/60 px-4 py-3"
                  >
                    {edit ? (
                      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center">
                        <input
                          type="text"
                          value={editCCliente}
                          onChange={(e) => setEditCCliente(e.target.value)}
                          className="sm:col-span-2 px-3 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                        />
                        <select
                          value={editCMedio}
                          onChange={(e) => setEditCMedio(e.target.value as MedioCobro)}
                          className="px-2.5 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200 text-[11px]"
                        >
                          <option value="PAGARE">Pagaré</option>
                          <option value="CONFIRMACION_PAGO">Confirmación pago</option>
                          <option value="TRANSFERENCIA">Transferencia</option>
                        </select>
                        <input
                          type="date"
                          value={editCFecha}
                          onChange={(e) => setEditCFecha(e.target.value)}
                          className="px-2.5 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={editCImporte}
                          onChange={(e) => setEditCImporte(e.target.value)}
                          className="px-2.5 py-1.5 rounded-full bg-white text-slate-800 border border-slate-200"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => guardarCobro(c.id)}
                            className="p-1.5 rounded-full bg-emerald-600 text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditCId(null)}
                            className="p-1.5 rounded-full bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-slate-800">
                            {c.cliente}{" "}
                            <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full ml-1">
                              {etiquetaMedioCobro(c.medio)}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {c.numFactura} · Fecha cobro: <strong>{c.fechaPrevista}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-emerald-700">
                            +{eur(c.importe)}
                          </span>
                          <button
                            type="button"
                            onClick={() => ciclarEstadoCobro(c.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                              c.estado === "COBRADO"
                                ? "bg-emerald-100 text-emerald-800"
                                : c.estado === "CONFIRMADO"
                                ? "bg-sky-100 text-sky-900"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {c.estado}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditCId(c.id);
                              setEditCCliente(c.cliente);
                              setEditCFactura(c.numFactura);
                              setEditCMedio(c.medio);
                              setEditCFecha(c.fechaPrevista);
                              setEditCImporte(String(c.importe));
                              setEditCEstado(c.estado);
                            }}
                            className="p-1.5 rounded-full text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCobros((prev) => prev.filter((x) => x.id !== c.id))
                            }
                            className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}
