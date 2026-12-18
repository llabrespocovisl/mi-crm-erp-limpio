"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  Calendar as CalendarIcon,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Download,
  FileUp,
  Filter,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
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

const STORAGE_KEY = "control_financiero_agenda_v2";

type ModalidadSalida =
  | "FACTURA_PROVEEDOR"
  | "CONFIRMING"
  | "PRESTAMO"
  | "GASTO_VARIOS";
type ModalidadEntrada =
  | "TRANSFERENCIA"
  | "PAGARE"
  | "CONFIRMACION_PAGO";
type EstadoSalida = "PENDIENTE" | "PARCIAL" | "PAGADO";
type EstadoEntrada = "PENDIENTE" | "PARCIAL" | "CONFIRMADO" | "COBRADO";
type TipoEtiqueta = "GENERAL" | "OPERARIO" | "CAMION" | "EMPRESA" | "OBRA";
type ColorPostIt = "AMARILLO" | "AZUL" | "ROSA" | "VERDE";

type PanelEmergente =
  | "NINGUNO"
  | "NUEVO_MOVIMIENTO"
  | "NUEVO_POSTIT"
  | "CONSULTAS"
  | "BUSCAR_CSV";

type VistaConsulta =
  | "TODOS_GASTOS"
  | "FIJOS"
  | "RECURSOS"
  | "MESES"
  | "ANUAL"
  | "RANGO";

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

