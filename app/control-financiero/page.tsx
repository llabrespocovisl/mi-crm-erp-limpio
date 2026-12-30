"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Calendar as CalendarIcon,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileUp,
  Layers,
  LayoutGrid,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  User,
  Wallet,
  X,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const STORAGE_KEY = "control_financiero_agenda_v4";
const TABLA_CONTROL_FINANCIERO = "control_financiero_estado";
const ID_REGISTRO_FINANCIERO = "principal";
const FECHA_BASE_NEUTRA = "2000-01-01";
const MES_BASE_NEUTRO = "2000-01";

type ModalidadSalida =
  | "FACTURA_PROVEEDOR"
  | "CONFIRMING"
  | "PRESTAMO"
  | "GASTO_VARIOS";
type ModalidadEntrada =
  | "TRANSFERENCIA"
  | "PAGARE"
  | "CONFIRMACION_PAGO";
type EstadoSalida = "PENDIENTE" | "PARCIAL" | "PAGADO" | "APLAZADO";
type EstadoEntrada = "PENDIENTE" | "PARCIAL" | "CONFIRMADO" | "COBRADO";
type TipoEtiqueta = "GENERAL" | "OPERARIO" | "CAMION" | "EMPRESA" | "OBRA";
type ColorPostIt = "AMARILLO" | "AZUL" | "ROSA" | "VERDE";

type PanelEmergente =
  | "NINGUNO"
  | "NUEVO_MOVIMIENTO"
  | "NUEVO_POSTIT"
  | "ESQUEMA_EJECUTIVO"
  | "BUSCAR_CSV";

type SubvistaEsquema = "RESUMEN" | "FIJOS" | "RECURSOS";

interface AdjuntoDoc {
  nombre: string;
  tipoMime: string;
  tamanoKb: number;
  dataUrl: string;
}

interface ClienteBD {
  id: string;
  nombre: string;
}

interface PostItDia {
  id: string;
  fecha: string;
  texto: string;
  color: ColorPostIt;
}

interface FijoRecurrente {
  id: string;
  concepto: string;
  importeBase: number;
  diaMes: number;
  desdeMes: string;
  etiquetaTipo: TipoEtiqueta;
  etiquetaNombre: string;
  activo: boolean;
}

interface AjusteFijoMes {
  [clave: string]: {
    importe?: number;
    importePagado?: number;
    pagado?: boolean;
    diaMes?: number;
  };
}

interface SalidaProgramada {
  id: string;
  modalidad: ModalidadSalida;
  concepto: string;
  referencia: string;
  fecha: string;
  importe: number;
  pagado: number;
  estado: EstadoSalida;
  etiquetaTipo: TipoEtiqueta;
  etiquetaNombre: string;
  adjunto?: AdjuntoDoc;
}

interface EntradaProgramada {
  id: string;
  cliente: string;
  factura: string;
  referencia?: string;
  modalidad: ModalidadEntrada;
  fecha: string;
  importe: number;
  cobrado: number;
  estado: EstadoEntrada;
  etiquetaTipo: TipoEtiqueta;
  etiquetaNombre: string;
  adjunto?: AdjuntoDoc;
}

interface EstadoPersistenteFinanciero {
  saldoBanco: number;
  usarBd: boolean;
  fijos: FijoRecurrente[];
  ajustesFijos: AjusteFijoMes;
  salidas: SalidaProgramada[];
  entradas: EntradaProgramada[];
  postIts: PostItDia[];
}

interface ItemDia {
  id: string;
  tipo: "ENTRADA" | "SALIDA";
  origen: "FIJO" | "PAGO" | "COBRO";
  fecha: string;
  periodo: string;
  codigoOrConcepto: string;
  titulo: string;
  subtitulo: string;
  etiqueta: string;
  etiquetaTipo: TipoEtiqueta;
  etiquetaNombre: string;
  importeTotal: number;
  pendiente: number;
  completado: boolean;
  estadoTexto: string;
  adjunto?: AdjuntoDoc;
  fijoId?: string;
  fijoClave?: string;
  fijoImporte?: number;
  fijoDia?: number;
  pago?: SalidaProgramada;
  cobro?: EntradaProgramada;
}

const NOMBRES_MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const SUGERENCIAS_POSTIT = [
  "Revisar ITV / mantenimiento",
  "Confirmar parte de horas",
  "Llamar para confirmar cobro",
  "Preparar documentación obra",
];

const IMPORTES_RAPIDOS = ["150", "350", "600", "1200", "2500"];

function nombreMesLargo(mesIso: string): string {
  const [y, m] = mesIso.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return mesIso;
  return `${NOMBRES_MESES[m - 1]} ${y}`;
}

function nombreDiaCorto(fechaIso: string): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  if (!y || !m || !d) return fechaIso;
  return `${d} de ${NOMBRES_MESES[m - 1]}`;
}

function etiquetaPeriodo(fechaIso: string): string {
  if (!fechaIso || fechaIso.length < 7) return "—";
  const [y, m, d] = fechaIso.split("-");
  const diaNum = Number(d) || 1;
  const quincena = diaNum <= 15 ? "1.ª Q" : "2.ª Q";
  return `${quincena} · ${m}/${y.slice(2)}`;
}

function obtenerMesCliente(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function obtenerFechaCliente(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function sumarMesesFechaIso(fechaIso: string, meses: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  if (!y || !m || !d || meses === 0) return fechaIso;
  const ultimoDiaDestino = new Date(
    Date.UTC(y, m - 1 + meses + 1, 0)
  ).getUTCDate();
  const diaAjustado = Math.min(d, ultimoDiaDestino);
  const dt = new Date(Date.UTC(y, m - 1 + meses, diaAjustado));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function eur(n: number): string {
  return `${Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function eurCorto(n: number): string {
  return `${Math.round(n || 0).toLocaleString("es-ES")}€`;
}

function etiquetaSalida(m: ModalidadSalida): string {
  if (m === "CONFIRMING") return "Confirming";
  if (m === "PRESTAMO") return "Préstamo";
  if (m === "GASTO_VARIOS") return "Gasto";
  return "Factura";
}

function etiquetaEntrada(m: ModalidadEntrada): string {
  if (m === "PAGARE") return "Pagaré";
  if (m === "CONFIRMACION_PAGO") return "Confirmación";
  return "Transferencia";
}

function estiloPostIt(color: ColorPostIt): string {
  if (color === "AZUL") return "bg-sky-50/90 text-sky-900 border-sky-200/70";
  if (color === "ROSA") return "bg-rose-50/90 text-rose-900 border-rose-200/70";
  if (color === "VERDE")
    return "bg-emerald-50/90 text-emerald-900 border-emerald-200/70";
  return "bg-amber-50/90 text-amber-900 border-amber-200/70";
}

function pillEstadoFino(estado: string): string {
  if (estado === "COBRADO" || estado === "PAGADO") {
    return "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80";
  }
  if (estado === "CONFIRMADO") {
    return "bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200/80";
  }
  if (estado === "APLAZADO") {
    return "bg-stone-100 hover:bg-stone-200/70 text-stone-700 border border-stone-200/80";
  }
  if (estado === "PARCIAL") {
    return "bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/80";
  }
  return "bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80";
}

function fechaValida(v: unknown, def: string): string {
  if (!v) return def;
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : def;
}

function diasEntre(fIso: string, refIso: string): number {
  const a = fIso.split("-").map(Number);
  const b = refIso.split("-").map(Number);
  if (a.length !== 3 || b.length !== 3) return 999;
  return Math.round(
    (Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86400000
  );
}

function pendienteEntrada(c: {
  importe: number;
  cobrado?: number;
  estado: EstadoEntrada;
}): number {
  if (c.estado === "COBRADO") return 0;
  const cub = Math.min(c.importe, Math.max(0, Number(c.cobrado) || 0));
  return Number(Math.max(0, c.importe - cub).toFixed(2));
}

function pendienteSalida(p: {
  importe: number;
  pagado?: number;
  estado: EstadoSalida;
}): number {
  if (p.estado === "PAGADO") return 0;
  const cub = Math.min(p.importe, Math.max(0, Number(p.pagado) || 0));
  return Number(Math.max(0, p.importe - cub).toFixed(2));
}

function numDeFila(row: Record<string, unknown>, claves: string[]): number {
  for (const k of claves) {
    const v = row[k];
    if (v !== null && v !== undefined && v !== "") {
      const n = Number(v);
      if (Number.isFinite(n) && n !== 0) return n;
    }
  }
  return 0;
}

function mapEntradaBD(
  row: Record<string, unknown>,
  i: number,
  hoy: string
): EntradaProgramada {
  const estRaw = String(row.estado ?? row.status ?? "").toUpperCase();
  const cobBool = Boolean(row.cobrado ?? row.pagada);
  const importe = numDeFila(row, ["importe", "total", "monto", "importe_total"]);
  const cobPrev = numDeFila(row, [
    "importe_cobrado",
    "cobrado_importe",
    "pagado_importe",
  ]);
  const cliente = String(
    row.cliente ?? row.cliente_nombre ?? row.nombre_cliente ?? "CLIENTE"
  ).toUpperCase();

  let estado: EstadoEntrada = "PENDIENTE";
  if (cobBool || estRaw.includes("COBR") || estRaw.includes("PAG")) {
    estado = "COBRADO";
  } else if (estRaw.includes("PARC")) {
    estado = "PARCIAL";
  } else if (estRaw.includes("CONF")) {
    estado = "CONFIRMADO";
  }

  return {
    id: String(row.id ?? `bd-en-${i}`),
    factura: String(row.num_factura ?? row.numero ?? `FAC-${i + 1}`),
    cliente,
    referencia: String(row.referencia ?? row.ref_pagare ?? ""),
    modalidad: "TRANSFERENCIA",
    fecha: fechaValida(
      row.fecha_prevista ?? row.fecha_vencimiento ?? row.vencimiento ?? row.fecha,
      hoy
    ),
    importe,
    cobrado: estado === "COBRADO" ? importe : cobPrev,
    estado,
    etiquetaTipo: "EMPRESA",
    etiquetaNombre: cliente,
  };
}

function parsearEstadoFinanciero(
  rawObj: unknown
): Partial<EstadoPersistenteFinanciero> | null {
  if (!rawObj || typeof rawObj !== "object") return null;
  const obj = rawObj as Record<string, unknown>;
  const payload =
    obj.datos && typeof obj.datos === "object"
      ? (obj.datos as Record<string, unknown>)
      : obj;

  return {
    saldoBanco:
      typeof payload.saldoBanco === "number"
        ? payload.saldoBanco
        : typeof obj.saldo_banco === "number"
        ? obj.saldo_banco
        : undefined,
    usarBd: typeof payload.usarBd === "boolean" ? payload.usarBd : undefined,
    fijos: Array.isArray(payload.fijos)
      ? (payload.fijos as FijoRecurrente[])
      : undefined,
    ajustesFijos:
      payload.ajustesFijos && typeof payload.ajustesFijos === "object"
        ? (payload.ajustesFijos as AjusteFijoMes)
        : undefined,
    salidas: Array.isArray(payload.salidas)
      ? (payload.salidas as SalidaProgramada[])
      : undefined,
    entradas: Array.isArray(payload.entradas)
      ? (payload.entradas as EntradaProgramada[])
      : undefined,
    postIts: Array.isArray(payload.postIts)
      ? (payload.postIts as PostItDia[])
      : undefined,
  };
}

function leerDoc(file: File): Promise<AdjuntoDoc> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        nombre: file.name,
        tipoMime: file.type || "application/octet-stream",
        tamanoKb: Math.max(1, Math.round(file.size / 1024)),
        dataUrl: String(reader.result || ""),
      });
    reader.onerror = () => reject(reader.error || new Error("Error archivo"));
    reader.readAsDataURL(file);
  });
}

function descargarAdjunto(doc: AdjuntoDoc) {
  if (!doc.dataUrl) return;
  const a = document.createElement("a");
  a.href = doc.dataUrl;
  a.download = doc.nombre;
  a.click();
}

function exportarCsv(nombre: string, filas: string[][]) {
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

function celdasCalendarioMes(mesIso: string): Array<{
  fechaIso: string;
  diaNum: number;
  enMes: boolean;
}> {
  const [yStr, mStr] = mesIso.split("-");
  const year = Number(yStr) || 2000;
  const monthIdx = (Number(mStr) || 1) - 1;

  const primerDia = new Date(Date.UTC(year, monthIdx, 1));
  const diaSemanaLun0 = (primerDia.getUTCDay() + 6) % 7;
  const diasEnMes = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const diasMesAnterior = new Date(Date.UTC(year, monthIdx, 0)).getUTCDate();

  const celdas: Array<{ fechaIso: string; diaNum: number; enMes: boolean }> = [];

  for (let i = diaSemanaLun0 - 1; i >= 0; i--) {
    const d = diasMesAnterior - i;
    const prevDate = new Date(Date.UTC(year, monthIdx - 1, d));
    celdas.push({
      fechaIso: `${prevDate.getUTCFullYear()}-${String(
        prevDate.getUTCMonth() + 1
      ).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      diaNum: d,
      enMes: false,
    });
  }

  for (let d = 1; d <= diasEnMes; d++) {
    celdas.push({
      fechaIso: `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`,
      diaNum: d,
      enMes: true,
    });
  }

  let siguienteDia = 1;
  while (celdas.length % 7 !== 0) {
    const nextDate = new Date(Date.UTC(year, monthIdx + 1, siguienteDia));
    celdas.push({
      fechaIso: `${nextDate.getUTCFullYear()}-${String(
        nextDate.getUTCMonth() + 1
      ).padStart(2, "0")}-${String(siguienteDia).padStart(2, "0")}`,
      diaNum: siguienteDia,
      enMes: false,
    });
    siguienteDia++;
  }

  return celdas;
}

export default function ControlFinancieroPage() {
  const [fechaHoy, setFechaHoy] = useState<string>(FECHA_BASE_NEUTRA);
  const [mesActual, setMesActual] = useState<string>(MES_BASE_NEUTRO);
  const [diaSeleccionado, setDiaSeleccionado] =
    useState<string>(FECHA_BASE_NEUTRA);

  const [modoMultiseleccion, setModoMultiseleccion] = useState<boolean>(false);
  const [diasSeleccionados, setDiasSeleccionados] = useState<string[]>([]);
  const [lotePostItTexto, setLotePostItTexto] = useState<string>("");

  const [panel, setPanel] = useState<PanelEmergente>("NINGUNO");
  const [subvistaEsquema, setSubvistaEsquema] =
    useState<SubvistaEsquema>("RESUMEN");

  const [saldoBanco, setSaldoBanco] = useState<number>(0);
  const [fijos, setFijos] = useState<FijoRecurrente[]>([]);
  const [ajustesFijos, setAjustesFijos] = useState<AjusteFijoMes>({});
  const [salidas, setSalidas] = useState<SalidaProgramada[]>([]);
  const [entradas, setEntradas] = useState<EntradaProgramada[]>([]);
  const [postIts, setPostIts] = useState<PostItDia[]>([]);

  const [usarBd, setUsarBd] = useState<boolean>(true);
  const [clientesBd, setClientesBd] = useState<ClienteBD[]>([]);
  const [sincronizando, setSincronizando] = useState<boolean>(false);
  const [hidratado, setHidratado] = useState<boolean>(false);
  const [alerta, setAlerta] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState<string>("");
  const [soloPendientes, setSoloPendientes] = useState<boolean>(false);
  const [filtroEtiquetaTipo, setFiltroEtiquetaTipo] = useState<
    TipoEtiqueta | "TODAS"
  >("TODAS");

  const [cobrosDesde, setCobrosDesde] = useState<string>("");
  const [cobrosHasta, setCobrosHasta] = useState<string>("");
  const [pagosDesde, setPagosDesde] = useState<string>("");
  const [pagosHasta, setPagosHasta] = useState<string>("");

  const [tipoAlta, setTipoAlta] = useState<"ENTRADA" | "SALIDA" | "FIJO">(
    "SALIDA"
  );
  const [altaFecha, setAltaFecha] = useState<string>(FECHA_BASE_NEUTRA);
  const [altaDiaFijoMes, setAltaDiaFijoMes] = useState<number>(25);
  const [altaCliente, setAltaCliente] = useState<string>("");
  const [altaFactura, setAltaFactura] = useState<string>("");
  const [altaConcepto, setAltaConcepto] = useState<string>("");
  const [altaReferencia, setAltaReferencia] = useState<string>("");
  const [altaPlazoTexto, setAltaPlazoTexto] = useState<string>("");
  const [altaMesesRepetir, setAltaMesesRepetir] = useState<number>(1);
  const [altaModEntrada, setAltaModEntrada] =
    useState<ModalidadEntrada>("TRANSFERENCIA");
  const [altaModSalida, setAltaModSalida] =
    useState<ModalidadSalida>("FACTURA_PROVEEDOR");
  const [altaImporte, setAltaImporte] = useState<string>("");
  const [altaCubierto, setAltaCubierto] = useState<string>("");
  const [altaEstadoEntrada, setAltaEstadoEntrada] =
    useState<EstadoEntrada>("PENDIENTE");
  const [altaEstadoSalida, setAltaEstadoSalida] =
    useState<EstadoSalida>("PENDIENTE");
  const [altaEtiquetaTipo, setAltaEtiquetaTipo] =
    useState<TipoEtiqueta>("GENERAL");
  const [altaEtiquetaNombre, setAltaEtiquetaNombre] = useState<string>("");
  const [altaAdjunto, setAltaAdjunto] = useState<AdjuntoDoc | undefined>(
    undefined
  );

  const [postItTexto, setPostItTexto] = useState<string>("");
  const [postItColor, setPostItColor] = useState<ColorPostIt>("AMARILLO");
  const [postItFecha, setPostItFecha] = useState<string>(FECHA_BASE_NEUTRA);

  const [parcialTarget, setParcialTarget] = useState<string | null>(null);
  const [parcialMonto, setParcialMonto] = useState<string>("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState<string>("");
  const [editFecha, setEditFecha] = useState<string>("");
  const [editTotal, setEditTotal] = useState<string>("");
  const [editCubierto, setEditCubierto] = useState<string>("0");
  const [editDiaFijo, setEditDiaFijo] = useState<string>("25");
  const [editEtiquetaNombre, setEditEtiquetaNombre] = useState<string>("");

  const [editFijoBaseId, setEditFijoBaseId] = useState<string | null>(null);
  const [editFijoConcepto, setEditFijoConcepto] = useState<string>("");
  const [editFijoImporte, setEditFijoImporte] = useState<string>("");
  const [editFijoDia, setEditFijoDia] = useState<string>("25");
  const [editFijoEtiqueta, setEditFijoEtiqueta] = useState<string>("");

  const catalogoClientes = useMemo(() => {
    const mapCli = new Map<string, string>();
    clientesBd.forEach((c) => {
      const n = c.nombre.trim().toUpperCase();
      if (n) mapCli.set(n, n);
    });
    entradas.forEach((e) => {
      const n = e.cliente.trim().toUpperCase();
      if (n) mapCli.set(n, n);
    });
    return Array.from(mapCli.values()).sort();
  }, [clientesBd, entradas]);

  const aplicarEstadoCargado = useCallback(
    (parsed: Partial<EstadoPersistenteFinanciero> | null) => {
      if (!parsed) return;
      if (typeof parsed.saldoBanco === "number")
        setSaldoBanco(parsed.saldoBanco);
      if (typeof parsed.usarBd === "boolean") setUsarBd(parsed.usarBd);
      if (Array.isArray(parsed.fijos)) setFijos(parsed.fijos);
      if (parsed.ajustesFijos && typeof parsed.ajustesFijos === "object")
        setAjustesFijos(parsed.ajustesFijos);
      if (Array.isArray(parsed.salidas)) setSalidas(parsed.salidas);
      if (Array.isArray(parsed.entradas)) setEntradas(parsed.entradas);
      if (Array.isArray(parsed.postIts)) setPostIts(parsed.postIts);
    },
    []
  );

  const cargarEstadoDesdeSupabase = useCallback(async (): Promise<boolean> => {
    if (!supabase) return false;
    try {
      const { data, error } = await supabase
        .from(TABLA_CONTROL_FINANCIERO)
        .select("id, datos, saldo_banco, actualizado_en")
        .eq("id", ID_REGISTRO_FINANCIERO)
        .maybeSingle();

      if (error || !data) return false;
      const parsed = parsearEstadoFinanciero(data);
      if (!parsed) return false;
      aplicarEstadoCargado(parsed);
      return true;
    } catch {
      return false;
    }
  }, [aplicarEstadoCargado]);

  const guardarEstadoEnSupabase = useCallback(
    async (estado: EstadoPersistenteFinanciero) => {
      if (!supabase) return;
      try {
        await supabase.from(TABLA_CONTROL_FINANCIERO).upsert(
          {
            id: ID_REGISTRO_FINANCIERO,
            saldo_banco: estado.saldoBanco,
            datos: estado,
            actualizado_en: new Date().toISOString(),
          },
          { onConflict: "id" }
        );
      } catch {
        // Mantiene caché local sin interrumpir al usuario
      }
    },
    []
  );

  const sincronizarBd = useCallback(
    async (refHoy = fechaHoy) => {
      if (!supabase) return;
      setSincronizando(true);
      try {
        const resCli = await supabase.from("clientes").select("*").limit(300);
        if (
          !resCli.error &&
          Array.isArray(resCli.data) &&
          resCli.data.length > 0
        ) {
          const list = resCli.data
            .map((r, idx) => {
              const row = r as Record<string, unknown>;
              const nombre = String(
                row.nombre ?? row.razon_social ?? row.cliente ?? row.name ?? ""
              ).trim();
              return nombre
                ? { id: String(row.id ?? `c-${idx}`), nombre }
                : null;
            })
            .filter((x): x is ClienteBD => Boolean(x));
          if (list.length > 0) setClientesBd(list);
        }

        for (const tabla of ["facturas", "cobros"]) {
          const res = await supabase.from(tabla).select("*").limit(300);
          if (!res.error && Array.isArray(res.data) && res.data.length > 0) {
            setEntradas(
              res.data.map((r, i) =>
                mapEntradaBD(r as Record<string, unknown>, i, refHoy)
              )
            );
            break;
          }
        }
      } catch {
        // Conserva local
      } finally {
        setSincronizando(false);
      }
    },
    [fechaHoy]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hoy = obtenerFechaCliente();
    const mesHoy = obtenerMesCliente();
    setFechaHoy(hoy);
    setMesActual(mesHoy);
    setDiaSeleccionado(hoy);
    setAltaFecha(hoy);
    setPostItFecha(hoy);

    let cargadaDesdeLocal = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        aplicarEstadoCargado(parsearEstadoFinanciero(JSON.parse(raw)));
        cargadaDesdeLocal = true;
      }
    } catch {
      // Ignora
    }

    void (async () => {
      const okBd = await cargarEstadoDesdeSupabase();
      if (!okBd && !cargadaDesdeLocal) {
        // Sin datos previos en BD ni local
      }
      setHidratado(true);
      await sincronizarBd(hoy);
    })();
  }, [aplicarEstadoCargado, cargarEstadoDesdeSupabase, sincronizarBd]);

  useEffect(() => {
    if (!hidratado || typeof window === "undefined") return;
    const estadoActual: EstadoPersistenteFinanciero = {
      saldoBanco,
      usarBd,
      fijos,
      ajustesFijos,
      salidas,
      entradas,
      postIts,
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(estadoActual));
    } catch {
      setAlerta("Archivo demasiado grande para guardarlo en local.");
    }

    void guardarEstadoEnSupabase(estadoActual);
  }, [
    hidratado,
    saldoBanco,
    usarBd,
    fijos,
    ajustesFijos,
    salidas,
    entradas,
    postIts,
    guardarEstadoEnSupabase,
  ]);

  const mesesDisponibles = useMemo(() => {
    const s = new Set<string>([mesActual]);
    entradas.forEach((e) => e.fecha && s.add(e.fecha.slice(0, 7)));
    salidas.forEach((p) => p.fecha && s.add(p.fecha.slice(0, 7)));
    fijos.forEach((f) => f.desdeMes && s.add(f.desdeMes));
    return Array.from(s).sort();
  }, [entradas, salidas, fijos, mesActual]);

  const proyeccionMeses = useMemo(() => {
    const base = mesesDisponibles.map((mes) => {
      const fijosMes = fijos
        .filter((f) => f.activo && mes >= f.desdeMes)
        .map((f) => {
          const clave = `${mes}__${f.id}`;
          const aj = ajustesFijos[clave] || {};
          const imp =
            typeof aj.importe === "number" ? aj.importe : f.importeBase;
          const diaMes =
            typeof aj.diaMes === "number"
              ? Math.min(28, Math.max(1, aj.diaMes))
              : f.diaMes;
          const pag = Boolean(aj.pagado);
          const cub = pag ? imp : Math.min(imp, Number(aj.importePagado) || 0);
          return {
            clave,
            id: f.id,
            concepto: f.concepto,
            diaMes,
            importe: imp,
            cubierto: cub,
            pagado: pag,
            etiquetaTipo: f.etiquetaTipo || "GENERAL",
            etiquetaNombre: f.etiquetaNombre || "",
          };
        });

      const salidasMes = salidas.filter((s) => s.fecha.slice(0, 7) === mes);
      const entradasMes = entradas.filter((e) => e.fecha.slice(0, 7) === mes);

      const porPagar = Number(
        (
          fijosMes
            .filter((x) => !x.pagado)
            .reduce((a, b) => a + Math.max(0, b.importe - b.cubierto), 0) +
          salidasMes
            .filter((s) => s.estado !== "PAGADO")
            .reduce((a, b) => a + pendienteSalida(b), 0)
        ).toFixed(2)
      );

      const porCobrar = Number(
        entradasMes
          .filter((e) => e.estado !== "COBRADO")
          .reduce((a, b) => a + pendienteEntrada(b), 0)
          .toFixed(2)
      );

      return {
        mes,
        fijosMes,
        salidasMes,
        entradasMes,
        porPagar,
        porCobrar,
        netoMes: Number((porCobrar - porPagar).toFixed(2)),
      };
    });

    let corr = saldoBanco;
    return base.map((m) => {
      corr = Number((corr + m.netoMes).toFixed(2));
      return { ...m, cierre: corr };
    });
  }, [mesesDisponibles, fijos, ajustesFijos, salidas, entradas, saldoBanco]);

  const todosLosEventos = useMemo<ItemDia[]>(() => {
    const arr: ItemDia[] = [];

    proyeccionMeses.forEach((m) => {
      m.fijosMes.forEach((fm) => {
        const dia = String(Math.min(28, Math.max(1, fm.diaMes))).padStart(2, "0");
        const fecha = `${m.mes}-${dia}`;
        arr.push({
          id: `f-${fm.clave}`,
          tipo: "SALIDA",
          origen: "FIJO",
          fecha,
          periodo: etiquetaPeriodo(fecha),
          codigoOrConcepto: "Fijo mensual",
          titulo: fm.concepto,
          subtitulo: `Fijo mensual · día ${fm.diaMes}`,
          etiqueta: "Fijo",
          etiquetaTipo: fm.etiquetaTipo,
          etiquetaNombre: fm.etiquetaNombre,
          importeTotal: fm.importe,
          pendiente: fm.pagado ? 0 : Math.max(0, fm.importe - fm.cubierto),
          completado: fm.pagado,
          estadoTexto: fm.pagado ? "PAGADO" : "PENDIENTE",
          fijoId: fm.id,
          fijoClave: fm.clave,
          fijoImporte: fm.importe,
          fijoDia: fm.diaMes,
        });
      });
    });

    salidas.forEach((s) => {
      arr.push({
        id: `s-${s.id}`,
        tipo: "SALIDA",
        origen: "PAGO",
        fecha: s.fecha,
        periodo: etiquetaPeriodo(s.fecha),
        codigoOrConcepto: etiquetaSalida(s.modalidad),
        titulo: s.concepto,
        subtitulo: s.referencia
          ? `Ref: ${s.referencia}`
          : etiquetaSalida(s.modalidad),
        etiqueta: etiquetaSalida(s.modalidad),
        etiquetaTipo: s.etiquetaTipo || "GENERAL",
        etiquetaNombre: s.etiquetaNombre || "",
        importeTotal: s.importe,
        pendiente: pendienteSalida(s),
        completado: s.estado === "PAGADO",
        estadoTexto: s.estado,
        adjunto: s.adjunto,
        pago: s,
      });
    });

    entradas.forEach((e) => {
      arr.push({
        id: `e-${e.id}`,
        tipo: "ENTRADA",
        origen: "COBRO",
        fecha: e.fecha,
        periodo: etiquetaPeriodo(e.fecha),
        codigoOrConcepto: e.factura,
        titulo: e.cliente,
        subtitulo: e.referencia ? `${e.factura} · ${e.referencia}` : e.factura,
        etiqueta: etiquetaEntrada(e.modalidad),
        etiquetaTipo: e.etiquetaTipo || "EMPRESA",
        etiquetaNombre: e.etiquetaNombre || e.cliente,
        importeTotal: e.importe,
        pendiente: pendienteEntrada(e),
        completado: e.estado === "COBRADO",
        estadoTexto: e.estado,
        adjunto: e.adjunto,
        cobro: e,
      });
    });

    return arr.sort((a, b) => a.fecha.localeCompare(b.fecha));
  }, [proyeccionMeses, salidas, entradas]);

  const mapaPorFecha = useMemo(() => {
    const map = new Map<string, ItemDia[]>();
    todosLosEventos.forEach((ev) => {
      const prev = map.get(ev.fecha) || [];
      prev.push(ev);
      map.set(ev.fecha, prev);
    });
    return map;
  }, [todosLosEventos]);

  const mapaPostItsPorFecha = useMemo(() => {
    const map = new Map<string, PostItDia[]>();
    postIts.forEach((n) => {
      const prev = map.get(n.fecha) || [];
      prev.push(n);
      map.set(n.fecha, prev);
    });
    return map;
  }, [postIts]);

  const celdasCalendario = useMemo(
    () => celdasCalendarioMes(mesActual),
    [mesActual]
  );

  const mapaSaldoDia = useMemo(() => {
    const map = new Map<string, number>();
    const fechasOrdenadas = Array.from(
      new Set([
        ...celdasCalendario.map((c) => c.fechaIso),
        ...todosLosEventos.map((ev) => ev.fecha),
      ])
    ).sort();

    let acumulado = saldoBanco;
    fechasOrdenadas.forEach((f) => {
      const evs = mapaPorFecha.get(f) || [];
      evs
        .filter((ev) => !ev.completado && ev.tipo === "ENTRADA")
        .forEach((ev) => {
          acumulado = Number((acumulado + ev.pendiente).toFixed(2));
        });
      evs
        .filter((ev) => !ev.completado && ev.tipo === "SALIDA")
        .forEach((ev) => {
          acumulado = Number((acumulado - ev.pendiente).toFixed(2));
        });
      map.set(f, acumulado);
    });
    return map;
  }, [celdasCalendario, todosLosEventos, mapaPorFecha, saldoBanco]);

  const itemsDiaSeleccionado = useMemo(
    () => mapaPorFecha.get(diaSeleccionado) || [],
    [mapaPorFecha, diaSeleccionado]
  );

  const postItsDiaSeleccionado = useMemo(
    () => mapaPostItsPorFecha.get(diaSeleccionado) || [],
    [mapaPostItsPorFecha, diaSeleccionado]
  );

  const avisosPagos = useMemo(
    () =>
      todosLosEventos.filter(
        (ev) =>
          !ev.completado &&
          ev.tipo === "SALIDA" &&
          diasEntre(ev.fecha, fechaHoy) <= 7
      ),
    [todosLosEventos, fechaHoy]
  );

  const avisosCobros = useMemo(
    () =>
      todosLosEventos.filter(
        (ev) =>
          !ev.completado &&
          ev.tipo === "ENTRADA" &&
          diasEntre(ev.fecha, fechaHoy) <= 7
      ),
    [todosLosEventos, fechaHoy]
  );

  const cobrosPrevistosTotal = useMemo(
    () =>
      Number(
        entradas
          .filter((e) => e.estado !== "COBRADO")
          .reduce((a, b) => a + pendienteEntrada(b), 0)
          .toFixed(2)
      ),
    [entradas]
  );

  const pagosComprometidosTotal = useMemo(
    () =>
      Number(
        todosLosEventos
          .filter((ev) => !ev.completado && ev.tipo === "SALIDA")
          .reduce((a, b) => a + b.pendiente, 0)
          .toFixed(2)
      ),
    [todosLosEventos]
  );

  const saldoProyectadoTotal = useMemo(
    () =>
      Number(
        (saldoBanco + cobrosPrevistosTotal - pagosComprometidosTotal).toFixed(2)
      ),
    [saldoBanco, cobrosPrevistosTotal, pagosComprometidosTotal]
  );

  const cobrosTablaFiltrados = useMemo(() => {
    return todosLosEventos.filter((ev) => {
      if (ev.tipo !== "ENTRADA") return false;
      if (soloPendientes && ev.completado) return false;
      if (
        filtroEtiquetaTipo !== "TODAS" &&
        ev.etiquetaTipo !== filtroEtiquetaTipo
      )
        return false;
      if (cobrosDesde && ev.fecha < cobrosDesde) return false;
      if (cobrosHasta && ev.fecha > cobrosHasta) return false;
      if (!busqueda.trim()) return true;
      const q = busqueda.toLowerCase();
      return (
        ev.titulo.toLowerCase().includes(q) ||
        ev.subtitulo.toLowerCase().includes(q) ||
        ev.etiquetaNombre.toLowerCase().includes(q) ||
        ev.fecha.includes(q)
      );
    });
  }, [
    todosLosEventos,
    soloPendientes,
    filtroEtiquetaTipo,
    cobrosDesde,
    cobrosHasta,
    busqueda,
  ]);

  const pagosTablaFiltrados = useMemo(() => {
    return todosLosEventos.filter((ev) => {
      if (ev.tipo !== "SALIDA") return false;
      if (soloPendientes && ev.completado) return false;
      if (
        filtroEtiquetaTipo !== "TODAS" &&
        ev.etiquetaTipo !== filtroEtiquetaTipo
      )
        return false;
      if (pagosDesde && ev.fecha < pagosDesde) return false;
      if (pagosHasta && ev.fecha > pagosHasta) return false;
      if (!busqueda.trim()) return true;
      const q = busqueda.toLowerCase();
      return (
        ev.titulo.toLowerCase().includes(q) ||
        ev.subtitulo.toLowerCase().includes(q) ||
        ev.etiquetaNombre.toLowerCase().includes(q) ||
        ev.fecha.includes(q)
      );
    });
  }, [
    todosLosEventos,
    soloPendientes,
    filtroEtiquetaTipo,
    pagosDesde,
    pagosHasta,
    busqueda,
  ]);

  const totalCobrosRango = useMemo(
    () =>
      Number(
        cobrosTablaFiltrados
          .reduce((a, b) => a + b.importeTotal, 0)
          .toFixed(2)
      ),
    [cobrosTablaFiltrados]
  );

  const totalPagosRango = useMemo(
    () =>
      Number(
        pagosTablaFiltrados
          .reduce((a, b) => a + b.importeTotal, 0)
          .toFixed(2)
      ),
    [pagosTablaFiltrados]
  );

  const pagosConAcumulado = useMemo(() => {
    let acum = 0;
    return pagosTablaFiltrados.map((ev) => {
      if (!ev.completado) {
        acum = Number((acum + ev.pendiente).toFixed(2));
      }
      return { item: ev, pendienteAcumulado: acum };
    });
  }, [pagosTablaFiltrados]);

  const resumenPorEtiqueta = useMemo(() => {
    const map = new Map<
      string,
      {
        clave: string;
        tipo: TipoEtiqueta;
        nombre: string;
        gastos: number;
        cobros: number;
        movimientos: number;
      }
    >();

    todosLosEventos.forEach((ev) => {
      const nombre = (ev.etiquetaNombre || ev.titulo).trim().toUpperCase();
      if (!nombre) return;
      const tipo = ev.etiquetaTipo || "GENERAL";
      const clave = `${tipo}__${nombre}`;
      const actual = map.get(clave) || {
        clave,
        tipo,
        nombre,
        gastos: 0,
        cobros: 0,
        movimientos: 0,
      };
      if (ev.tipo === "SALIDA") actual.gastos += ev.importeTotal;
      else actual.cobros += ev.importeTotal;
      actual.movimientos += 1;
      map.set(clave, actual);
    });

    return Array.from(map.values())
      .filter(
        (item) =>
          filtroEtiquetaTipo === "TODAS" || item.tipo === filtroEtiquetaTipo
      )
      .sort((a, b) => b.gastos + b.cobros - (a.gastos + a.cobros));
  }, [todosLosEventos, filtroEtiquetaTipo]);

  const eventosBuscadorCsv = useMemo(() => {
    return todosLosEventos.filter((ev) => {
      if (soloPendientes && ev.completado) return false;
      if (!busqueda.trim()) return true;
      const q = busqueda.toLowerCase();
      return (
        ev.titulo.toLowerCase().includes(q) ||
        ev.subtitulo.toLowerCase().includes(q) ||
        ev.etiquetaNombre.toLowerCase().includes(q) ||
        ev.fecha.includes(q)
      );
    });
  }, [todosLosEventos, soloPendientes, busqueda]);

  function abrirNuevo(tipo: "ENTRADA" | "SALIDA" | "FIJO") {
    setTipoAlta(tipo);
    setAltaFecha(diaSeleccionado);
    const diaNum = Math.min(
      28,
      Math.max(1, Number(diaSeleccionado.slice(8, 10)) || 25)
    );
    setAltaDiaFijoMes(diaNum);
    setAltaMesesRepetir(1);
    setAltaPlazoTexto("");
    setPanel("NUEVO_MOVIMIENTO");
  }

  function cambiarMes(delta: number) {
    const [yStr, mStr] = mesActual.split("-");
    const d = new Date(
      Date.UTC(Number(yStr) || 2000, (Number(mStr) || 1) - 1 + delta, 1)
    );
    const nuevoMes = `${d.getUTCFullYear()}-${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    setMesActual(nuevoMes);
    setDiaSeleccionado(`${nuevoMes}-01`);
  }

  function irAHoy() {
    const hoy = obtenerFechaCliente();
    const mesHoy = obtenerMesCliente();
    setFechaHoy(hoy);
    setMesActual(mesHoy);
    setDiaSeleccionado(hoy);
  }

  function clickDiaCalendario(fechaIso: string) {
    setDiaSeleccionado(fechaIso);
    if (modoMultiseleccion) {
      setDiasSeleccionados((prev) =>
        prev.includes(fechaIso)
          ? prev.filter((d) => d !== fechaIso)
          : [...prev, fechaIso].sort()
      );
    }
  }

  function seleccionarDiasConMovimientosMes() {
    const fechas = celdasCalendario
      .filter((c) => c.enMes)
      .map((c) => c.fechaIso)
      .filter((f) => (mapaPorFecha.get(f) || []).length > 0);
    setDiasSeleccionados(fechas.length > 0 ? fechas : [diaSeleccionado]);
  }

  function aplicarPostItEnLote() {
    const objetivos =
      diasSeleccionados.length > 0 ? diasSeleccionados : [diaSeleccionado];
    if (!lotePostItTexto.trim() || objetivos.length === 0) return;
    const texto = lotePostItTexto.trim();
    const baseTime = Date.now();
    setPostIts((prev) => [
      ...prev,
      ...objetivos.map((f, idx) => ({
        id: `pi-lote-${baseTime}-${idx}`,
        fecha: f,
        texto,
        color: postItColor,
      })),
    ]);
    setLotePostItTexto("");
    setAlerta(
      `Post-it añadido en ${objetivos.length} ${
        objetivos.length === 1 ? "día" : "días"
      }.`
    );
  }

  function marcarHechosEnFechas(fechasObjetivo: string[]) {
    if (fechasObjetivo.length === 0) return;
    const setDias = new Set(fechasObjetivo);
    let deltaBanco = 0;
    let totalMarcados = 0;

    setEntradas((prev) =>
      prev.map((c) => {
        if (!setDias.has(c.fecha) || c.estado === "COBRADO") return c;
        const falta = pendienteEntrada(c);
        deltaBanco += falta;
        totalMarcados += 1;
        return { ...c, estado: "COBRADO", cobrado: c.importe };
      })
    );

    setSalidas((prev) =>
      prev.map((p) => {
        if (!setDias.has(p.fecha) || p.estado === "PAGADO") return p;
        const falta = pendienteSalida(p);
        deltaBanco -= falta;
        totalMarcados += 1;
        return { ...p, estado: "PAGADO", pagado: p.importe };
      })
    );

    const fijosPendientesEnFechas = todosLosEventos.filter(
      (ev) =>
        ev.origen === "FIJO" &&
        ev.fijoClave &&
        setDias.has(ev.fecha) &&
        !ev.completado
    );

    if (fijosPendientesEnFechas.length > 0) {
      setAjustesFijos((prev) => {
        const next = { ...prev };
        fijosPendientesEnFechas.forEach((ev) => {
          const clave = ev.fijoClave!;
          const imp = ev.fijoImporte ?? ev.importeTotal;
          deltaBanco -= ev.pendiente;
          totalMarcados += 1;
          next[clave] = {
            ...(next[clave] || {}),
            pagado: true,
            importePagado: imp,
          };
        });
        return next;
      });
    }

    if (deltaBanco !== 0) {
      setSaldoBanco((s) => Number((s + deltaBanco).toFixed(2)));
    }

    if (totalMarcados > 0) {
      setAlerta(
        `${totalMarcados} ${
          totalMarcados === 1 ? "movimiento marcado" : "movimientos marcados"
        } como hechos.`
      );
    } else {
      setAlerta("No había movimientos pendientes en la fecha seleccionada.");
    }
  }

  function completarEventosDiasSeleccionados() {
    const objetivos =
      diasSeleccionados.length > 0 ? diasSeleccionados : [diaSeleccionado];
    marcarHechosEnFechas(objetivos);
  }

  function toggleEntrada(c: EntradaProgramada) {
    const prevCob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
    const sig: EstadoEntrada = c.estado === "COBRADO" ? "PENDIENTE" : "COBRADO";
    const nuevoCob = sig === "COBRADO" ? c.importe : 0;
    setSaldoBanco((s) => Number((s + (nuevoCob - prevCob)).toFixed(2)));
    setEntradas((prev) =>
      prev.map((x) =>
        x.id === c.id ? { ...x, estado: sig, cobrado: nuevoCob } : x
      )
    );
  }

  function toggleSalida(p: SalidaProgramada) {
    const prevPag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
    const sig: EstadoSalida = p.estado === "PAGADO" ? "PENDIENTE" : "PAGADO";
    const nuevoPag = sig === "PAGADO" ? p.importe : 0;
    setSaldoBanco((s) => Number((s - (nuevoPag - prevPag)).toFixed(2)));
    setSalidas((prev) =>
      prev.map((x) =>
        x.id === p.id ? { ...x, estado: sig, pagado: nuevoPag } : x
      )
    );
  }

  function toggleFijo(clave: string, importe: number) {
    const act = ajustesFijos[clave] || {};
    const sig = !act.pagado;
    const prevPag = act.pagado ? importe : Number(act.importePagado) || 0;
    const nuevoPag = sig ? importe : 0;
    setSaldoBanco((s) => Number((s - (nuevoPag - prevPag)).toFixed(2)));
    setAjustesFijos((prev) => ({
      ...prev,
      [clave]: { ...(prev[clave] || {}), pagado: sig, importePagado: nuevoPag },
    }));
  }

  function toggleItemCompletado(ev: ItemDia) {
    if (ev.origen === "COBRO" && ev.cobro) toggleEntrada(ev.cobro);
    else if (ev.origen === "PAGO" && ev.pago) toggleSalida(ev.pago);
    else if (
      ev.origen === "FIJO" &&
      ev.fijoClave &&
      typeof ev.fijoImporte === "number"
    ) {
      toggleFijo(ev.fijoClave, ev.fijoImporte);
    }
  }

  function toggleFijoActivo(id: string) {
    setFijos((prev) =>
      prev.map((f) => (f.id === id ? { ...f, activo: !f.activo } : f))
    );
  }

  function guardarEdicionFijoBase(id: string) {
    const imp = Math.max(0, Number(editFijoImporte) || 0);
    const dia = Math.min(28, Math.max(1, Number(editFijoDia) || 25));
    setFijos((prev) =>
      prev.map((f) =>
        f.id === id
          ? {
              ...f,
              concepto: editFijoConcepto.trim() || f.concepto,
              importeBase: imp,
              diaMes: dia,
              etiquetaNombre: editFijoEtiqueta.trim().toUpperCase(),
            }
          : f
      )
    );
    setEditFijoBaseId(null);
  }

  function aplicarParcialItem(item: ItemDia, montoForzado?: number) {
    const monto =
      typeof montoForzado === "number" ? montoForzado : Number(parcialMonto || 0);
    if (!Number.isFinite(monto) || monto <= 0) return;

    if (item.origen === "COBRO" && item.cobro) {
      const c = item.cobro;
      const prevCob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
      const acum = Math.min(c.importe, Number((prevCob + monto).toFixed(2)));
      const sig: EstadoEntrada = acum >= c.importe ? "COBRADO" : "PARCIAL";
      setSaldoBanco((s) => Number((s + (acum - prevCob)).toFixed(2)));
      setEntradas((prev) =>
        prev.map((x) =>
          x.id === c.id ? { ...x, cobrado: acum, estado: sig } : x
        )
      );
    } else if (item.origen === "PAGO" && item.pago) {
      const p = item.pago;
      const prevPag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
      const acum = Math.min(p.importe, Number((prevPag + monto).toFixed(2)));
      const sig: EstadoSalida = acum >= p.importe ? "PAGADO" : "PARCIAL";
      setSaldoBanco((s) => Number((s - (acum - prevPag)).toFixed(2)));
      setSalidas((prev) =>
        prev.map((x) =>
          x.id === p.id ? { ...x, pagado: acum, estado: sig } : x
        )
      );
    }
    setParcialTarget(null);
    setParcialMonto("");
  }

  function guardarEdicionItem(item: ItemDia) {
    const imp = Math.max(0, Number(editTotal) || 0);
    const cub = Math.min(imp, Math.max(0, Number(editCubierto) || 0));
    const f = fechaValida(editFecha, item.fecha);

    if (item.origen === "COBRO" && item.cobro) {
      const c = item.cobro;
      const prevCob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
      setSaldoBanco((s) => Number((s + (cub - prevCob)).toFixed(2)));
      const estado: EstadoEntrada =
        cub >= imp && imp > 0 ? "COBRADO" : cub > 0 ? "PARCIAL" : "PENDIENTE";
      setEntradas((prev) =>
        prev.map((x) =>
          x.id === c.id
            ? {
                ...x,
                cliente: (editTitulo.trim() || x.cliente).toUpperCase(),
                fecha: f,
                importe: imp,
                cobrado: cub,
                estado,
                etiquetaNombre: editEtiquetaNombre.trim() || x.etiquetaNombre,
              }
            : x
        )
      );
    } else if (item.origen === "PAGO" && item.pago) {
      const p = item.pago;
      const prevPag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
      setSaldoBanco((s) => Number((s + (prevPag - cub)).toFixed(2)));
      const estado: EstadoSalida =
        cub >= imp && imp > 0 ? "PAGADO" : cub > 0 ? "PARCIAL" : "PENDIENTE";
      setSalidas((prev) =>
        prev.map((x) =>
          x.id === p.id
            ? {
                ...x,
                concepto: editTitulo.trim() || x.concepto,
                fecha: f,
                importe: imp,
                pagado: cub,
                estado,
                etiquetaNombre: editEtiquetaNombre.trim() || x.etiquetaNombre,
              }
            : x
        )
      );
    } else if (item.origen === "FIJO" && item.fijoClave) {
      const diaNum = Math.min(
        28,
        Math.max(1, Number(editDiaFijo) || item.fijoDia || 25)
      );
      setAjustesFijos((prev) => ({
        ...prev,
        [item.fijoClave!]: {
          ...(prev[item.fijoClave!] || {}),
          importe: imp,
          diaMes: diaNum,
        },
      }));
    }
    setEditId(null);
  }

  function eliminarItem(item: ItemDia) {
    if (item.origen === "COBRO" && item.cobro) {
      const c = item.cobro;
      const cob = c.estado === "COBRADO" ? c.importe : c.cobrado || 0;
      if (cob > 0) setSaldoBanco((s) => Number((s - cob).toFixed(2)));
      setEntradas((prev) => prev.filter((x) => x.id !== c.id));
    } else if (item.origen === "PAGO" && item.pago) {
      const p = item.pago;
      const pag = p.estado === "PAGADO" ? p.importe : p.pagado || 0;
      if (pag > 0) setSaldoBanco((s) => Number((s + pag).toFixed(2)));
      setSalidas((prev) => prev.filter((x) => x.id !== p.id));
    } else if (item.origen === "FIJO" && item.fijoId) {
      setFijos((prev) => prev.filter((f) => f.id !== item.fijoId));
    }
  }

  function duplicarItem(item: ItemDia) {
    if (item.origen === "COBRO" && item.cobro) {
      const sigFecha = sumarMesesFechaIso(item.cobro.fecha, 1);
      setEntradas((prev) => [
        ...prev,
        {
          ...item.cobro!,
          id: `en-${Date.now()}`,
          fecha: sigFecha,
          factura: `${item.cobro!.factura}-SIG`,
          cobrado: 0,
          estado: "PENDIENTE",
        },
      ]);
    } else if (item.origen === "PAGO" && item.pago) {
      const sigFecha = sumarMesesFechaIso(item.pago.fecha, 1);
      setSalidas((prev) => [
        ...prev,
        {
          ...item.pago!,
          id: `sl-${Date.now()}`,
          fecha: sigFecha,
          concepto: item.pago!.concepto,
          pagado: 0,
          estado: "PENDIENTE",
        },
      ]);
    }
  }

  function crearPostIt(e: React.FormEvent) {
    e.preventDefault();
    if (!postItTexto.trim()) return;
    const f = fechaValida(postItFecha, diaSeleccionado);
    setPostIts((prev) => [
      ...prev,
      {
        id: `pi-${Date.now()}`,
        fecha: f,
        texto: postItTexto.trim(),
        color: postItColor,
      },
    ]);
    setDiaSeleccionado(f);
    setMesActual(f.slice(0, 7));
    setPostItTexto("");
    setPanel("NINGUNO");
  }

  function crearDesdePanel(e: React.FormEvent) {
    e.preventDefault();
    const imp = Number(altaImporte);
    if (!Number.isFinite(imp) || imp < 0) return;
    const fBase = fechaValida(altaFecha, diaSeleccionado);
    const etqNombre =
      altaEtiquetaNombre.trim() ||
      (tipoAlta === "ENTRADA" ? altaCliente.trim() : altaConcepto.trim());
    const repeticiones =
      tipoAlta === "FIJO" ? 1 : Math.min(24, Math.max(1, altaMesesRepetir || 1));

    if (tipoAlta === "ENTRADA") {
      if (!altaCliente.trim() || imp <= 0) return;
      let cob = 0;
      let est: EstadoEntrada = altaEstadoEntrada;
      if (est === "COBRADO") cob = imp;
      else if (est === "PARCIAL") {
        cob = Math.min(imp, Math.max(0, Number(altaCubierto) || 0));
        if (cob <= 0) est = "PENDIENTE";
        else if (cob >= imp) est = "COBRADO";
      }

      const nuevas: EntradaProgramada[] = [];
      for (let i = 0; i < repeticiones; i++) {
        const fechaCuota = sumarMesesFechaIso(fBase, i);
        const sufijoPlazo =
          altaPlazoTexto.trim() ||
          (repeticiones > 1 ? `Plazo ${i + 1}/${repeticiones}` : "");
        const refFinal = [altaReferencia.trim(), sufijoPlazo]
          .filter(Boolean)
          .join(" · ");

        nuevas.push({
          id: `en-${Date.now()}-${i}`,
          cliente: altaCliente.trim().toUpperCase(),
          factura:
            repeticiones > 1
              ? `${altaFactura.trim() || `FAC-${fBase.slice(0, 4)}`} (${
                  i + 1
                }/${repeticiones})`
              : altaFactura.trim() || `FAC-${fBase.slice(0, 4)}`,
          referencia: refFinal,
          modalidad: altaModEntrada,
          fecha: fechaCuota,
          importe: imp,
          cobrado: i === 0 ? cob : 0,
          estado: i === 0 ? est : "PENDIENTE",
          etiquetaTipo: altaEtiquetaTipo,
          etiquetaNombre: etqNombre.toUpperCase(),
          adjunto: altaAdjunto,
        });
      }

      if (cob > 0) setSaldoBanco((s) => Number((s + cob).toFixed(2)));
      setEntradas((prev) => [...prev, ...nuevas]);
      setDiaSeleccionado(fBase);
      setMesActual(fBase.slice(0, 7));
    } else if (tipoAlta === "SALIDA") {
      if (!altaConcepto.trim() || imp <= 0) return;
      let pag = 0;
      let est: EstadoSalida = altaEstadoSalida;
      if (est === "PAGADO") pag = imp;
      else if (est === "PARCIAL") {
        pag = Math.min(imp, Math.max(0, Number(altaCubierto) || 0));
        if (pag <= 0) est = "PENDIENTE";
        else if (pag >= imp) est = "PAGADO";
      }

      const nuevas: SalidaProgramada[] = [];
      for (let i = 0; i < repeticiones; i++) {
        const fechaCuota = sumarMesesFechaIso(fBase, i);
        const plazoTag =
          altaPlazoTexto.trim() ||
          (repeticiones > 1 ? `${i + 1}/${repeticiones}` : "");
        const refFinal = [
          altaReferencia.trim() || etiquetaSalida(altaModSalida),
          plazoTag,
        ]
          .filter(Boolean)
          .join(" · ");

        nuevas.push({
          id: `sl-${Date.now()}-${i}`,
          modalidad: altaModSalida,
          concepto:
            repeticiones > 1 && !altaPlazoTexto.trim()
              ? `${altaConcepto.trim()} (${i + 1}/${repeticiones})`
              : altaConcepto.trim(),
          referencia: refFinal,
          fecha: fechaCuota,
          importe: imp,
          pagado: i === 0 ? pag : 0,
          estado: i === 0 ? est : "PENDIENTE",
          etiquetaTipo: altaEtiquetaTipo,
          etiquetaNombre: etqNombre.toUpperCase(),
          adjunto: altaAdjunto,
        });
      }

      if (pag > 0) setSaldoBanco((s) => Number((s - pag).toFixed(2)));
      setSalidas((prev) => [...prev, ...nuevas]);
      setDiaSeleccionado(fBase);
      setMesActual(fBase.slice(0, 7));
    } else {
      if (!altaConcepto.trim()) return;
      const diaElegido = Math.min(28, Math.max(1, altaDiaFijoMes || 25));
      setFijos((prev) => [
        ...prev,
        {
          id: `fj-${Date.now()}`,
          concepto: altaConcepto.trim(),
          importeBase: imp,
          diaMes: diaElegido,
          desdeMes: fBase.slice(0, 7),
          etiquetaTipo: altaEtiquetaTipo,
          etiquetaNombre: etqNombre.toUpperCase(),
          activo: true,
        },
      ]);
      setMesActual(fBase.slice(0, 7));
    }

    setAltaCliente("");
    setAltaFactura("");
    setAltaConcepto("");
    setAltaReferencia("");
    setAltaPlazoTexto("");
    setAltaMesesRepetir(1);
    setAltaImporte("");
    setAltaCubierto("");
    setAltaEtiquetaNombre("");
    setAltaAdjunto(undefined);
    setPanel("NINGUNO");
  }

  function vaciarTodo() {
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    if (supabase) {
      void supabase
        .from(TABLA_CONTROL_FINANCIERO)
        .delete()
        .eq("id", ID_REGISTRO_FINANCIERO);
    }
    setSaldoBanco(0);
    setFijos([]);
    setAjustesFijos({});
    setSalidas([]);
    setEntradas([]);
    setPostIts([]);
    setDiasSeleccionados([]);
    setAlerta(null);
  }

  const totalFijosActivosMes = fijos
    .filter((f) => f.activo)
    .reduce((a, b) => a + b.importeBase, 0);

  const importeAltaNum = Math.max(0, Number(altaImporte) || 0);
  const cubiertoAltaPreview =
    tipoAlta === "ENTRADA"
      ? altaEstadoEntrada === "COBRADO"
        ? importeAltaNum
        : altaEstadoEntrada === "PARCIAL"
        ? Math.min(importeAltaNum, Math.max(0, Number(altaCubierto) || 0))
        : 0
      : tipoAlta === "SALIDA"
      ? altaEstadoSalida === "PAGADO"
        ? importeAltaNum
        : altaEstadoSalida === "PARCIAL"
        ? Math.min(importeAltaNum, Math.max(0, Number(altaCubierto) || 0))
        : 0
      : 0;
  const pendienteAltaPreview = Math.max(0, importeAltaNum - cubiertoAltaPreview);

  return (
    <ModuloShell titulo="Control financiero" soloOperarioPermitido={false}>
      <div
        className={`${plusJakarta.className} font-normal space-y-5 tabular-nums text-stone-800`}
      >
        {alerta && (
          <div className="bg-white/95 border border-stone-200/80 rounded-full px-5 py-2.5 text-xs text-stone-800 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <CheckCheck className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>{alerta}</span>
            </span>
            <button
              type="button"
              onClick={() => setAlerta(null)}
              className="p-1 rounded-full hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* BARRA SUPERIOR ESTILO ONE UI CON PALETA CÁLIDA */}
        <section className="flex flex-wrap items-center justify-between gap-3 bg-white/80 rounded-[30px] border border-stone-200/75 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => abrirNuevo("SALIDA")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo registro</span>
            </button>

            <button
              type="button"
              onClick={() => abrirNuevo("ENTRADA")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F7F5F0] hover:bg-emerald-50/80 text-emerald-800 border border-stone-200/70 font-medium transition-colors cursor-pointer"
            >
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
              <span>Cobro</span>
            </button>

            <button
              type="button"
              onClick={() => abrirNuevo("FIJO")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F7F5F0] hover:bg-stone-100 text-stone-700 border border-stone-200/70 font-medium transition-colors cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5 text-indigo-600" />
              <span>Fijo mensual</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPostItFecha(diaSeleccionado);
                setPanel("NUEVO_POSTIT");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-50/90 hover:bg-amber-100/80 text-amber-900 border border-amber-200/70 font-medium transition-colors cursor-pointer"
            >
              <StickyNote className="w-3.5 h-3.5 text-amber-600" />
              <span>Post-it</span>
            </button>

            <button
              type="button"
              onClick={irAHoy}
              className="px-3.5 py-2 rounded-full bg-[#F7F5F0] hover:bg-stone-100 text-stone-700 border border-stone-200/70 font-medium transition-colors cursor-pointer"
            >
              Hoy
            </button>

            <button
              type="button"
              onClick={() => {
                setSubvistaEsquema("RESUMEN");
                setPanel("ESQUEMA_EJECUTIVO");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-300" />
              <span>Esquema ejecutivo</span>
            </button>

            <button
              type="button"
              onClick={() => setPanel("BUSCAR_CSV")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F7F5F0] hover:bg-stone-100 text-stone-700 border border-stone-200/70 font-medium transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-stone-500" />
              <span>Buscar / CSV</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7F5F0] border border-stone-200/75">
              <Wallet className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-stone-400 text-[11px]">Banco</span>
              <input
                type="number"
                step="0.01"
                value={saldoBanco}
                onChange={(e) => setSaldoBanco(Number(e.target.value) || 0)}
                className="w-28 bg-transparent text-left font-semibold text-stone-900 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setUsarBd((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F7F5F0] hover:bg-stone-100 border border-stone-200/75 text-[11px] text-stone-600 transition-colors cursor-pointer"
            >
              <Database className="w-3 h-3 text-emerald-600" />
              <span>{usarBd ? `BD (${catalogoClientes.length})` : "Manual"}</span>
            </button>

            <button
              type="button"
              onClick={() => void sincronizarBd(fechaHoy)}
              disabled={sincronizando}
              className="p-2 rounded-full bg-[#F7F5F0] hover:bg-stone-100 border border-stone-200/75 text-stone-600 transition-colors cursor-pointer"
              title="Actualizar clientes"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${sincronizando ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={vaciarTodo}
              className="p-2 rounded-full bg-[#F7F5F0] hover:bg-rose-50/70 border border-stone-200/75 text-stone-500 hover:text-rose-600 transition-colors cursor-pointer"
              title="Vaciar a 0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* TARJETAS KPI ESTILO ONE UI EN PALETA CÁLIDA */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 px-6 py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-stone-400 font-medium block">
                Saldo en banco
              </span>
              <strong className="text-xl font-semibold text-stone-900 mt-1.5 block truncate">
                {eur(saldoBanco)}
              </strong>
            </div>
            <span className="p-3 rounded-2xl bg-[#F7F5F0] text-stone-500 shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>

          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 px-6 py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-emerald-700/80 font-medium block">
                Cobros previstos
              </span>
              <strong className="text-xl font-semibold text-emerald-700 mt-1.5 block truncate">
                +{eur(cobrosPrevistosTotal)}
              </strong>
            </div>
            <span className="p-3 rounded-2xl bg-emerald-50/80 text-emerald-600 shrink-0">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>

          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 px-6 py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-rose-700/80 font-medium block">
                Pagos comprometidos
              </span>
              <strong className="text-xl font-semibold text-rose-700 mt-1.5 block truncate">
                -{eur(pagosComprometidosTotal)}
              </strong>
            </div>
            <span className="p-3 rounded-2xl bg-rose-50/80 text-rose-600 shrink-0">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="bg-white/95 rounded-[28px] border border-stone-200/75 px-6 py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] text-indigo-700/80 font-medium block">
                Cobertura proyectada
              </span>
              <strong
                className={`text-xl font-semibold mt-1.5 block truncate ${
                  saldoProyectadoTotal >= 0 ? "text-stone-900" : "text-rose-700"
                }`}
              >
                {eur(saldoProyectadoTotal)}
              </strong>
            </div>
            <span className="p-3 rounded-2xl bg-indigo-50/80 text-indigo-600 shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
        </section>

        {/* CALENDARIO + AGENDA DEL DÍA */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <section className="xl:col-span-8 bg-white/95 rounded-[32px] border border-stone-200/75 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-[#F7F5F0] text-indigo-600">
                  <CalendarIcon className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                    {nombreMesLargo(mesActual)}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setModoMultiseleccion((v) => {
                      const next = !v;
                      if (next && diasSeleccionados.length === 0) {
                        setDiasSeleccionados([diaSeleccionado]);
                      }
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] transition-colors cursor-pointer ${
                    modoMultiseleccion
                      ? "bg-indigo-600 text-white font-medium"
                      : "bg-[#F7F5F0] hover:bg-stone-200/70 text-stone-700"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {modoMultiseleccion
                      ? `Varios días (${diasSeleccionados.length})`
                      : "Seleccionar días"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => cambiarMes(-1)}
                  className="p-2 rounded-full bg-[#F7F5F0] hover:bg-stone-200/70 text-stone-600 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex flex-wrap items-center gap-1">
                  {mesesDisponibles.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMesActual(m);
                        setDiaSeleccionado(`${m}-01`);
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] transition-colors cursor-pointer ${
                        mesActual === m
                          ? "bg-stone-900 text-white font-medium"
                          : "bg-[#F7F5F0] text-stone-600 hover:bg-stone-200/60"
                      }`}
                    >
                      {NOMBRES_MESES[Number(m.slice(5, 7)) - 1]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => cambiarMes(1)}
                  className="p-2 rounded-full bg-[#F7F5F0] hover:bg-stone-200/70 text-stone-600 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {modoMultiseleccion && (
              <div className="rounded-3xl bg-[#F7F5F0] border border-stone-200/80 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <span className="font-medium text-stone-800">
                    {diasSeleccionados.length > 0
                      ? `${diasSeleccionados.length} días marcados:`
                      : `Día activo (${nombreDiaCorto(diaSeleccionado)}):`}
                  </span>
                  <button
                    type="button"
                    onClick={seleccionarDiasConMovimientosMes}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-stone-100 border border-stone-200/80 text-[11px] text-stone-600 cursor-pointer"
                  >
                    Con movimientos
                  </button>
                  <input
                    type="text"
                    value={lotePostItTexto}
                    onChange={(e) => setLotePostItTexto(e.target.value)}
                    placeholder="Añadir post-it a los días marcados..."
                    className="px-3.5 py-1.5 bg-white border border-stone-200/80 rounded-full flex-1 min-w-[170px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={aplicarPostItEnLote}
                    className="px-3.5 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200/80 text-amber-900 font-medium transition-colors cursor-pointer"
                  >
                    + Post-it en lote
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={completarEventosDiasSeleccionados}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium transition-colors cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Marcar hechos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiasSeleccionados([]);
                      setModoMultiseleccion(false);
                    }}
                    className="px-3 py-1.5 rounded-full bg-white text-stone-600 border border-stone-200/80 cursor-pointer"
                  >
                    Salir
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-7 gap-2 text-center text-[11px] text-stone-400 font-medium">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {celdasCalendario.map((celda) => {
                const evs = mapaPorFecha.get(celda.fechaIso) || [];
                const notas = mapaPostItsPorFecha.get(celda.fechaIso) || [];
                const sumaEntradas = evs
                  .filter((x) => x.tipo === "ENTRADA" && !x.completado)
                  .reduce((a, b) => a + b.pendiente, 0);
                const sumaSalidas = evs
                  .filter((x) => x.tipo === "SALIDA" && !x.completado)
                  .reduce((a, b) => a + b.pendiente, 0);
                const tieneMovimientos = evs.length > 0 || notas.length > 0;
                const saldoDia = mapaSaldoDia.get(celda.fechaIso) ?? saldoBanco;

                const esSeleccionado = celda.fechaIso === diaSeleccionado;
                const estaEnLote = diasSeleccionados.includes(celda.fechaIso);
                const esHoy = celda.fechaIso === fechaHoy;

                return (
                  <button
                    key={celda.fechaIso}
                    type="button"
                    onClick={() => clickDiaCalendario(celda.fechaIso)}
                    className={`min-h-[116px] sm:min-h-[128px] rounded-3xl p-2.5 text-left flex flex-col justify-between transition-all cursor-pointer border ${
                      esSeleccionado
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : estaEnLote
                        ? "bg-indigo-50/70 text-stone-900 border-indigo-300"
                        : celda.enMes
                        ? "bg-[#FAF9F6] hover:bg-[#F3F0EA] text-stone-800 border-stone-200/65"
                        : "bg-stone-50/30 text-stone-300 border-transparent"
                    }`}
                  >
                    <div className="space-y-1 w-full">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-medium ${
                            esHoy && !esSeleccionado
                              ? "px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold"
                              : ""
                          }`}
                        >
                          {celda.diaNum}
                        </span>
                        {evs.length + notas.length > 0 && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                              esSeleccionado
                                ? "bg-white/20 text-white"
                                : "bg-white text-stone-500 border border-stone-200/70"
                            }`}
                          >
                            {evs.length + notas.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {notas.slice(0, 1).map((n) => (
                          <div
                            key={n.id}
                            className={`text-[9px] leading-tight px-2 py-0.5 rounded-full border truncate ${
                              esSeleccionado
                                ? "bg-white/15 border-white/15 text-white"
                                : estiloPostIt(n.color)
                            }`}
                          >
                            {n.texto}
                          </div>
                        ))}
                        {evs.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`text-[9px] leading-tight px-2 py-0.5 rounded-full truncate ${
                              esSeleccionado
                                ? "bg-white/15 text-white"
                                : ev.tipo === "ENTRADA"
                                ? "bg-emerald-50/90 text-emerald-800"
                                : "bg-rose-50/90 text-rose-800"
                            }`}
                          >
                            {ev.titulo}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-0.5 text-[10px] leading-tight pt-1">
                      {sumaEntradas > 0 && (
                        <div
                          className={`truncate font-medium ${
                            esSeleccionado
                              ? "text-emerald-200"
                              : "text-emerald-700"
                          }`}
                        >
                          +{eurCorto(sumaEntradas)}
                        </div>
                      )}
                      {sumaSalidas > 0 && (
                        <div
                          className={`truncate font-medium ${
                            esSeleccionado ? "text-rose-200" : "text-rose-700"
                          }`}
                        >
                          -{eurCorto(sumaSalidas)}
                        </div>
                      )}
                      {tieneMovimientos && (
                        <div
                          className={`truncate text-[9px] ${
                            esSeleccionado
                              ? "text-indigo-100"
                              : saldoDia < 0
                              ? "text-rose-600 font-medium"
                              : "text-stone-400"
                          }`}
                        >
                          {eurCorto(saldoDia)}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* AGENDA DEL DÍA + AVISOS */}
          <aside className="xl:col-span-4 space-y-4 text-xs">
            <section className="bg-white/95 rounded-[32px] border border-stone-200/75 p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div>
                  <span className="text-[11px] text-indigo-600 font-medium">
                    Agenda del día
                  </span>
                  <h3 className="text-base font-semibold text-stone-900">
                    {nombreDiaCorto(diaSeleccionado)}
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Saldo estimado:{" "}
                    <strong className="text-stone-700 font-medium">
                      {eur(mapaSaldoDia.get(diaSeleccionado) ?? saldoBanco)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => abrirNuevo("ENTRADA")}
                    className="px-3 py-1.5 rounded-full bg-emerald-50/80 hover:bg-emerald-100/80 text-emerald-800 text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    + Cobro
                  </button>
                  <button
                    type="button"
                    onClick={() => abrirNuevo("SALIDA")}
                    className="px-3 py-1.5 rounded-full bg-[#F7F5F0] hover:bg-stone-200/70 text-stone-800 text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    + Pago
                  </button>
                </div>
              </div>

              {itemsDiaSeleccionado.some((x) => !x.completado) && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => marcarHechosEnFechas([diaSeleccionado])}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/75 text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Marcar todo el día hecho</span>
                  </button>
                </div>
              )}

              {postItsDiaSeleccionado.length > 0 && (
                <div className="space-y-1.5">
                  {postItsDiaSeleccionado.map((n) => (
                    <div
                      key={n.id}
                      className={`px-3.5 py-2 rounded-2xl border flex items-center justify-between gap-2 ${estiloPostIt(
                        n.color
                      )}`}
                    >
                      <span className="text-[11px]">{n.texto}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPostIts((prev) => prev.filter((x) => x.id !== n.id))
                        }
                        className="opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {itemsDiaSeleccionado.length === 0 ? (
                <p className="py-5 text-center text-stone-400">
                  Sin movimientos en esta fecha.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {itemsDiaSeleccionado.map((ev) => {
                    const editando = editId === ev.id;
                    const parcialAbierto = parcialTarget === ev.id;

                    return (
                      <div
                        key={ev.id}
                        className="rounded-3xl bg-[#FAF9F6] border border-stone-200/65 p-3.5 space-y-2"
                      >
                        {editando ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editTitulo}
                              onChange={(e) => setEditTitulo(e.target.value)}
                              disabled={ev.origen === "FIJO"}
                              className="w-full px-3 py-1.5 bg-white border border-stone-200/80 rounded-2xl outline-none"
                            />
                            <input
                              type="text"
                              value={editEtiquetaNombre}
                              onChange={(e) =>
                                setEditEtiquetaNombre(e.target.value)
                              }
                              placeholder="Etiqueta (Camión / Operario / Empresa)"
                              className="w-full px-3 py-1.5 bg-white border border-stone-200/80 rounded-2xl outline-none text-[11px]"
                            />
                            {ev.origen === "FIJO" ? (
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="number"
                                  min="1"
                                  max="28"
                                  value={editDiaFijo}
                                  onChange={(e) =>
                                    setEditDiaFijo(e.target.value)
                                  }
                                  className="px-2.5 py-1.5 bg-white border border-stone-200/80 rounded-2xl text-right outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editTotal}
                                  onChange={(e) => setEditTotal(e.target.value)}
                                  className="px-2.5 py-1.5 bg-white border border-stone-200/80 rounded-2xl text-right outline-none"
                                />
                              </div>
                            ) : (
                              <div className="grid grid-cols-3 gap-1.5">
                                <input
                                  type="date"
                                  value={editFecha}
                                  onChange={(e) => setEditFecha(e.target.value)}
                                  className="px-2 py-1.5 bg-white border border-stone-200/80 rounded-2xl text-[10px] outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editTotal}
                                  onChange={(e) => setEditTotal(e.target.value)}
                                  className="px-2 py-1.5 bg-white border border-stone-200/80 rounded-2xl text-right outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editCubierto}
                                  onChange={(e) =>
                                    setEditCubierto(e.target.value)
                                  }
                                  className="px-2 py-1.5 bg-white border border-stone-200/80 rounded-2xl text-right outline-none"
                                />
                              </div>
                            )}
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => guardarEdicionItem(ev)}
                                className="px-3 py-1 rounded-full bg-indigo-600 text-white text-[11px] cursor-pointer"
                              >
                                Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditId(null)}
                                className="px-3 py-1 rounded-full bg-white border border-stone-200 text-stone-600 text-[11px] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-medium text-stone-900 truncate">
                                  {ev.titulo}
                                </p>
                                <p className="text-[11px] text-stone-400">
                                  {ev.etiqueta}
                                  {ev.etiquetaNombre
                                    ? ` · ${ev.etiquetaNombre}`
                                    : ""}
                                </p>
                                {ev.adjunto && (
                                  <button
                                    type="button"
                                    onClick={() => descargarAdjunto(ev.adjunto!)}
                                    className="inline-flex items-center gap-1 mt-1 text-[10px] text-indigo-600 hover:underline cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>{ev.adjunto.nombre}</span>
                                  </button>
                                )}
                              </div>
                              <span
                                className={`font-semibold shrink-0 ${
                                  ev.tipo === "ENTRADA"
                                    ? "text-emerald-700"
                                    : "text-rose-700"
                                }`}
                              >
                                {ev.tipo === "ENTRADA" ? "+" : "-"}
                                {eur(
                                  ev.completado ? ev.importeTotal : ev.pendiente
                                )}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                              <button
                                type="button"
                                onClick={() => toggleItemCompletado(ev)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${pillEstadoFino(
                                  ev.estadoTexto
                                )}`}
                              >
                                <Check className="w-3 h-3" />
                                <span>{ev.estadoTexto}</span>
                              </button>

                              <div className="flex items-center gap-1">
                                {ev.origen !== "FIJO" && !ev.completado && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setParcialTarget(
                                        parcialAbierto ? null : ev.id
                                      );
                                      setParcialMonto(String(ev.pendiente || ""));
                                    }}
                                    className="px-2.5 py-1 rounded-full bg-white border border-stone-200/80 text-[10px] text-indigo-700 cursor-pointer"
                                  >
                                    Parcial
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditId(ev.id);
                                    setEditTitulo(ev.titulo);
                                    setEditFecha(ev.fecha);
                                    setEditDiaFijo(String(ev.fijoDia ?? 25));
                                    setEditEtiquetaNombre(ev.etiquetaNombre);
                                    const cub = ev.completado
                                      ? ev.importeTotal
                                      : ev.cobro?.cobrado ??
                                        ev.pago?.pagado ??
                                        0;
                                    setEditTotal(String(ev.importeTotal));
                                    setEditCubierto(String(cub));
                                  }}
                                  className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-500 hover:text-stone-800 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                {ev.origen !== "FIJO" && (
                                  <button
                                    type="button"
                                    onClick={() => duplicarItem(ev)}
                                    className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-500 hover:text-stone-800 cursor-pointer"
                                    title="Repetir al mes siguiente"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => eliminarItem(ev)}
                                  className="p-1.5 rounded-full bg-white border border-stone-200/80 text-stone-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {parcialAbierto && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={parcialMonto}
                                  onChange={(e) => setParcialMonto(e.target.value)}
                                  className="w-24 px-2.5 py-1 bg-white border border-stone-200 rounded-full text-right text-[11px] outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => aplicarParcialItem(ev)}
                                  className="px-3 py-1 rounded-full bg-indigo-600 text-white text-[10px] cursor-pointer"
                                >
                                  Abonar
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    aplicarParcialItem(ev, ev.pendiente)
                                  }
                                  className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] cursor-pointer"
                                >
                                  Todo
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white/95 rounded-[32px] border border-stone-200/75 p-5 space-y-2.5">
              <div className="flex items-center justify-between text-stone-800 font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setSubvistaEsquema("RESUMEN");
                    setPanel("ESQUEMA_EJECUTIVO");
                  }}
                  className="inline-flex items-center gap-2 hover:text-rose-700 transition-colors cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4 text-rose-500" />
                  <span>Avisos de pagos</span>
                </button>
                <span className="text-[11px] bg-rose-50/90 text-rose-700 px-2.5 py-0.5 rounded-full">
                  {avisosPagos.length}
                </span>
              </div>
              {avisosPagos.length === 0 ? (
                <p className="text-[11px] text-stone-400">
                  Sin pagos vencidos ni próximos (7 días).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {avisosPagos.slice(0, 5).map((av) => (
                    <button
                      key={`ap-${av.id}`}
                      type="button"
                      onClick={() => {
                        setDiaSeleccionado(av.fecha);
                        setMesActual(av.fecha.slice(0, 7));
                      }}
                      className="w-full text-left rounded-2xl bg-[#FAF9F6] hover:bg-rose-50/60 px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="truncate text-stone-800">
                        {av.titulo} · {nombreDiaCorto(av.fecha)}
                      </span>
                      <span className="font-semibold text-rose-700 shrink-0">
                        -{eur(av.pendiente)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white/95 rounded-[32px] border border-stone-200/75 p-5 space-y-2.5">
              <div className="flex items-center justify-between text-stone-800 font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setSubvistaEsquema("RESUMEN");
                    setPanel("ESQUEMA_EJECUTIVO");
                  }}
                  className="inline-flex items-center gap-2 hover:text-emerald-700 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4 text-emerald-500" />
                  <span>Avisos de cobros</span>
                </button>
                <span className="text-[11px] bg-emerald-50/90 text-emerald-700 px-2.5 py-0.5 rounded-full">
                  {avisosCobros.length}
                </span>
              </div>
              {avisosCobros.length === 0 ? (
                <p className="text-[11px] text-stone-400">
                  Sin cobros próximos (7 días).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {avisosCobros.slice(0, 5).map((av) => (
                    <button
                      key={`ac-${av.id}`}
                      type="button"
                      onClick={() => {
                        setDiaSeleccionado(av.fecha);
                        setMesActual(av.fecha.slice(0, 7));
                      }}
                      className="w-full text-left rounded-2xl bg-[#FAF9F6] hover:bg-emerald-50/60 px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="truncate text-stone-800">
                        {av.titulo} · {nombreDiaCorto(av.fecha)}
                      </span>
                      <span className="font-semibold text-emerald-700 shrink-0">
                        +{eur(av.pendiente)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>

        {/* MODALES ESTILO ONE UI EN PALETA CÁLIDA */}
        {panel !== "NINGUNO" && (
          <div
            className={`fixed inset-0 z-50 flex items-center justify-center ${
              panel === "ESQUEMA_EJECUTIVO" ? "p-2 sm:p-4" : "p-3 sm:p-6"
            }`}
          >
            <div
              className="fixed inset-0 bg-stone-900/25 backdrop-blur-xs"
              onClick={() => setPanel("NINGUNO")}
            />
            <div
              className={`relative z-10 w-full ${
                panel === "ESQUEMA_EJECUTIVO"
                  ? "max-w-none h-full p-5 sm:p-7 space-y-5 rounded-[34px]"
                  : panel === "NUEVO_MOVIMIENTO"
                  ? "max-w-5xl p-6 sm:p-8 space-y-5 rounded-[34px]"
                  : "max-w-2xl p-6 sm:p-7 space-y-5 rounded-[34px]"
              } max-h-[96vh] overflow-y-auto bg-[#F7F5F0] border border-stone-200/80 text-xs`}
            >
              {panel === "ESQUEMA_EJECUTIVO" ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200/70">
                    <div className="flex items-center gap-3">
                      <span className="p-2.5 rounded-2xl bg-white text-indigo-600 border border-stone-200/70">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-base font-semibold text-stone-900">
                          Esquema ejecutivo de tesorería y control financiero
                        </h3>
                        <p className="text-[11px] text-stone-400">
                          Cobros previstos (cartera viva) y registro diario de
                          gastos y vencimientos
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => abrirNuevo("ENTRADA")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-emerald-50/70 text-emerald-800 border border-stone-200/80 font-medium transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Nuevo cobro</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirNuevo("SALIDA")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-rose-50/70 text-rose-800 border border-stone-200/80 font-medium transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-rose-600" />
                        <span>Nuevo gasto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirNuevo("FIJO")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-indigo-50/70 text-indigo-800 border border-stone-200/80 font-medium transition-colors cursor-pointer"
                      >
                        <Repeat className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Nuevo fijo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPanel("NINGUNO")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-stone-100 text-stone-700 border border-stone-200/80 font-medium transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cerrar</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                    <div className="rounded-[26px] border border-stone-200/70 bg-white p-4 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-stone-400">
                          Saldo actual en banco
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {fechaHoy}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-0.5">
                        <input
                          type="number"
                          step="0.01"
                          value={saldoBanco}
                          onChange={(e) =>
                            setSaldoBanco(Number(e.target.value) || 0)
                          }
                          className="w-full text-lg font-semibold text-stone-900 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl px-3 py-1 outline-none"
                        />
                        <span className="text-sm font-semibold text-stone-600">
                          €
                        </span>
                      </div>
                      <p className="text-[10px] text-stone-400">
                        Saldo real disponible en cuenta bancaria
                      </p>
                    </div>

                    <div className="rounded-[26px] border border-stone-200/70 bg-white p-4 space-y-1.5">
                      <span className="text-[11px] font-medium text-emerald-700/80">
                        Cobros previstos (cartera viva)
                      </span>
                      <p className="text-lg font-semibold text-emerald-700 pt-0.5">
                        {eur(cobrosPrevistosTotal)}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        {entradas.filter((e) => e.estado !== "COBRADO").length}{" "}
                        facturas pendientes de cobro
                      </p>
                    </div>

                    <div className="rounded-[26px] border border-stone-200/70 bg-white p-4 space-y-1.5">
                      <span className="text-[11px] font-medium text-rose-700/80">
                        Total pagos comprometidos
                      </span>
                      <p className="text-lg font-semibold text-rose-700 pt-0.5">
                        {eur(pagosComprometidosTotal)}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        Compromisos, fijos y vencimientos pendientes
                      </p>
                    </div>

                    <div className="rounded-[26px] border border-stone-200/70 bg-white p-4 space-y-1.5">
                      <span className="text-[11px] font-medium text-indigo-700/80">
                        Saldo proyectado / cobertura
                      </span>
                      <p
                        className={`text-lg font-semibold pt-0.5 ${
                          saldoProyectadoTotal >= 0
                            ? "text-stone-900"
                            : "text-rose-700"
                        }`}
                      >
                        {eur(saldoProyectadoTotal)}
                      </p>
                      <p className="text-[10px] text-stone-400">
                        Banco + cobros previstos − pagos pendientes
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EFECE6]/80 border border-stone-200/60 rounded-[24px] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ["RESUMEN", "Tabla ejecutiva (cobros y pagos)"],
                          ["FIJOS", `Fijos recurrentes (${fijos.length})`],
                          ["RECURSOS", "Por operario / camión / obra"],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSubvistaEsquema(k)}
                          className={`px-3.5 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                            subvistaEsquema === k
                              ? "bg-indigo-600 text-white"
                              : "bg-white hover:bg-stone-50 text-stone-600 border border-stone-200/70"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar cliente, concepto, factura..."
                        className="px-3.5 py-1.5 bg-white border border-stone-200/80 rounded-full w-48 outline-none text-[11px]"
                      />
                      <select
                        value={filtroEtiquetaTipo}
                        onChange={(e) =>
                          setFiltroEtiquetaTipo(
                            e.target.value as TipoEtiqueta | "TODAS"
                          )
                        }
                        className="px-3 py-1.5 bg-white border border-stone-200/80 rounded-full outline-none text-[11px] text-stone-700"
                      >
                        <option value="TODAS">Todos los recursos</option>
                        <option value="OPERARIO">Operarios</option>
                        <option value="CAMION">Camiones</option>
                        <option value="EMPRESA">Empresas</option>
                        <option value="OBRA">Obras</option>
                        <option value="GENERAL">General</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setSoloPendientes((v) => !v)}
                        className={`px-3.5 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                          soloPendientes
                            ? "bg-amber-100 text-amber-900 border border-amber-200"
                            : "bg-white text-stone-600 border border-stone-200/70"
                        }`}
                      >
                        Solo pendientes
                      </button>
                    </div>
                  </div>

                  {subvistaEsquema === "RESUMEN" && (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-[24px] border border-stone-200/70 bg-white p-3.5 space-y-1.5">
                            <p className="text-[10px] font-medium text-stone-400">
                              Filtro cobros: desde / hasta
                            </p>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={cobrosDesde}
                                onChange={(e) => setCobrosDesde(e.target.value)}
                                className="flex-1 px-2.5 py-1 bg-[#FAF9F6] border border-stone-200/80 rounded-xl text-[11px] outline-none"
                              />
                              <input
                                type="date"
                                value={cobrosHasta}
                                onChange={(e) => setCobrosHasta(e.target.value)}
                                className="flex-1 px-2.5 py-1 bg-[#FAF9F6] border border-stone-200/80 rounded-xl text-[11px] outline-none"
                              />
                              {(cobrosDesde || cobrosHasta) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCobrosDesde("");
                                    setCobrosHasta("");
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#F7F5F0] text-[10px] font-medium text-stone-600 cursor-pointer"
                                >
                                  Todo
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="rounded-[24px] border border-stone-200/70 bg-white p-3.5 flex flex-col justify-between">
                            <span className="text-[10px] font-medium text-emerald-700/80">
                              Cobros en el rango ({cobrosTablaFiltrados.length})
                            </span>
                            <span className="text-base font-semibold text-emerald-700">
                              {eur(totalCobrosRango)}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-[26px] border border-stone-200/70 overflow-hidden bg-white">
                          <div className="bg-[#FAF9F6] text-stone-800 px-4 py-3 flex items-center justify-between border-b border-stone-200/70">
                            <span className="font-semibold text-xs">
                              Cobros previstos de facturación (cartera viva)
                            </span>
                            <span className="text-[11px] text-emerald-700 font-semibold">
                              {eur(totalCobrosRango)}
                            </span>
                          </div>

                          <div className="overflow-x-auto max-h-[430px] overflow-y-auto">
                            <table className="w-full text-left border-collapse text-[11px]">
                              <thead className="sticky top-0 z-10 bg-white text-stone-400 border-b border-stone-100">
                                <tr>
                                  <th className="py-2.5 px-3 font-medium">
                                    Periodo
                                  </th>
                                  <th className="py-2.5 px-3 font-medium">
                                    Fecha prevista
                                  </th>
                                  <th className="py-2.5 px-3 font-medium">
                                    N.º factura
                                  </th>
                                  <th className="py-2.5 px-3 font-medium">
                                    Cliente
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-right">
                                    Importe (€)
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-center">
                                    Estado
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-right">
                                    Acciones
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100/80">
                                {cobrosTablaFiltrados.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={7}
                                      className="py-8 text-center text-stone-400"
                                    >
                                      No hay cobros en este rango.
                                    </td>
                                  </tr>
                                ) : (
                                  cobrosTablaFiltrados.map((ev) => (
                                    <tr
                                      key={`tbl-c-${ev.id}`}
                                      className="hover:bg-[#FAF9F6] transition-colors"
                                    >
                                      <td className="py-2.5 px-3 text-stone-400 whitespace-nowrap">
                                        {ev.periodo}
                                      </td>
                                      <td className="py-2.5 px-3 whitespace-nowrap text-stone-700">
                                        {ev.fecha}
                                      </td>
                                      <td className="py-2.5 px-3 text-stone-500 whitespace-nowrap">
                                        {ev.codigoOrConcepto}
                                      </td>
                                      <td className="py-2.5 px-3 font-medium text-stone-900">
                                        {ev.titulo}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-semibold text-stone-900 whitespace-nowrap">
                                        {eur(ev.importeTotal)}
                                      </td>
                                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => toggleItemCompletado(ev)}
                                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${pillEstadoFino(
                                            ev.estadoTexto
                                          )}`}
                                        >
                                          {ev.estadoTexto}
                                        </button>
                                      </td>
                                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1">
                                          {ev.origen !== "FIJO" &&
                                            !ev.completado && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  aplicarParcialItem(
                                                    ev,
                                                    ev.pendiente / 2
                                                  )
                                                }
                                                className="px-2 py-0.5 rounded-full bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 text-[10px] font-medium cursor-pointer"
                                                title="Cobrar 50%"
                                              >
                                                50%
                                              </button>
                                            )}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setDiaSeleccionado(ev.fecha);
                                              setMesActual(ev.fecha.slice(0, 7));
                                              setPanel("NINGUNO");
                                            }}
                                            className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 text-stone-500 cursor-pointer"
                                            title="Ver en calendario"
                                          >
                                            <ExternalLink className="w-3 h-3" />
                                          </button>
                                          {ev.origen !== "FIJO" && (
                                            <button
                                              type="button"
                                              onClick={() => eliminarItem(ev)}
                                              className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-rose-50 text-stone-400 hover:text-rose-600 cursor-pointer"
                                              title="Eliminar"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-[24px] border border-stone-200/70 bg-white p-3.5 space-y-1.5">
                            <p className="text-[10px] font-medium text-stone-400">
                              Filtro pagos: desde / hasta
                            </p>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={pagosDesde}
                                onChange={(e) => setPagosDesde(e.target.value)}
                                className="flex-1 px-2.5 py-1 bg-[#FAF9F6] border border-stone-200/80 rounded-xl text-[11px] outline-none"
                              />
                              <input
                                type="date"
                                value={pagosHasta}
                                onChange={(e) => setPagosHasta(e.target.value)}
                                className="flex-1 px-2.5 py-1 bg-[#FAF9F6] border border-stone-200/80 rounded-xl text-[11px] outline-none"
                              />
                              {(pagosDesde || pagosHasta) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPagosDesde("");
                                    setPagosHasta("");
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-[#F7F5F0] text-[10px] font-medium text-stone-600 cursor-pointer"
                                >
                                  Todo
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="rounded-[24px] border border-stone-200/70 bg-white p-3.5 flex flex-col justify-between">
                            <span className="text-[10px] font-medium text-rose-700/80">
                              Pagos en el rango ({pagosTablaFiltrados.length})
                            </span>
                            <span className="text-base font-semibold text-rose-700">
                              {eur(totalPagosRango)}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-[26px] border border-stone-200/70 overflow-hidden bg-white">
                          <div className="bg-[#FAF9F6] text-stone-800 px-4 py-3 flex items-center justify-between border-b border-stone-200/70">
                            <span className="font-semibold text-xs">
                              Registro diario de gastos y vencimientos
                            </span>
                            <span className="text-[11px] text-rose-700 font-semibold">
                              {eur(totalPagosRango)}
                            </span>
                          </div>

                          <div className="overflow-x-auto max-h-[430px] overflow-y-auto">
                            <table className="w-full text-left border-collapse text-[11px]">
                              <thead className="sticky top-0 z-10 bg-white text-stone-400 border-b border-stone-100">
                                <tr>
                                  <th className="py-2.5 px-3 font-medium">
                                    Fecha
                                  </th>
                                  <th className="py-2.5 px-3 font-medium">
                                    Concepto / Proveedor
                                  </th>
                                  <th className="py-2.5 px-3 font-medium">
                                    Categoría
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-right">
                                    Importe pago (€)
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-right">
                                    Pendiente acum.
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-center">
                                    Estado
                                  </th>
                                  <th className="py-2.5 px-3 font-medium text-right">
                                    Acciones
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100/80">
                                {pagosConAcumulado.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={7}
                                      className="py-8 text-center text-stone-400"
                                    >
                                      No hay gastos ni vencimientos en este
                                      rango.
                                    </td>
                                  </tr>
                                ) : (
                                  pagosConAcumulado.map(
                                    ({ item: ev, pendienteAcumulado }) => (
                                      <tr
                                        key={`tbl-p-${ev.id}`}
                                        className="hover:bg-[#FAF9F6] transition-colors"
                                      >
                                        <td className="py-2.5 px-3 whitespace-nowrap text-stone-700">
                                          {ev.fecha}
                                        </td>
                                        <td className="py-2.5 px-3 font-medium text-stone-900">
                                          {ev.titulo}
                                        </td>
                                        <td className="py-2.5 px-3 text-stone-500 whitespace-nowrap">
                                          {ev.etiquetaNombre || ev.etiqueta}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-semibold text-stone-900 whitespace-nowrap">
                                          {eur(ev.importeTotal)}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-medium text-rose-700 whitespace-nowrap">
                                          {eur(pendienteAcumulado)}
                                        </td>
                                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              toggleItemCompletado(ev)
                                            }
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer transition-colors ${pillEstadoFino(
                                              ev.estadoTexto
                                            )}`}
                                          >
                                            {ev.estadoTexto}
                                          </button>
                                        </td>
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                          <div className="inline-flex items-center gap-1">
                                            {ev.origen !== "FIJO" &&
                                              !ev.completado && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    aplicarParcialItem(
                                                      ev,
                                                      ev.pendiente / 2
                                                    )
                                                  }
                                                  className="px-2 py-0.5 rounded-full bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 text-[10px] font-medium cursor-pointer"
                                                  title="Pagar 50%"
                                                >
                                                  50%
                                                </button>
                                              )}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setDiaSeleccionado(ev.fecha);
                                                setMesActual(
                                                  ev.fecha.slice(0, 7)
                                                );
                                                setPanel("NINGUNO");
                                              }}
                                              className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-stone-100 text-stone-500 cursor-pointer"
                                              title="Ver en calendario"
                                            >
                                              <ExternalLink className="w-3 h-3" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => eliminarItem(ev)}
                                              className="p-1.5 rounded-full bg-[#FAF9F6] hover:bg-rose-50 text-stone-400 hover:text-rose-600 cursor-pointer"
                                              title="Eliminar"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    )
                                  )
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {subvistaEsquema === "FIJOS" && (
                    <div className="space-y-4">
                      <div className="rounded-[26px] bg-white border border-stone-200/70 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-stone-900 text-xs">
                            Fijos recurrentes mensuales
                          </p>
                          <p className="text-[11px] text-stone-500">
                            Total fijo mensual activo:{" "}
                            <strong className="text-stone-800">
                              {eur(totalFijosActivosMes)}
                            </strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => abrirNuevo("FIJO")}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Añadir fijo</span>
                        </button>
                      </div>

                      {fijos.length === 0 ? (
                        <p className="py-8 text-center text-stone-400">
                          Sin fijos recurrentes registrados.
                        </p>
                      ) : (
                        <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                          {fijos.map((fj) => {
                            const editando = editFijoBaseId === fj.id;
                            return (
                              <div
                                key={fj.id}
                                className="rounded-[24px] bg-white border border-stone-200/70 p-4"
                              >
                                {editando ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                                    <input
                                      type="text"
                                      value={editFijoConcepto}
                                      onChange={(e) =>
                                        setEditFijoConcepto(e.target.value)
                                      }
                                      className="px-3.5 py-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                    />
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={editFijoImporte}
                                      onChange={(e) =>
                                        setEditFijoImporte(e.target.value)
                                      }
                                      className="px-3.5 py-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl text-right outline-none"
                                    />
                                    <input
                                      type="number"
                                      min="1"
                                      max="28"
                                      value={editFijoDia}
                                      onChange={(e) =>
                                        setEditFijoDia(e.target.value)
                                      }
                                      className="px-3.5 py-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl text-right outline-none"
                                    />
                                    <input
                                      type="text"
                                      value={editFijoEtiqueta}
                                      onChange={(e) =>
                                        setEditFijoEtiqueta(e.target.value)
                                      }
                                      placeholder="Recurso"
                                      className="px-3.5 py-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                    />
                                    <div className="sm:col-span-4 flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          guardarEdicionFijoBase(fj.id)
                                        }
                                        className="px-3.5 py-1.5 rounded-full bg-indigo-600 text-white text-[11px] font-medium cursor-pointer"
                                      >
                                        Guardar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditFijoBaseId(null)}
                                        className="px-3.5 py-1.5 rounded-full bg-[#F7F5F0] text-stone-600 text-[11px] cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                      <p className="font-medium text-stone-900">
                                        {fj.concepto}
                                      </p>
                                      <p className="text-[11px] text-stone-400">
                                        Día {fj.diaMes} · desde {fj.desdeMes}
                                        {fj.etiquetaNombre
                                          ? ` · ${fj.etiquetaNombre}`
                                          : ""}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`font-semibold text-xs ${
                                          fj.activo
                                            ? "text-rose-700"
                                            : "text-stone-400 line-through"
                                        }`}
                                      >
                                        -{eur(fj.importeBase)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => toggleFijoActivo(fj.id)}
                                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-medium cursor-pointer ${
                                          fj.activo
                                            ? "bg-amber-50 text-amber-900 border border-amber-200/80"
                                            : "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
                                        }`}
                                      >
                                        {fj.activo ? (
                                          <>
                                            <Pause className="w-3 h-3" />
                                            <span>Pausar</span>
                                          </>
                                        ) : (
                                          <>
                                            <Play className="w-3 h-3" />
                                            <span>Activar</span>
                                          </>
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditFijoBaseId(fj.id);
                                          setEditFijoConcepto(fj.concepto);
                                          setEditFijoImporte(
                                            String(fj.importeBase)
                                          );
                                          setEditFijoDia(String(fj.diaMes));
                                          setEditFijoEtiqueta(
                                            fj.etiquetaNombre
                                          );
                                        }}
                                        className="p-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/70 text-stone-500 cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFijos((prev) =>
                                            prev.filter((x) => x.id !== fj.id)
                                          )
                                        }
                                        className="p-1.5 rounded-full bg-[#FAF9F6] border border-stone-200/70 text-stone-400 hover:text-rose-600 cursor-pointer"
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
                      )}
                    </div>
                  )}

                  {subvistaEsquema === "RECURSOS" && (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                      {resumenPorEtiqueta.length === 0 ? (
                        <p className="py-8 text-center text-stone-400">
                          Sin movimientos clasificados por operario, camión,
                          empresa u obra.
                        </p>
                      ) : (
                        resumenPorEtiqueta.map((item) => (
                          <div
                            key={item.clave}
                            className="rounded-[24px] bg-white border border-stone-200/70 p-4 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="p-2 rounded-2xl bg-[#FAF9F6]">
                                {item.tipo === "CAMION" ? (
                                  <Truck className="w-4 h-4 text-sky-600" />
                                ) : item.tipo === "OPERARIO" ? (
                                  <User className="w-4 h-4 text-indigo-600" />
                                ) : item.tipo === "EMPRESA" ? (
                                  <Building2 className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Tag className="w-4 h-4 text-stone-500" />
                                )}
                              </span>
                              <div>
                                <p className="font-medium text-stone-900">
                                  {item.nombre}
                                </p>
                                <p className="text-[10px] text-stone-400">
                                  {item.tipo} · {item.movimientos} movimientos
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              {item.cobros > 0 && (
                                <span className="text-emerald-700 font-semibold">
                                  +{eur(item.cobros)}
                                </span>
                              )}
                              {item.gastos > 0 && (
                                <span className="text-rose-700 font-semibold">
                                  -{eur(item.gastos)}
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-stone-200/70">
                    <div className="flex items-center gap-3">
                      <span className="p-2.5 rounded-2xl bg-white text-indigo-600 border border-stone-200/70">
                        <Sparkles className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-base font-semibold text-stone-900">
                          {panel === "NUEVO_MOVIMIENTO" &&
                            "Centro de registro financiero"}
                          {panel === "NUEVO_POSTIT" &&
                            "Nuevo post-it visual para la agenda"}
                          {panel === "BUSCAR_CSV" &&
                            "Buscador y exportación CSV"}
                        </h3>
                        {panel === "NUEVO_MOVIMIENTO" && (
                          <p className="text-[11px] text-stone-400">
                            Registra un gasto o cobro puntual, un plan de cuotas
                            mensuales o un fijo recurrente
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPanel("NINGUNO")}
                      className="px-3.5 py-1.5 rounded-full bg-white hover:bg-stone-100 text-stone-600 border border-stone-200/80 font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cerrar</span>
                    </button>
                  </div>

                  {panel === "NUEVO_POSTIT" && (
                    <form onSubmit={crearPostIt} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-stone-500 mb-1">
                            Fecha del post-it
                          </label>
                          <input
                            type="date"
                            value={postItFecha}
                            onChange={(e) => setPostItFecha(e.target.value)}
                            className="w-full px-3.5 py-2 bg-white border border-stone-200/80 rounded-2xl outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-stone-500 mb-1">
                            Color de tarjeta
                          </label>
                          <div className="flex gap-1.5">
                            {(
                              ["AMARILLO", "AZUL", "ROSA", "VERDE"] as ColorPostIt[]
                            ).map((col) => (
                              <button
                                key={col}
                                type="button"
                                onClick={() => setPostItColor(col)}
                                className={`flex-1 py-2 rounded-2xl border text-[11px] font-medium cursor-pointer ${estiloPostIt(
                                  col
                                )} ${
                                  postItColor === col
                                    ? "ring-2 ring-indigo-500/50"
                                    : ""
                                }`}
                              >
                                {col}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-stone-500 mb-1">
                          Nota rápida
                        </label>
                        <textarea
                          rows={4}
                          value={postItTexto}
                          onChange={(e) => setPostItTexto(e.target.value)}
                          placeholder="Escribe un recordatorio, aviso de camión, operario u obra..."
                          className="w-full px-4 py-3 bg-white border border-stone-200/80 rounded-3xl outline-none text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {SUGERENCIAS_POSTIT.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => setPostItTexto(sug)}
                            className="px-3 py-1 rounded-full bg-white hover:bg-stone-100 border border-stone-200/70 text-[11px] text-stone-600 cursor-pointer"
                          >
                            + {sug}
                          </button>
                        ))}
                      </div>

                      <div
                        className={`p-4 rounded-3xl border ${estiloPostIt(
                          postItColor
                        )} flex items-center justify-between`}
                      >
                        <span className="text-xs font-medium">
                          {postItTexto.trim() ||
                            "Vista previa del post-it en el calendario"}
                        </span>
                        <span className="text-[11px] opacity-75">
                          {nombreDiaCorto(postItFecha)}
                        </span>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPanel("NINGUNO")}
                          className="px-4 py-2 rounded-full bg-white border border-stone-200/80 text-stone-600 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors cursor-pointer"
                        >
                          Guardar post-it
                        </button>
                      </div>
                    </form>
                  )}

                  {panel === "NUEVO_MOVIMIENTO" && (
                    <form
                      onSubmit={crearDesdePanel}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
                    >
                      <div className="lg:col-span-8 space-y-4">
                        <div className="grid grid-cols-3 gap-2 bg-[#EFECE6]/90 p-1.5 rounded-full border border-stone-200/60">
                          {(
                            [
                              ["SALIDA", "Gasto / Pago"],
                              ["ENTRADA", "Cobro cliente"],
                              ["FIJO", "Fijo mensual"],
                            ] as const
                          ).map(([k, lbl]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setTipoAlta(k)}
                              className={`py-2 px-3 rounded-full text-center font-medium transition-colors cursor-pointer ${
                                tipoAlta === k
                                  ? "bg-white text-indigo-700 border border-stone-200/70"
                                  : "text-stone-600 hover:text-stone-900"
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>

                        {tipoAlta === "SALIDA" && (
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                ["FACTURA_PROVEEDOR", "Factura proveedor"],
                                ["CONFIRMING", "Confirming"],
                                ["PRESTAMO", "Préstamo"],
                                ["GASTO_VARIOS", "Gasto varios"],
                              ] as const
                            ).map(([mKey, mLbl]) => (
                              <button
                                key={mKey}
                                type="button"
                                onClick={() => setAltaModSalida(mKey)}
                                className={`px-3.5 py-1.5 rounded-full text-[11px] font-medium cursor-pointer border transition-colors ${
                                  altaModSalida === mKey
                                    ? "bg-stone-900 text-white border-stone-900"
                                    : "bg-white text-stone-600 border-stone-200/80 hover:bg-stone-50"
                                }`}
                              >
                                {mLbl}
                              </button>
                            ))}
                          </div>
                        )}

                        {tipoAlta === "ENTRADA" && (
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                ["TRANSFERENCIA", "Transferencia"],
                                ["PAGARE", "Pagaré"],
                                ["CONFIRMACION_PAGO", "Confirmación"],
                              ] as const
                            ).map(([mKey, mLbl]) => (
                              <button
                                key={mKey}
                                type="button"
                                onClick={() => setAltaModEntrada(mKey)}
                                className={`px-3.5 py-1.5 rounded-full text-[11px] font-medium cursor-pointer border transition-colors ${
                                  altaModEntrada === mKey
                                    ? "bg-stone-900 text-white border-stone-900"
                                    : "bg-white text-stone-600 border-stone-200/80 hover:bg-stone-50"
                                }`}
                              >
                                {mLbl}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-white border border-stone-200/70 rounded-[28px] p-4 sm:p-5">
                          {tipoAlta === "FIJO" ? (
                            <>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Mes de inicio
                                </label>
                                <input
                                  type="month"
                                  value={altaFecha.slice(0, 7)}
                                  onChange={(e) =>
                                    setAltaFecha(
                                      `${e.target.value || mesActual}-${String(
                                        altaDiaFijoMes
                                      ).padStart(2, "0")}`
                                    )
                                  }
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Día de cargo cada mes (1–28)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={28}
                                  value={altaDiaFijoMes}
                                  onChange={(e) =>
                                    setAltaDiaFijoMes(
                                      Math.min(
                                        28,
                                        Math.max(1, Number(e.target.value) || 1)
                                      )
                                    )
                                  }
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none font-semibold text-right"
                                />
                              </div>
                            </>
                          ) : (
                            <div>
                              <label className="block text-[11px] text-stone-400 mb-1">
                                Fecha de vencimiento / cobro
                              </label>
                              <input
                                type="date"
                                value={altaFecha}
                                onChange={(e) => setAltaFecha(e.target.value)}
                                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                              />
                            </div>
                          )}

                          {tipoAlta === "ENTRADA" ? (
                            <div>
                              <label className="block text-[11px] text-stone-400 mb-1">
                                Cliente / Empresa
                              </label>
                              {usarBd && catalogoClientes.length > 0 ? (
                                <select
                                  value={altaCliente}
                                  onChange={(e) => setAltaCliente(e.target.value)}
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                >
                                  <option value="">
                                    Seleccionar cliente...
                                  </option>
                                  {catalogoClientes.map((cli) => (
                                    <option key={cli} value={cli}>
                                      {cli}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={altaCliente}
                                  onChange={(e) => setAltaCliente(e.target.value)}
                                  placeholder="Nombre del cliente"
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                />
                              )}
                            </div>
                          ) : (
                            <div>
                              <label className="block text-[11px] text-stone-400 mb-1">
                                {tipoAlta === "FIJO"
                                  ? "Concepto fijo mensual"
                                  : "Concepto / Proveedor"}
                              </label>
                              <input
                                type="text"
                                value={altaConcepto}
                                onChange={(e) => setAltaConcepto(e.target.value)}
                                placeholder={
                                  tipoAlta === "FIJO"
                                    ? "Ej. Gasoil, Alquiler nave, Seguro..."
                                    : "Ej. Taller, Material, Nómina..."
                                }
                                className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                              />
                            </div>
                          )}

                          <div className="sm:col-span-2">
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] text-stone-400">
                                Importe (€)
                              </label>
                              <div className="flex items-center gap-1">
                                {IMPORTES_RAPIDOS.map((impStr) => (
                                  <button
                                    key={impStr}
                                    type="button"
                                    onClick={() => setAltaImporte(impStr)}
                                    className="px-2.5 py-0.5 rounded-full bg-[#FAF9F6] hover:bg-indigo-50/70 border border-stone-200/70 text-[10px] text-stone-600 cursor-pointer"
                                  >
                                    {impStr}€
                                  </button>
                                ))}
                              </div>
                            </div>
                            <input
                              type="number"
                              step="0.01"
                              value={altaImporte}
                              onChange={(e) => setAltaImporte(e.target.value)}
                              placeholder="0,00"
                              className="w-full px-4 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none text-base font-semibold text-stone-900"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-stone-400 mb-1">
                              Clasificar por recurso
                            </label>
                            <select
                              value={altaEtiquetaTipo}
                              onChange={(e) =>
                                setAltaEtiquetaTipo(
                                  e.target.value as TipoEtiqueta
                                )
                              }
                              className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                            >
                              <option value="GENERAL">General</option>
                              <option value="OPERARIO">Operario</option>
                              <option value="CAMION">Camión / Vehículo</option>
                              <option value="EMPRESA">Empresa / Cliente</option>
                              <option value="OBRA">Obra / Proyecto</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] text-stone-400 mb-1">
                              Nombre del recurso / categoría
                            </label>
                            <input
                              type="text"
                              value={altaEtiquetaNombre}
                              onChange={(e) =>
                                setAltaEtiquetaNombre(e.target.value)
                              }
                              placeholder="Ej. Camión 2, Hacienda, Nóminas..."
                              className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                            />
                          </div>

                          {tipoAlta === "ENTRADA" && (
                            <>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  N.º factura
                                </label>
                                <input
                                  type="text"
                                  value={altaFactura}
                                  onChange={(e) =>
                                    setAltaFactura(e.target.value)
                                  }
                                  placeholder="FAC-001"
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Estado inicial
                                </label>
                                <select
                                  value={altaEstadoEntrada}
                                  onChange={(e) =>
                                    setAltaEstadoEntrada(
                                      e.target.value as EstadoEntrada
                                    )
                                  }
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                >
                                  <option value="PENDIENTE">PENDIENTE</option>
                                  <option value="PARCIAL">PARCIAL</option>
                                  <option value="CONFIRMADO">
                                    CONFIRMADO
                                  </option>
                                  <option value="COBRADO">COBRADO</option>
                                </select>
                              </div>
                            </>
                          )}

                          {tipoAlta === "SALIDA" && (
                            <>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Referencia / nota
                                </label>
                                <input
                                  type="text"
                                  value={altaReferencia}
                                  onChange={(e) =>
                                    setAltaReferencia(e.target.value)
                                  }
                                  placeholder="Ref. o nota"
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Estado inicial
                                </label>
                                <select
                                  value={altaEstadoSalida}
                                  onChange={(e) =>
                                    setAltaEstadoSalida(
                                      e.target.value as EstadoSalida
                                    )
                                  }
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                >
                                  <option value="PENDIENTE">PENDIENTE</option>
                                  <option value="PARCIAL">PARCIAL</option>
                                  <option value="PAGADO">PAGADO</option>
                                  <option value="APLAZADO">APLAZADO</option>
                                </select>
                              </div>
                            </>
                          )}

                          {tipoAlta !== "FIJO" && (
                            <>
                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Cuota / plazo (opcional)
                                </label>
                                <input
                                  type="text"
                                  value={altaPlazoTexto}
                                  onChange={(e) =>
                                    setAltaPlazoTexto(e.target.value)
                                  }
                                  placeholder="Ej. Cuota 1/6, Primer pago..."
                                  className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Repetir meses (1–24)
                                </label>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    min={1}
                                    max={24}
                                    value={altaMesesRepetir}
                                    onChange={(e) =>
                                      setAltaMesesRepetir(
                                        Math.min(
                                          24,
                                          Math.max(
                                            1,
                                            Number(e.target.value) || 1
                                          )
                                        )
                                      )
                                    }
                                    className="w-16 px-2.5 py-1.5 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none text-right font-semibold"
                                  />
                                  {[1, 3, 6, 12].map((nMes) => (
                                    <button
                                      key={nMes}
                                      type="button"
                                      onClick={() => setAltaMesesRepetir(nMes)}
                                      className={`px-2.5 py-1.5 rounded-full text-[10px] font-medium cursor-pointer ${
                                        altaMesesRepetir === nMes
                                          ? "bg-indigo-600 text-white"
                                          : "bg-[#FAF9F6] text-stone-600 border border-stone-200/70"
                                      }`}
                                    >
                                      {nMes === 1 ? "1x" : `${nMes}m`}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {((tipoAlta === "ENTRADA" &&
                                altaEstadoEntrada === "PARCIAL") ||
                                (tipoAlta === "SALIDA" &&
                                  altaEstadoSalida === "PARCIAL")) && (
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] text-stone-400 mb-1">
                                    Importe ya cubierto (€)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={altaCubierto}
                                    onChange={(e) =>
                                      setAltaCubierto(e.target.value)
                                    }
                                    className="w-full px-3.5 py-2 bg-[#FAF9F6] border border-stone-200/80 rounded-2xl outline-none"
                                  />
                                </div>
                              )}

                              <div className="sm:col-span-2">
                                <label className="block text-[11px] text-stone-400 mb-1">
                                  Documento adjunto (opcional)
                                </label>
                                <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#FAF9F6] border border-dashed border-stone-300/80 rounded-2xl text-stone-500 cursor-pointer w-full">
                                  <FileUp className="w-4 h-4 shrink-0 text-indigo-600" />
                                  <span className="truncate">
                                    {altaAdjunto
                                      ? altaAdjunto.nombre
                                      : "Seleccionar PDF o imagen"}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*,application/pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const fFile = e.target.files?.[0];
                                      if (!fFile) return;
                                      void leerDoc(fFile)
                                        .then(setAltaAdjunto)
                                        .catch(() =>
                                          setAlerta(
                                            "No se pudo leer el adjunto."
                                          )
                                        );
                                    }}
                                  />
                                </label>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-4 rounded-[28px] border border-stone-200/70 bg-white p-5 space-y-4">
                        <div>
                          <span className="text-[10px] font-medium text-stone-400 block">
                            Resumen del movimiento
                          </span>
                          <h4 className="text-sm font-semibold text-stone-900 mt-0.5 truncate">
                            {tipoAlta === "ENTRADA"
                              ? altaCliente.trim() || "Cobro a cliente"
                              : altaConcepto.trim() ||
                                (tipoAlta === "FIJO"
                                  ? "Fijo mensual"
                                  : "Gasto / pago")}
                          </h4>
                          <p className="text-[11px] text-stone-400">
                            {tipoAlta === "FIJO"
                              ? `Cada mes el día ${altaDiaFijoMes} desde ${altaFecha.slice(
                                  0,
                                  7
                                )}`
                              : `${nombreDiaCorto(altaFecha)} · ${
                                  altaMesesRepetir > 1
                                    ? `${altaMesesRepetir} meses`
                                    : "1 registro"
                                }`}
                          </p>
                        </div>

                        <div className="space-y-2 border-y border-stone-100 py-3">
                          <div className="flex items-center justify-between">
                            <span className="text-stone-400">
                              Importe unitario
                            </span>
                            <strong className="text-stone-900 font-semibold">
                              {eur(importeAltaNum)}
                            </strong>
                          </div>
                          {tipoAlta !== "FIJO" && (
                            <>
                              <div className="flex items-center justify-between">
                                <span className="text-stone-400">
                                  Cubierto inicial
                                </span>
                                <strong className="text-emerald-700 font-semibold">
                                  {eur(cubiertoAltaPreview)}
                                </strong>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-stone-400">
                                  Pendiente inicial
                                </span>
                                <strong className="text-rose-700 font-semibold">
                                  {eur(pendienteAltaPreview)}
                                </strong>
                              </div>
                              <div className="flex items-center justify-between pt-1.5 border-t border-stone-100">
                                <span className="font-medium text-stone-700">
                                  Total programado
                                </span>
                                <strong className="text-sm font-semibold text-stone-900">
                                  {eur(importeAltaNum * altaMesesRepetir)}
                                </strong>
                              </div>
                            </>
                          )}
                        </div>

                        <div className="flex flex-col gap-2">
                          <button
                            type="submit"
                            className="w-full py-2.5 px-4 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors cursor-pointer"
                          >
                            Guardar{" "}
                            {altaMesesRepetir > 1 && tipoAlta !== "FIJO"
                              ? `(${altaMesesRepetir} meses)`
                              : "registro"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPanel("NINGUNO")}
                            className="w-full py-2 px-4 rounded-full bg-[#FAF9F6] hover:bg-stone-100 border border-stone-200/80 text-stone-600 font-medium transition-colors cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {panel === "BUSCAR_CSV" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            placeholder="Buscar por concepto, operario, camión..."
                            className="px-3.5 py-2 bg-white border border-stone-200/80 rounded-full w-64 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setSoloPendientes((v) => !v)}
                            className={`px-3.5 py-1.5 rounded-full text-[11px] cursor-pointer ${
                              soloPendientes
                                ? "bg-amber-100 text-amber-900 font-medium"
                                : "bg-white text-stone-600 border border-stone-200/80"
                            }`}
                          >
                            Solo pendientes
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              exportarCsv(`cobros-${fechaHoy}.csv`, [
                                [
                                  "Cliente",
                                  "Factura",
                                  "Etiqueta",
                                  "Fecha",
                                  "Importe",
                                  "Estado",
                                ],
                                ...entradas.map((e) => [
                                  e.cliente,
                                  e.factura,
                                  e.etiquetaNombre,
                                  e.fecha,
                                  String(e.importe),
                                  e.estado,
                                ]),
                              ])
                            }
                            className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-medium cursor-pointer"
                          >
                            CSV Cobros
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              exportarCsv(`gastos-${fechaHoy}.csv`, [
                                [
                                  "Concepto",
                                  "Tipo",
                                  "Etiqueta",
                                  "Fecha",
                                  "Importe",
                                  "Estado",
                                ],
                                ...salidas.map((s) => [
                                  s.concepto,
                                  s.etiquetaTipo,
                                  s.etiquetaNombre,
                                  s.fecha,
                                  String(s.importe),
                                  s.estado,
                                ]),
                              ])
                            }
                            className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200/80 font-medium cursor-pointer"
                          >
                            CSV Gastos
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-stone-100 max-h-80 overflow-y-auto bg-white rounded-[24px] border border-stone-200/70 px-3">
                        {eventosBuscadorCsv.length === 0 ? (
                          <p className="py-6 text-center text-stone-400">
                            Sin resultados.
                          </p>
                        ) : (
                          eventosBuscadorCsv.map((ev) => (
                            <div
                              key={`all-${ev.id}`}
                              onClick={() => {
                                setDiaSeleccionado(ev.fecha);
                                setMesActual(ev.fecha.slice(0, 7));
                                setPanel("NINGUNO");
                              }}
                              className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#FAF9F6] px-2 rounded-2xl cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-stone-900 truncate">
                                  {ev.titulo}
                                </p>
                                <p className="text-[11px] text-stone-400">
                                  {nombreDiaCorto(ev.fecha)} ·{" "}
                                  {ev.etiquetaNombre} · {ev.estadoTexto}
                                </p>
                              </div>
                              <span
                                className={`font-semibold shrink-0 ${
                                  ev.tipo === "ENTRADA"
                                    ? "text-emerald-700"
                                    : "text-rose-700"
                                }`}
                              >
                                {ev.tipo === "ENTRADA" ? "+" : "-"}
                                {eur(ev.pendiente)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}