interface ItemDia {
  id: string;
  tipo: "ENTRADA" | "SALIDA";
  origen: "FIJO" | "PAGO" | "COBRO";
  fecha: string;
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

function obtenerMesHoy(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function obtenerFechaHoy(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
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
  if (color === "AZUL") return "bg-sky-100 text-sky-900 border-sky-200";
  if (color === "ROSA") return "bg-rose-100 text-rose-900 border-rose-200";
  if (color === "VERDE")
    return "bg-emerald-100 text-emerald-900 border-emerald-200";
  return "bg-amber-100 text-amber-900 border-amber-200";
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
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;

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
  const [fechaHoy, setFechaHoy] = useState<string>(obtenerFechaHoy);
  const [mesActual, setMesActual] = useState<string>(obtenerMesHoy);
  const [diaSeleccionado, setDiaSeleccionado] = useState<string>(obtenerFechaHoy);

  // Paso 5: Selección múltiple de días en calendario
  const [modoMultiseleccion, setModoMultiseleccion] = useState<boolean>(false);
  const [diasSeleccionados, setDiasSeleccionados] = useState<string[]>([]);
  const [lotePostItTexto, setLotePostItTexto] = useState<string>("");

  const [panel, setPanel] = useState<PanelEmergente>("NINGUNO");
  const [vistaConsulta, setVistaConsulta] =
    useState<VistaConsulta>("TODOS_GASTOS");

  // Estado inicial en 0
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

  // Filtros en consultas y buscador
  const [busqueda, setBusqueda] = useState<string>("");
  const [soloPendientes, setSoloPendientes] = useState<boolean>(false);
  const [filtroTipoMov, setFiltroTipoMov] = useState<
    "TODOS" | "ENTRADA" | "SALIDA"
  >("TODOS");
  const [filtroEtiquetaTipo, setFiltroEtiquetaTipo] = useState<
    TipoEtiqueta | "TODAS"
  >("TODAS");
  const [anioConsulta, setAnioConsulta] = useState<string>(() =>
    obtenerFechaHoy().slice(0, 4)
  );
  const [rangoDesde, setRangoDesde] = useState<string>(() =>
    `${obtenerFechaHoy().slice(0, 7)}-01`
  );
  const [rangoHasta, setRangoHasta] = useState<string>(obtenerFechaHoy);

  // Formulario Movimiento (Paso 1 ampliado)
  const [tipoAlta, setTipoAlta] = useState<"ENTRADA" | "SALIDA" | "FIJO">(
    "SALIDA"
  );
  const [altaFecha, setAltaFecha] = useState<string>(obtenerFechaHoy);
  const [altaCliente, setAltaCliente] = useState<string>("");
  const [altaFactura, setAltaFactura] = useState<string>("");
  const [altaConcepto, setAltaConcepto] = useState<string>("");
  const [altaReferencia, setAltaReferencia] = useState<string>("");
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

  // Formulario Post-it (Paso 2 ampliado)
  const [postItTexto, setPostItTexto] = useState<string>("");
  const [postItColor, setPostItColor] = useState<ColorPostIt>("AMARILLO");
  const [postItFecha, setPostItFecha] = useState<string>(obtenerFechaHoy);

  // Parcial / Edición en agenda lateral
  const [parcialTarget, setParcialTarget] = useState<string | null>(null);
  const [parcialMonto, setParcialMonto] = useState<string>("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState<string>("");
  const [editFecha, setEditFecha] = useState<string>("");
  const [editTotal, setEditTotal] = useState<string>("");
  const [editCubierto, setEditCubierto] = useState<string>("0");
  const [editDiaFijo, setEditDiaFijo] = useState<string>("25");
  const [editEtiquetaNombre, setEditEtiquetaNombre] = useState<string>("");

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
    const hoy = obtenerFechaHoy();
    setFechaHoy(hoy);
    setDiaSeleccionado(hoy);
    setAltaFecha(hoy);
    setPostItFecha(hoy);
    setRangoHasta(hoy);
    setRangoDesde(`${hoy.slice(0, 7)}-01`);
    setAnioConsulta(hoy.slice(0, 4));

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.saldoBanco === "number") setSaldoBanco(p.saldoBanco);
        if (typeof p.usarBd === "boolean") setUsarBd(p.usarBd);
        if (Array.isArray(p.fijos)) setFijos(p.fijos);
        if (p.ajustesFijos && typeof p.ajustesFijos === "object")
          setAjustesFijos(p.ajustesFijos);
        if (Array.isArray(p.salidas)) setSalidas(p.salidas);
        if (Array.isArray(p.entradas)) setEntradas(p.entradas);
        if (Array.isArray(p.postIts)) setPostIts(p.postIts);
      }
    } catch {
      // Ignora
    } finally {
      setHidratado(true);
    }
    void sincronizarBd(hoy);
  }, [sincronizarBd]);

  useEffect(() => {
    if (!hidratado || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          saldoBanco,
          usarBd,
          fijos,
          ajustesFijos,
          salidas,
          entradas,
          postIts,
        })
      );
    } catch {
      setAlerta("Archivo demasiado grande para guardarlo en local.");
    }
  }, [
    hidratado,
    saldoBanco,
    usarBd,
    fijos,
    ajustesFijos,
    salidas,
    entradas,
    postIts,
  ]);

  const mesesDisponibles = useMemo(() => {
    const s = new Set<string>([mesActual]);
    entradas.forEach((e) => e.fecha && s.add(e.fecha.slice(0, 7)));
    salidas.forEach((p) => p.fecha && s.add(p.fecha.slice(0, 7)));
    fijos.forEach((f) => f.desdeMes && s.add(f.desdeMes));
    return Array.from(s).sort();
  }, [entradas, salidas, fijos, mesActual]);

  const aniosDisponibles = useMemo(() => {
    const s = new Set<string>([fechaHoy.slice(0, 4), anioConsulta]);
    mesesDisponibles.forEach((m) => s.add(m.slice(0, 4)));
    return Array.from(s).sort();
  }, [mesesDisponibles, fechaHoy, anioConsulta]);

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

      const cobradoMes = Number(
        entradasMes
          .reduce(
            (a, b) => a + (b.estado === "COBRADO" ? b.importe : b.cobrado || 0),
            0
          )
          .toFixed(2)
      );

      const pagadoMes = Number(
        (
          fijosMes.reduce((a, b) => a + b.cubierto, 0) +
          salidasMes.reduce(
            (a, b) => a + (b.estado === "PAGADO" ? b.importe : b.pagado || 0),
            0
          )
        ).toFixed(2)
      );

      return {
        mes,
        fijosMes,
        salidasMes,
        entradasMes,
        porPagar,
        porCobrar,
        cobradoMes,
        pagadoMes,
        netoMes: Number((porCobrar - porPagar).toFixed(2)),
      };
    });

    let corr = saldoBanco;
    return base.map((m) => {
      corr = Number((corr + m.netoMes).toFixed(2));
      return { ...m, cierre: corr };
    });
  }, [mesesDisponibles, fijos, ajustesFijos, salidas, entradas, saldoBanco]);

  const datosMes = useMemo(() => {
    return (
      proyeccionMeses.find((m) => m.mes === mesActual) || {
        mes: mesActual,
        fijosMes: [],
        salidasMes: [],
        entradasMes: [],
        porPagar: 0,
        porCobrar: 0,
        cobradoMes: 0,
        pagadoMes: 0,
        netoMes: 0,
        cierre: saldoBanco,
      }
    );
  }, [proyeccionMeses, mesActual, saldoBanco]);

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

  const resumenSemanal = useMemo(() => {
    const prox7 = todosLosEventos.filter((ev) => {
      const d = diasEntre(ev.fecha, fechaHoy);
      return d >= 0 && d <= 7;
    });
    const entra = prox7
      .filter((x) => x.tipo === "ENTRADA" && !x.completado)
      .reduce((a, b) => a + b.pendiente, 0);
    const sale = prox7
      .filter((x) => x.tipo === "SALIDA" && !x.completado)
      .reduce((a, b) => a + b.pendiente, 0);
    return {
      cantidad: prox7.length,
      entra,
      sale,
      neto: Number((entra - sale).toFixed(2)),
    };
  }, [todosLosEventos, fechaHoy]);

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

  const eventosFiltrados = useMemo(() => {
    return todosLosEventos.filter((ev) => {
      if (soloPendientes && ev.completado) return false;
      if (filtroTipoMov !== "TODOS" && ev.tipo !== filtroTipoMov) return false;
      if (
        filtroEtiquetaTipo !== "TODAS" &&
        ev.etiquetaTipo !== filtroEtiquetaTipo
      )
        return false;
      if (vistaConsulta === "TODOS_GASTOS" && ev.tipo !== "SALIDA")
        return false;
      if (vistaConsulta === "FIJOS" && ev.origen !== "FIJO") return false;
      if (vistaConsulta === "ANUAL" && !ev.fecha.startsWith(`${anioConsulta}-`))
        return false;
      if (vistaConsulta === "RANGO") {
        if (rangoDesde && ev.fecha < rangoDesde) return false;
        if (rangoHasta && ev.fecha > rangoHasta) return false;
      }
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
    filtroTipoMov,
    filtroEtiquetaTipo,
    vistaConsulta,
    anioConsulta,
    rangoDesde,
    rangoHasta,
    busqueda,
  ]);

  const resumenFiltroActual = useMemo(() => {
    const cobros = eventosFiltrados
      .filter((x) => x.tipo === "ENTRADA")
      .reduce((a, b) => a + b.importeTotal, 0);
    const gastos = eventosFiltrados
      .filter((x) => x.tipo === "SALIDA")
      .reduce((a, b) => a + b.importeTotal, 0);
    return {
      cobros,
      gastos,
      neto: Number((cobros - gastos).toFixed(2)),
    };
  }, [eventosFiltrados]);

  function cambiarMes(delta: number) {
    const [yStr, mStr] = mesActual.split("-");
    const d = new Date(
      Date.UTC(
        Number(yStr) || new Date().getFullYear(),
        (Number(mStr) || new Date().getMonth() + 1) - 1 + delta,
        1
      )
    );
    const nuevoMes = `${d.getUTCFullYear()}-${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}`;
    setMesActual(nuevoMes);
    setDiaSeleccionado(`${nuevoMes}-01`);
  }

  function irAHoy() {
    const hoy = obtenerFechaHoy();
    setFechaHoy(hoy);
    setMesActual(hoy.slice(0, 7));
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

  function aplicarPostItEnLote() {
    if (!lotePostItTexto.trim() || diasSeleccionados.length === 0) return;
    const texto = lotePostItTexto.trim();
    const baseTime = Date.now();
    setPostIts((prev) => [
      ...prev,
      ...diasSeleccionados.map((f, idx) => ({
        id: `pi-lote-${baseTime}-${idx}`,
        fecha: f,
        texto,
        color: postItColor,
      })),
    ]);
    setLotePostItTexto("");
  }

  function completarEventosDiasSeleccionados() {
    if (diasSeleccionados.length === 0) return;
    const setDias = new Set(diasSeleccionados);

    setEntradas((prev) =>
      prev.map((c) => {
        if (!setDias.has(c.fecha) || c.estado === "COBRADO") return c;
        const falta = pendienteEntrada(c);
        if (falta > 0) setSaldoBanco((s) => Number((s + falta).toFixed(2)));
        return { ...c, estado: "COBRADO", cobrado: c.importe };
      })
    );

    setSalidas((prev) =>
      prev.map((p) => {
        if (!setDias.has(p.fecha) || p.estado === "PAGADO") return p;
        const falta = pendienteSalida(p);
        if (falta > 0) setSaldoBanco((s) => Number((s - falta).toFixed(2)));
        return { ...p, estado: "PAGADO", pagado: p.importe };
      })
    );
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
      setEntradas((prev) => [
        ...prev,
        {
          ...item.cobro!,
          id: `en-${Date.now()}`,
          factura: `${item.cobro!.factura}-COPIA`,
          cobrado: 0,
          estado: "PENDIENTE",
        },
      ]);
    } else if (item.origen === "PAGO" && item.pago) {
      setSalidas((prev) => [
        ...prev,
        {
          ...item.pago!,
          id: `sl-${Date.now()}`,
          concepto: `${item.pago!.concepto} (copia)`,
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
    const f = fechaValida(altaFecha, diaSeleccionado);
    const etqNombre =
      altaEtiquetaNombre.trim() ||
      (tipoAlta === "ENTRADA" ? altaCliente.trim() : altaConcepto.trim());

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
      if (cob > 0) setSaldoBanco((s) => Number((s + cob).toFixed(2)));
      setEntradas((prev) => [
        ...prev,
        {
          id: `en-${Date.now()}`,
          cliente: altaCliente.trim().toUpperCase(),
          factura: altaFactura.trim() || `FAC-${f.slice(0, 4)}`,
          referencia: altaReferencia.trim(),
          modalidad: altaModEntrada,
          fecha: f,
          importe: imp,
          cobrado: cob,
          estado: est,
          etiquetaTipo: altaEtiquetaTipo,
          etiquetaNombre: etqNombre.toUpperCase(),
          adjunto: altaAdjunto,
        },
      ]);
      setDiaSeleccionado(f);
      setMesActual(f.slice(0, 7));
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
      if (pag > 0) setSaldoBanco((s) => Number((s - pag).toFixed(2)));
      setSalidas((prev) => [
        ...prev,
        {
          id: `sl-${Date.now()}`,
          modalidad: altaModSalida,
          concepto: altaConcepto.trim(),
          referencia: altaReferencia.trim() || etiquetaSalida(altaModSalida),
          fecha: f,
          importe: imp,
          pagado: pag,
          estado: est,
          etiquetaTipo: altaEtiquetaTipo,
          etiquetaNombre: etqNombre.toUpperCase(),
          adjunto: altaAdjunto,
        },
      ]);
      setDiaSeleccionado(f);
      setMesActual(f.slice(0, 7));
    } else {
      if (!altaConcepto.trim()) return;
      setFijos((prev) => [
        ...prev,
        {
          id: `fj-${Date.now()}`,
          concepto: altaConcepto.trim(),
          importeBase: imp,
          diaMes: Math.min(28, Math.max(1, Number(f.slice(8, 10)) || 25)),
          desdeMes: f.slice(0, 7),
          etiquetaTipo: altaEtiquetaTipo,
          etiquetaNombre: etqNombre.toUpperCase(),
          activo: true,
        },
      ]);
    }

    setAltaCliente("");
    setAltaFactura("");
    setAltaConcepto("");
    setAltaReferencia("");
    setAltaImporte("");
    setAltaCubierto("");
    setAltaEtiquetaNombre("");
    setAltaAdjunto(undefined);
    setPanel("NINGUNO");
  }

  function vaciarTodo() {
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    setSaldoBanco(0);
    setFijos([]);
    setAjustesFijos({});
    setSalidas([]);
    setEntradas([]);
    setPostIts([]);
    setDiasSeleccionados([]);
    setAlerta(null);
  }

  function abrirConsulta(vista: VistaConsulta) {
    setVistaConsulta(vista);
    setPanel("CONSULTAS");
  }

  const totalCobrosMes = datosMes.cobradoMes + datosMes.porCobrar;
  const totalPagosMes = datosMes.pagadoMes + datosMes.porPagar;
  const balanceMes = Number((totalCobrosMes - totalPagosMes).toFixed(2));
  const nombreMesActivo = NOMBRES_MESES[Number(mesActual.slice(5, 7)) - 1];

  return (
    <ModuloShell titulo="Control financiero" soloOperarioPermitido={false}>
      <div
        className={`${plusJakarta.className} font-normal space-y-4 tabular-nums text-slate-800`}
      >
        {alerta && (
          <div className="bg-amber-50 rounded-2xl px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between">
            <span>{alerta}</span>
            <button
              type="button"
              onClick={() => setAlerta(null)}
              className="p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* BARRA SUPERIOR COMPACTA */}
        <section className="flex flex-wrap items-center justify-between gap-2.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAltaFecha(diaSeleccionado);
                setPanel("NUEVO_MOVIMIENTO");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPostItFecha(diaSeleccionado);
                setPanel("NUEVO_POSTIT");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 font-medium cursor-pointer"
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>Post-it</span>
            </button>

            <button
              type="button"
              onClick={irAHoy}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Hoy
            </button>

            <button
              type="button"
              onClick={() => abrirConsulta("TODOS_GASTOS")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              <span>Consultas</span>
            </button>

            <button
              type="button"
              onClick={() => abrirConsulta("FIJOS")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5 text-slate-500" />
              <span>Fijos ({fijos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setPanel("BUSCAR_CSV")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-slate-500" />
              <span>Buscar / CSV</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
              <Wallet className="w-3.5 h-3.5 text-indigo-600" />
              <span className="text-slate-500">Banco:</span>
              <input
                type="number"
                step="0.01"
                value={saldoBanco}
                onChange={(e) => setSaldoBanco(Number(e.target.value) || 0)}
                className="w-24 bg-transparent text-right font-semibold text-slate-900 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setUsarBd((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 text-[11px] text-slate-700 cursor-pointer"
            >
              <Database className="w-3 h-3 text-emerald-700" />
              <span>{usarBd ? `BD (${catalogoClientes.length})` : "Manual"}</span>
            </button>

            <button
              type="button"
              onClick={() => void sincronizarBd(fechaHoy)}
              disabled={sincronizando}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Actualizar clientes"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${sincronizando ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={vaciarTodo}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 cursor-pointer"
              title="Vaciar a 0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* PASO 4: TARJETAS DEL MES COMO BOTONES INTERACTIVOS + EXPLICACIÓN DE BALANCE */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setFiltroTipoMov("ENTRADA");
              abrirConsulta("MESES");
            }}
            className="bg-white hover:bg-emerald-50/40 rounded-2xl border border-slate-200/80 hover:border-emerald-300 p-3.5 shadow-xs text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-emerald-700 font-medium">
                Total cobros · {nombreMesActivo}
              </p>
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 opacity-70 group-hover:opacity-100" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mt-0.5">
              {eur(totalCobrosMes)}
            </p>
            <p className="text-[11px] text-slate-500">
              Pendiente: {eur(datosMes.porCobrar)} · Ver cobros →
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFiltroTipoMov("SALIDA");
              abrirConsulta("TODOS_GASTOS");
            }}
            className="bg-white hover:bg-rose-50/40 rounded-2xl border border-slate-200/80 hover:border-rose-300 p-3.5 shadow-xs text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-rose-700 font-medium">
                Total gastos · {nombreMesActivo}
              </p>
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 opacity-70 group-hover:opacity-100" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mt-0.5">
              {eur(totalPagosMes)}
            </p>
            <p className="text-[11px] text-slate-500">
              Pendiente: {eur(datosMes.porPagar)} · Ver gastos →
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFiltroTipoMov("TODOS");
              abrirConsulta("MESES");
            }}
            className="bg-white hover:bg-indigo-50/40 rounded-2xl border border-slate-200/80 hover:border-indigo-300 p-3.5 shadow-xs text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-indigo-700 font-medium">
                Balance del mes
              </p>
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600 opacity-70 group-hover:opacity-100" />
            </div>
            <p
              className={`text-xl font-semibold mt-0.5 ${
                balanceMes >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {balanceMes >= 0 ? "+" : ""}
              {eur(balanceMes)}
            </p>
            <p className="text-[11px] text-slate-500">
              Cobros menos gastos del mes ({balanceMes >= 0 ? "superávit" : "déficit"})
            </p>
          </button>

          <button
            type="button"
            onClick={() => abrirConsulta("ANUAL")}
            className="bg-white hover:bg-sky-50/40 rounded-2xl border border-slate-200/80 hover:border-sky-300 p-3.5 shadow-xs text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-sky-700 font-medium">
                Saldo estimado fin de mes
              </p>
              <Wallet className="w-3.5 h-3.5 text-sky-600 opacity-70 group-hover:opacity-100" />
            </div>
            <p className="text-xl font-semibold text-slate-900 mt-0.5">
              {eur(datosMes.cierre)}
            </p>
            <p className="text-[11px] text-slate-500">
              Banco hoy: {eur(saldoBanco)} · Ver anual →
            </p>
          </button>
        </section>

        {/* CALENDARIO + AGENDA LATERAL */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <section className="xl:col-span-8 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                  <CalendarIcon className="w-4 h-4" />
                </span>
                <h2 className="text-base font-semibold text-slate-900">
                  {nombreMesLargo(mesActual)}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* PASO 5: ACTIVAR MULTISELECCIÓN */}
                <button
                  type="button"
                  onClick={() => {
                    setModoMultiseleccion((v) => {
                      const next = !v;
                      if (next && !diasSeleccionados.includes(diaSeleccionado)) {
                        setDiasSeleccionados([diaSeleccionado]);
                      }
                      return next;
                    });
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] cursor-pointer ${
                    modoMultiseleccion
                      ? "bg-indigo-600 text-white font-medium"
                      : "bg-slate-100 hover:bg-slate-200 text-slate-700"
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
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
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
                      className={`px-2.5 py-1 rounded-xl text-[11px] cursor-pointer ${
                        mesActual === m
                          ? "bg-slate-900 text-white font-medium"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {NOMBRES_MESES[Number(m.slice(5, 7)) - 1]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => cambiarMes(1)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* BARRA DE TAREAS EN LOTE PARA DÍAS SELECCIONADOS */}
            {modoMultiseleccion && (
              <div className="rounded-2xl bg-indigo-50/90 border border-indigo-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                  <span className="font-semibold text-indigo-950">
                    {diasSeleccionados.length} días marcados:
                  </span>
                  <input
                    type="text"
                    value={lotePostItTexto}
                    onChange={(e) => setLotePostItTexto(e.target.value)}
                    placeholder="Añadir post-it a todos los días marcados..."
                    className="px-3 py-1.5 bg-white border border-indigo-200 rounded-xl flex-1 min-w-[180px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={aplicarPostItEnLote}
                    className="px-3 py-1.5 rounded-xl bg-amber-300 hover:bg-amber-400 text-amber-950 font-medium cursor-pointer"
                  >
                    + Post-it en lote
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={completarEventosDiasSeleccionados}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer"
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
                    className="px-2.5 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-200 cursor-pointer"
                  >
                    Salir
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] uppercase tracking-wider text-slate-400 font-medium">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {celdasCalendario.map((celda) => {
                const evs = mapaPorFecha.get(celda.fechaIso) || [];
                const notas = mapaPostItsPorFecha.get(celda.fechaIso) || [];
                const sumaEntradas = evs
                  .filter((x) => x.tipo === "ENTRADA" && !x.completado)
                  .reduce((a, b) => a + b.pendiente, 0);
                const sumaSalidas = evs
                  .filter((x) => x.tipo === "SALIDA" && !x.completado)
                  .reduce((a, b) => a + b.pendiente, 0);
                const saldoDia = mapaSaldoDia.get(celda.fechaIso) ?? saldoBanco;

                const esSeleccionado = celda.fechaIso === diaSeleccionado;
                const estaEnLote = diasSeleccionados.includes(celda.fechaIso);
                const esHoy = celda.fechaIso === fechaHoy;

                return (
                  <button
                    key={celda.fechaIso}
                    type="button"
                    onClick={() => clickDiaCalendario(celda.fechaIso)}
                    className={`min-h-[118px] sm:min-h-[132px] rounded-2xl p-2 text-left flex flex-col justify-between transition-all cursor-pointer border ${
                      esSeleccionado
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : estaEnLote
                        ? "bg-indigo-50 text-slate-900 border-indigo-400 ring-2 ring-indigo-200"
                        : celda.enMes
                        ? "bg-slate-50/70 hover:bg-slate-100 text-slate-800 border-slate-200/70"
                        : "bg-slate-50/30 text-slate-400 border-transparent"
                    }`}
                  >
                    <div className="space-y-1 w-full">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-semibold ${
                            esHoy && !esSeleccionado
                              ? "px-1.5 py-0.5 rounded-lg bg-sky-100 text-sky-800"
                              : ""
                          }`}
                        >
                          {celda.diaNum}
                        </span>
                        {evs.length + notas.length > 0 && (
                          <span
                            className={`text-[10px] px-1.5 rounded-md ${
                              esSeleccionado
                                ? "bg-white/20 text-white"
                                : "bg-white text-slate-600 border border-slate-200"
                            }`}
                          >
                            {evs.length + notas.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-0.5">
                        {notas.slice(0, 2).map((n) => (
                          <div
                            key={n.id}
                            className={`text-[9px] leading-tight px-1.5 py-0.5 rounded-md border truncate ${
                              esSeleccionado
                                ? "bg-white/20 border-white/20 text-white"
                                : estiloPostIt(n.color)
                            }`}
                          >
                            {n.texto}
                          </div>
                        ))}
                        {evs.slice(0, 1).map((ev) => (
                          <div
                            key={ev.id}
                            className={`text-[9px] leading-tight px-1.5 py-0.5 rounded-md truncate ${
                              esSeleccionado
                                ? "bg-white/15 text-white"
                                : ev.tipo === "ENTRADA"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-rose-50 text-rose-800"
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
                      <div
                        className={`truncate text-[9px] ${
                          esSeleccionado
                            ? "text-indigo-100"
                            : saldoDia < 0
                            ? "text-rose-600 font-semibold"
                            : "text-slate-500"
                        }`}
                      >
                        {eurCorto(saldoDia)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* AGENDA LATERAL */}
          <aside className="xl:col-span-4 space-y-3 text-xs">
            {/* 1. DÍA SELECCIONADO */}
            <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-indigo-600 font-medium">
                    Agenda del día
                  </span>
                  <h3 className="text-base font-semibold text-slate-900">
                    {nombreDiaCorto(diaSeleccionado)}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Saldo estimado:{" "}
                    <strong className="text-slate-800">
                      {eur(mapaSaldoDia.get(diaSeleccionado) ?? saldoBanco)}
                    </strong>
                  </p>
                </div>

                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPostItFecha(diaSeleccionado);
                      setPanel("NUEVO_POSTIT");
                    }}
                    className="p-1.5 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 cursor-pointer"
                    title="Añadir post-it"
                  >
                    <StickyNote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAltaFecha(diaSeleccionado);
                      setPanel("NUEVO_MOVIMIENTO");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>
              </div>

              {postItsDiaSeleccionado.length > 0 && (
                <div className="space-y-1.5">
                  {postItsDiaSeleccionado.map((n) => (
                    <div
                      key={n.id}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${estiloPostIt(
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
                <p className="py-3 text-center text-slate-400">
                  Sin movimientos en esta fecha.
                </p>
              ) : (
                <div className="space-y-2">
                  {itemsDiaSeleccionado.map((ev) => {
                    const editando = editId === ev.id;
                    const parcialAbierto = parcialTarget === ev.id;

                    return (
                      <div
                        key={ev.id}
                        className="rounded-2xl bg-slate-50 border border-slate-200/60 p-3 space-y-2"
                      >
                        {editando ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editTitulo}
                              onChange={(e) => setEditTitulo(e.target.value)}
                              disabled={ev.origen === "FIJO"}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl outline-none"
                            />
                            <input
                              type="text"
                              value={editEtiquetaNombre}
                              onChange={(e) =>
                                setEditEtiquetaNombre(e.target.value)
                              }
                              placeholder="Etiqueta (Camión / Operario / Empresa)"
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl outline-none text-[11px]"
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
                                  className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-right outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editTotal}
                                  onChange={(e) => setEditTotal(e.target.value)}
                                  className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-right outline-none"
                                />
                              </div>
                            ) : (
                              <div className="grid grid-cols-3 gap-1.5">
                                <input
                                  type="date"
                                  value={editFecha}
                                  onChange={(e) => setEditFecha(e.target.value)}
                                  className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-[10px] outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editTotal}
                                  onChange={(e) => setEditTotal(e.target.value)}
                                  className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-right outline-none"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  value={editCubierto}
                                  onChange={(e) =>
                                    setEditCubierto(e.target.value)
                                  }
                                  className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-right outline-none"
                                />
                              </div>
                            )}
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => guardarEdicionItem(ev)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] cursor-pointer"
                              >
                                Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditId(null)}
                                className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">
                                  {ev.titulo}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {ev.etiqueta}
                                  {ev.etiquetaNombre
                                    ? ` · ${ev.etiquetaNombre}`
                                    : ""}
                                </p>
                                {ev.adjunto && (
                                  <button
                                    type="button"
                                    onClick={() => descargarAdjunto(ev.adjunto!)}
                                    className="inline-flex items-center gap-1 mt-1 text-[10px] text-indigo-700 hover:underline cursor-pointer"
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
                                onClick={() => {
                                  if (ev.origen === "COBRO" && ev.cobro)
                                    toggleEntrada(ev.cobro);
                                  else if (ev.origen === "PAGO" && ev.pago)
                                    toggleSalida(ev.pago);
                                  else if (
                                    ev.origen === "FIJO" &&
                                    ev.fijoClave &&
                                    typeof ev.fijoImporte === "number"
                                  ) {
                                    toggleFijo(ev.fijoClave, ev.fijoImporte);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer ${
                                  ev.completado
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-900"
                                }`}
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
                                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] text-indigo-700 cursor-pointer"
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
                                  className="p-1 rounded-lg bg-white border border-slate-200 text-slate-600 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                {ev.origen !== "FIJO" && (
                                  <button
                                    type="button"
                                    onClick={() => duplicarItem(ev)}
                                    className="p-1 rounded-lg bg-white border border-slate-200 text-slate-600 cursor-pointer"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => eliminarItem(ev)}
                                  className="p-1 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-600 cursor-pointer"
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
                                  className="w-24 px-2 py-1 bg-white border border-slate-200 rounded-lg text-right text-[11px] outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => aplicarParcialItem(ev)}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] cursor-pointer"
                                >
                                  Abonar
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    aplicarParcialItem(ev, ev.pendiente)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] cursor-pointer"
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

            {/* PASO 6: AVISOS PAGOS COMO BOTONES DIRECTOS */}
            <section className="bg-white rounded-3xl border border-rose-200/70 shadow-xs p-4 space-y-2.5">
              <div className="flex items-center justify-between text-rose-800 font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipoMov("SALIDA");
                    abrirConsulta("TODOS_GASTOS");
                  }}
                  className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>Avisos de pagos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipoMov("SALIDA");
                    abrirConsulta("TODOS_GASTOS");
                  }}
                  className="text-[11px] bg-rose-50 hover:bg-rose-100 px-2.5 py-0.5 rounded-full cursor-pointer"
                >
                  Ver todos ({avisosPagos.length})
                </button>
              </div>
              {avisosPagos.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Sin pagos vencidos ni próximos (7 días).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {avisosPagos.slice(0, 4).map((av) => (
                    <button
                      key={`ap-${av.id}`}
                      type="button"
                      onClick={() => {
                        setDiaSeleccionado(av.fecha);
                        setMesActual(av.fecha.slice(0, 7));
                      }}
                      className="w-full text-left rounded-xl bg-rose-50/70 hover:bg-rose-100/70 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="truncate font-medium text-slate-900">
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

            {/* PASO 6: AVISOS COBROS COMO BOTONES DIRECTOS */}
            <section className="bg-white rounded-3xl border border-emerald-200/70 shadow-xs p-4 space-y-2.5">
              <div className="flex items-center justify-between text-emerald-800 font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipoMov("ENTRADA");
                    abrirConsulta("MESES");
                  }}
                  className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                >
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Avisos de cobros</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipoMov("ENTRADA");
                    abrirConsulta("MESES");
                  }}
                  className="text-[11px] bg-emerald-50 hover:bg-emerald-100 px-2.5 py-0.5 rounded-full cursor-pointer"
                >
                  Ver todos ({avisosCobros.length})
                </button>
              </div>
              {avisosCobros.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  Sin cobros próximos (7 días).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {avisosCobros.slice(0, 4).map((av) => (
                    <button
                      key={`ac-${av.id}`}
                      type="button"
                      onClick={() => {
                        setDiaSeleccionado(av.fecha);
                        setMesActual(av.fecha.slice(0, 7));
                      }}
                      className="w-full text-left rounded-xl bg-emerald-50/70 hover:bg-emerald-100/70 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="truncate font-medium text-slate-900">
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

            {/* PASO 6: DETALLE SEMANAL COMO BOTÓN A CONSULTA POR RANGO */}
            <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-900">
                  Próximos 7 días ({resumenSemanal.cantidad})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRangoDesde(fechaHoy);
                    setRangoHasta(fechaHoy);
                    abrirConsulta("RANGO");
                  }}
                  className="text-[11px] text-indigo-700 hover:underline font-medium cursor-pointer"
                >
                  Consultar rango →
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipoMov("ENTRADA");
                    abrirConsulta("MESES");
                  }}
                  className="rounded-xl bg-emerald-50 hover:bg-emerald-100 p-2 cursor-pointer"
                >
                  <p className="text-[10px] text-emerald-800">Entra</p>
                  <p className="font-semibold text-emerald-700">
                    +{eurCorto(resumenSemanal.entra)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipoMov("SALIDA");
                    abrirConsulta("TODOS_GASTOS");
                  }}
                  className="rounded-xl bg-rose-50 hover:bg-rose-100 p-2 cursor-pointer"
                >
                  <p className="text-[10px] text-rose-800">Sale</p>
                  <p className="font-semibold text-rose-700">
                    -{eurCorto(resumenSemanal.sale)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => abrirConsulta("RECURSOS")}
                  className="rounded-xl bg-slate-100 hover:bg-slate-200 p-2 cursor-pointer"
                >
                  <p className="text-[10px] text-slate-600">Neto</p>
                  <p
                    className={`font-semibold ${
                      resumenSemanal.neto >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {resumenSemanal.neto >= 0 ? "+" : ""}
                    {eurCorto(resumenSemanal.neto)}
                  </p>
                </button>
              </div>
            </section>
          </aside>
        </div>

        {/* MODALES AMPLIOS Y VISUALES */}
        {panel !== "NINGUNO" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
              onClick={() => setPanel("NINGUNO")}
            />
            <div
              className={`relative z-10 w-full ${
                panel === "CONSULTAS" || panel === "NUEVO_MOVIMIENTO"
                  ? "max-w-4xl"
                  : "max-w-2xl"
              } max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl p-6 space-y-5 text-xs`}
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {panel === "NUEVO_MOVIMIENTO" &&
                      "Registrar nuevo cobro, gasto o fijo mensual"}
                    {panel === "NUEVO_POSTIT" &&
                      "Nuevo post-it visual para la agenda"}
                    {panel === "CONSULTAS" &&
                      "Consultas, gastos, fijos y resúmenes"}
                    {panel === "BUSCAR_CSV" && "Buscador y exportación CSV"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPanel("NINGUNO")}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* PASO 2: POST-IT AMPLIO */}
              {panel === "NUEVO_POSTIT" && (
                <form onSubmit={crearPostIt} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Fecha del post-it
                      </label>
                      <input
                        type="date"
                        value={postItFecha}
                        onChange={(e) => setPostItFecha(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Color de tarjeta
                      </label>
                      <div className="flex gap-1.5">
                        {(["AMARILLO", "AZUL", "ROSA", "VERDE"] as ColorPostIt[]).map(
                          (col) => (
                            <button
                              key={col}
                              type="button"
                              onClick={() => setPostItColor(col)}
                              className={`flex-1 py-2 rounded-xl border text-[11px] font-medium cursor-pointer ${estiloPostIt(
                                col
                              )} ${
                                postItColor === col
                                  ? "ring-2 ring-slate-900"
                                  : ""
                              }`}
                            >
                              {col}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Nota rápida
                    </label>
                    <textarea
                      rows={4}
                      value={postItTexto}
                      onChange={(e) => setPostItTexto(e.target.value)}
                      placeholder="Escribe un recordatorio, aviso de camión, operario u obra..."
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl outline-none text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {SUGERENCIAS_POSTIT.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setPostItTexto(sug)}
                        className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-700 cursor-pointer"
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>

                  <div
                    className={`p-4 rounded-2xl border ${estiloPostIt(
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
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                    >
                      Guardar post-it
                    </button>
                  </div>
                </form>
              )}

              {/* PASO 1: NUEVO MOVIMIENTO AMPLIO */}
              {panel === "NUEVO_MOVIMIENTO" && (
                <form onSubmit={crearDesdePanel} className="space-y-4">
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        [
                          "SALIDA",
                          "Gasto / Pago",
                          "Factura proveedor, confirming, préstamo o gasto",
                        ],
                        [
                          "ENTRADA",
                          "Cobro",
                          "Factura a cliente, transferencia, pagaré o confirmación",
                        ],
                        [
                          "FIJO",
                          "Fijo mensual",
                          "Se repite cada mes a partir del mes elegido",
                        ],
                      ] as const
                    ).map(([k, lbl, desc]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTipoAlta(k)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          tipoAlta === k
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200"
                        }`}
                      >
                        <p className="font-semibold text-xs">{lbl}</p>
                        <p
                          className={`text-[10px] mt-0.5 ${
                            tipoAlta === k ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {desc}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Fecha
                      </label>
                      <input
                        type="date"
                        value={altaFecha}
                        onChange={(e) => setAltaFecha(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                      />
                    </div>

                    {tipoAlta === "ENTRADA" ? (
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Cliente / Empresa
                        </label>
                        {usarBd && catalogoClientes.length > 0 ? (
                          <select
                            value={altaCliente}
                            onChange={(e) => setAltaCliente(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          >
                            <option value="">Seleccionar cliente...</option>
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
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          />
                        )}
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          {tipoAlta === "FIJO"
                            ? "Concepto fijo"
                            : "Concepto / Proveedor"}
                        </label>
                        <input
                          type="text"
                          value={altaConcepto}
                          onChange={(e) => setAltaConcepto(e.target.value)}
                          placeholder={
                            tipoAlta === "FIJO"
                              ? "Ej. Gasoil, Alquiler nave..."
                              : "Ej. Taller, Material, Nómina..."
                          }
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Importe total (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={altaImporte}
                        onChange={(e) => setAltaImporte(e.target.value)}
                        placeholder="0,00"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Clasificar por recurso
                      </label>
                      <select
                        value={altaEtiquetaTipo}
                        onChange={(e) =>
                          setAltaEtiquetaTipo(e.target.value as TipoEtiqueta)
                        }
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                      >
                        <option value="GENERAL">General</option>
                        <option value="OPERARIO">Operario</option>
                        <option value="CAMION">Camión / Vehículo</option>
                        <option value="EMPRESA">Empresa / Cliente</option>
                        <option value="OBRA">Obra / Proyecto</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Nombre del recurso
                      </label>
                      <input
                        type="text"
                        value={altaEtiquetaNombre}
                        onChange={(e) => setAltaEtiquetaNombre(e.target.value)}
                        placeholder="Ej. Camión 2, Carlos, Obra Norte..."
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                      />
                    </div>

                    {tipoAlta === "ENTRADA" && (
                      <>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            N.º factura
                          </label>
                          <input
                            type="text"
                            value={altaFactura}
                            onChange={(e) => setAltaFactura(e.target.value)}
                            placeholder="FAC-001"
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Forma de cobro
                          </label>
                          <select
                            value={altaModEntrada}
                            onChange={(e) =>
                              setAltaModEntrada(
                                e.target.value as ModalidadEntrada
                              )
                            }
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          >
                            <option value="TRANSFERENCIA">Transferencia</option>
                            <option value="PAGARE">Pagaré</option>
                            <option value="CONFIRMACION_PAGO">
                              Confirmación
                            </option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Estado inicial
                          </label>
                          <select
                            value={altaEstadoEntrada}
                            onChange={(e) =>
                              setAltaEstadoEntrada(e.target.value as EstadoEntrada)
                            }
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          >
                            <option value="PENDIENTE">PENDIENTE</option>
                            <option value="PARCIAL">PARCIAL</option>
                            <option value="CONFIRMADO">CONFIRMADO</option>
                            <option value="COBRADO">COBRADO</option>
                          </select>
                        </div>
                      </>
                    )}

                    {tipoAlta === "SALIDA" && (
                      <>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Tipo de gasto
                          </label>
                          <select
                            value={altaModSalida}
                            onChange={(e) =>
                              setAltaModSalida(e.target.value as ModalidadSalida)
                            }
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          >
                            <option value="FACTURA_PROVEEDOR">
                              Factura proveedor
                            </option>
                            <option value="CONFIRMING">Confirming</option>
                            <option value="PRESTAMO">Préstamo</option>
                            <option value="GASTO_VARIOS">Gasto varios</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Referencia
                          </label>
                          <input
                            type="text"
                            value={altaReferencia}
                            onChange={(e) => setAltaReferencia(e.target.value)}
                            placeholder="Ref. o nota"
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Estado inicial
                          </label>
                          <select
                            value={altaEstadoSalida}
                            onChange={(e) =>
                              setAltaEstadoSalida(e.target.value as EstadoSalida)
                            }
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                          >
                            <option value="PENDIENTE">PENDIENTE</option>
                            <option value="PARCIAL">PARCIAL</option>
                            <option value="PAGADO">PAGADO</option>
                          </select>
                        </div>
                      </>
                    )}

                    {tipoAlta !== "FIJO" && (
                      <>
                        {((tipoAlta === "ENTRADA" &&
                          altaEstadoEntrada === "PARCIAL") ||
                          (tipoAlta === "SALIDA" &&
                            altaEstadoSalida === "PARCIAL")) && (
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">
                              Importe ya cubierto (€)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={altaCubierto}
                              onChange={(e) => setAltaCubierto(e.target.value)}
                              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none"
                            />
                          </div>
                        )}
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Documento adjunto (opcional)
                          </label>
                          <label className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-slate-600 cursor-pointer w-full">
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
                                    setAlerta("No se pudo leer el adjunto.")
                                  );
                              }}
                            />
                          </label>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPanel("NINGUNO")}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                    >
                      Guardar registro
                    </button>
                  </div>
                </form>
              )}

              {/* PASO 3: CONSULTAS COMPLETAS (GASTOS, FIJOS, RECURSOS, MESES, ANUAL, RANGO) */}
              {panel === "CONSULTAS" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["TODOS_GASTOS", "Todos los gastos"],
                        ["FIJOS", "Fijos recurrentes"],
                        ["RECURSOS", "Por operario / camión / empresa"],
                        ["MESES", "Detalle mensual"],
                        ["ANUAL", "Detalle anual"],
                        ["RANGO", "Por rango de fechas"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setVistaConsulta(k)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer ${
                          vistaConsulta === k
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* BARRA DE FILTROS */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 flex flex-wrap items-center gap-2">
                    <Filter className="w-3.5 h-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      placeholder="Filtrar por texto..."
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl w-44 outline-none"
                    />

                    <select
                      value={filtroTipoMov}
                      onChange={(e) =>
                        setFiltroTipoMov(
                          e.target.value as "TODOS" | "ENTRADA" | "SALIDA"
                        )
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl outline-none"
                    >
                      <option value="TODOS">Cobros y gastos</option>
                      <option value="SALIDA">Solo gastos</option>
                      <option value="ENTRADA">Solo cobros</option>
                    </select>

                    <select
                      value={filtroEtiquetaTipo}
                      onChange={(e) =>
                        setFiltroEtiquetaTipo(
                          e.target.value as TipoEtiqueta | "TODAS"
                        )
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl outline-none"
                    >
                      <option value="TODAS">Todos los recursos</option>
                      <option value="OPERARIO">Operarios</option>
                      <option value="CAMION">Camiones</option>
                      <option value="EMPRESA">Empresas</option>
                      <option value="OBRA">Obras</option>
                      <option value="GENERAL">General</option>
                    </select>

                    {vistaConsulta === "ANUAL" && (
                      <select
                        value={anioConsulta}
                        onChange={(e) => setAnioConsulta(e.target.value)}
                        className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl outline-none"
                      >
                        {aniosDisponibles.map((y) => (
                          <option key={y} value={y}>
                            Año {y}
                          </option>
                        ))}
                      </select>
                    )}

                    {vistaConsulta === "RANGO" && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={rangoDesde}
                          onChange={(e) => setRangoDesde(e.target.value)}
                          className="px-2.5 py-1 bg-white border border-slate-200 rounded-xl outline-none"
                        />
                        <span className="text-slate-400">a</span>
                        <input
                          type="date"
                          value={rangoHasta}
                          onChange={(e) => setRangoHasta(e.target.value)}
                          className="px-2.5 py-1 bg-white border border-slate-200 rounded-xl outline-none"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSoloPendientes((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer ${
                        soloPendientes
                          ? "bg-amber-100 text-amber-900 font-medium"
                          : "bg-white border border-slate-200 text-slate-600"
                      }`}
                    >
                      Solo pendientes
                    </button>
                  </div>

                  {/* TOTALES DEL FILTRO ACTUAL */}
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-2xl bg-emerald-50/70 p-2.5">
                      <p className="text-[10px] text-emerald-800">
                        Cobros en vista
                      </p>
                      <p className="font-semibold text-emerald-700 text-sm">
                        +{eur(resumenFiltroActual.cobros)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-rose-50/70 p-2.5">
                      <p className="text-[10px] text-rose-800">
                        Gastos en vista
                      </p>
                      <p className="font-semibold text-rose-700 text-sm">
                        -{eur(resumenFiltroActual.gastos)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-100 p-2.5">
                      <p className="text-[10px] text-slate-600">
                        Diferencia neta
                      </p>
                      <p
                        className={`font-semibold text-sm ${
                          resumenFiltroActual.neto >= 0
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {resumenFiltroActual.neto >= 0 ? "+" : ""}
                        {eur(resumenFiltroActual.neto)}
                      </p>
                    </div>
                  </div>

                  {vistaConsulta === "RECURSOS" ? (
                    resumenPorEtiqueta.length === 0 ? (
                      <p className="py-6 text-center text-slate-400">
                        Sin movimientos clasificados por operario, camión,
                        empresa u obra.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {resumenPorEtiqueta.map((item) => (
                          <div
                            key={item.clave}
                            className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5">
                              {item.tipo === "CAMION" ? (
                                <Truck className="w-4 h-4 text-sky-600" />
                              ) : item.tipo === "OPERARIO" ? (
                                <User className="w-4 h-4 text-indigo-600" />
                              ) : item.tipo === "EMPRESA" ? (
                                <Building2 className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Tag className="w-4 h-4 text-slate-500" />
                              )}
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {item.nombre}
                                </p>
                                <p className="text-[10px] text-slate-500">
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
                        ))}
                      </div>
                    )
                  ) : vistaConsulta === "MESES" ? (
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {proyeccionMeses.map((m) => (
                        <button
                          key={m.mes}
                          type="button"
                          onClick={() => {
                            setMesActual(m.mes);
                            setDiaSeleccionado(`${m.mes}-01`);
                            setPanel("NINGUNO");
                          }}
                          className="w-full text-left rounded-2xl bg-slate-50 hover:bg-indigo-50/70 p-3 flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {nombreMesLargo(m.mes)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Cobrado: {eur(m.cobradoMes)} · Pagado:{" "}
                              {eur(m.pagadoMes)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 text-[11px]">
                            <span className="text-emerald-700 font-medium">
                              +{eur(m.porCobrar)}
                            </span>
                            <span className="text-rose-700 font-medium">
                              -{eur(m.porPagar)}
                            </span>
                            <span className="font-semibold text-slate-900">
                              Cierre: {eur(m.cierre)}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {eventosFiltrados.length === 0 ? (
                        <p className="py-6 text-center text-slate-400">
                          No hay movimientos que coincidan con los filtros.
                        </p>
                      ) : (
                        eventosFiltrados.map((ev) => (
                          <div
                            key={`cons-${ev.id}`}
                            onClick={() => {
                              setDiaSeleccionado(ev.fecha);
                              setMesActual(ev.fecha.slice(0, 7));
                              setPanel("NINGUNO");
                            }}
                            className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 px-2 rounded-xl cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {ev.titulo}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {nombreDiaCorto(ev.fecha)} · {ev.etiqueta}
                                {ev.etiquetaNombre
                                  ? ` (${ev.etiquetaNombre})`
                                  : ""}{" "}
                                · {ev.estadoTexto}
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
                              {eur(ev.importeTotal)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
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
                        className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl w-64 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setSoloPendientes((v) => !v)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] cursor-pointer ${
                          soloPendientes
                            ? "bg-amber-100 text-amber-900 font-medium"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        Solo pendientes
                      </button>
                    </div>
                    <div className="flex gap-1.5">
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
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 cursor-pointer"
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
                        className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 cursor-pointer"
                      >
                        CSV Gastos
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {eventosFiltrados.length === 0 ? (
                      <p className="py-6 text-center text-slate-400">
                        Sin resultados.
                      </p>
                    ) : (
                      eventosFiltrados.map((ev) => (
                        <div
                          key={`all-${ev.id}`}
                          onClick={() => {
                            setDiaSeleccionado(ev.fecha);
                            setMesActual(ev.fecha.slice(0, 7));
                            setPanel("NINGUNO");
                          }}
                          className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 px-2 rounded-xl cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {ev.titulo}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {nombreDiaCorto(ev.fecha)} · {ev.etiquetaNombre} ·{" "}
                              {ev.estadoTexto}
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
            </div>
          </div>
        )}
      </div>
    </ModuloShell>
  );
}