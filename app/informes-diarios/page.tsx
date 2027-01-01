"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  calcularImporteVehiculo,
  CATALOGO_VEHICULOS_TARIFAS,
  puedeVerPrecios,
} from "../lib/tarifasVehiculos";
import {
  Plus,
  Search,
  Euro,
  ArrowLeft,
  X,
  Camera,
  Upload,
  Download,
  CheckSquare,
  Square,
  History,
  Copy,
  Smartphone,
  BookOpen,
  PenTool,
  Trash2,
  Send,
  Mail,
  MessageCircle,
  Share2,
  UserCheck,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  StickyNote,
  BarChart3,
  Check,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

interface LineaInforme {
  id: string;
  concepto: string;
  cantidad: number;
}

type OrigenInforme = "digital_app" | "talonario_bloc";
type TipoCopia =
  | "ORIGINAL (BLANCA)"
  | "COPIA CLIENTE (AMARILLA)"
  | "COPIA OFICINA (ROSA)";
type RolActual = "operario" | "direccion";
type TipoDocumentoConversion = "factura" | "albaran";
type EstadoInforme = "pendiente" | "revisado" | "facturado";

interface OpcionObra {
  nombre: string;
  cliente: string;
}

interface FirmaDigital {
  imagenDataUrl: string;
  firmadoPor: string;
  firmadoEn: string;
}

interface EventoHistorialInforme {
  id: string;
  fechaHora: string;
  actor: RolActual;
  accion: string;
}

interface InformeDiario {
  id: string;
  esPersistidoBD?: boolean;
  numero: string;
  origen: OrigenInforme;
  creadoEn: string;
  obra: string;
  codObra: string;
  cliente: string;
  operario: string;
  vehiculo: string;
  lineas: LineaInforme[];
  fecha: string;
  horas: number;
  conMartillo?: boolean;
  precioHora?: number;
  importeTotal?: number;
  costeManoObra?: number;
  estado: EstadoInforme;
  historial?: EventoHistorialInforme[];
  firma?: FirmaDigital;
  adjuntoUrl?: string;
}

interface FacturaGenerada {
  id: string;
  numeroFactura: string;
  cliente: string;
  informesIds: string[];
  totalEstimado: number;
  fecha: string;
}

interface DocumentoGenerado {
  id: string;
  tipo: TipoDocumentoConversion;
  numeroDocumento: string;
  cliente: string;
  obra: string;
  informesIds: string[];
  totalHoras: number;
  conceptosResumen: string[];
  totalEstimado: number;
  fecha: string;
}

interface AnomaliaDetectada {
  id: string;
  nivel: "error" | "aviso";
  mensaje: string;
}

interface RecordatorioOficina {
  id: string;
  texto: string;
  completado: boolean;
}

const STORAGE_INFORMES_KEY = "informes_diarios_cache_v2";
const STORAGE_RECORDATORIOS_KEY = "informes_diarios_recordatorios_v1";

const ESTILOS_COPIA: Record<
  TipoCopia,
  {
    botonCorto: string;
    pillClass: string;
    badgeBg: string;
    badgeColor: string;
    badgeBorder: string;
    accentBorder: string;
    hojaBg: string;
  }
> = {
  "ORIGINAL (BLANCA)": {
    botonCorto: "Original · Blanca",
    pillClass: "bg-white text-stone-900 border-stone-300",
    badgeBg: "#f8fafc",
    badgeColor: "#1e293b",
    badgeBorder: "#cbd5e1",
    accentBorder: "#334155",
    hojaBg: "#ffffff",
  },
  "COPIA CLIENTE (AMARILLA)": {
    botonCorto: "Copia cliente · Amarilla",
    pillClass: "bg-amber-50 text-amber-950 border-amber-300",
    badgeBg: "#fef9c3",
    badgeColor: "#854d0e",
    badgeBorder: "#fde047",
    accentBorder: "#eab308",
    hojaBg: "#fffdf0",
  },
  "COPIA OFICINA (ROSA)": {
    botonCorto: "Copia oficina · Rosa",
    pillClass: "bg-pink-50 text-pink-950 border-pink-300",
    badgeBg: "#fce7f3",
    badgeColor: "#9d174d",
    badgeBorder: "#f9a8d4",
    accentBorder: "#ec4899",
    hojaBg: "#fff8fb",
  },
};

const ACENTOS_CRONOLOGIA = [
  "bg-indigo-100/90 text-indigo-950 border-indigo-200/80",
  "bg-sky-100/90 text-sky-950 border-sky-200/80",
  "bg-amber-100/90 text-amber-950 border-amber-200/80",
  "bg-emerald-100/90 text-emerald-950 border-emerald-200/80",
];

function extraerCodigoObra(obraTexto: string): string {
  const limpio = (obraTexto || "").trim().toUpperCase();
  if (!limpio || limpio === "SIN OBRA") return "";
  const matchCod = limpio.match(/\bCOD\.?\s*\d+\b/);
  if (matchCod) {
    return matchCod[0].replace(/\s+/g, "").replace(/^COD(\d+)$/, "COD.$1");
  }
  const primerSegmento = limpio.split("·")[0]?.trim() || "";
  return primerSegmento;
}

function formatearHoraCorta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "09:00";
  return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

function parseNum(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(
    String(v).replace("€", "").replace(/\s+/g, "").replace(",", ".").trim()
  );
  return Number.isFinite(n) ? n : 0;
}

function normalizarTexto(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function exportarCsv(nombreArchivo: string, filas: string[][]) {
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

interface PadFirmaProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  tieneTrazo: boolean;
  setTieneTrazo: (val: boolean) => void;
  firmadoPor: string;
  setFirmadoPor: (val: string) => void;
  onLimpiar: () => void;
  titulo?: string;
}

function PadFirma({
  canvasRef,
  tieneTrazo,
  setTieneTrazo,
  firmadoPor,
  setFirmadoPor,
  onLimpiar,
  titulo = "Firma desde el móvil o pantalla",
}: PadFirmaProps) {
  const dibujandoRef = useRef<boolean>(false);

  const obtenerCoordenadas = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const iniciarTrazo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    dibujandoRef.current = true;
    const { x, y } = obtenerCoordenadas(e, canvas);
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    setTieneTrazo(true);
  };

  const moverTrazo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujandoRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = obtenerCoordenadas(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const terminarTrazo = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dibujandoRef.current) return;
    dibujandoRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="bg-gradient-to-br from-indigo-50/50 via-white to-sky-50/40 rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
          <PenTool className="w-3.5 h-3.5 text-indigo-600" />
          {titulo}
        </span>
        <button
          type="button"
          onClick={onLimpiar}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-800 border border-slate-200/80 text-[11px] font-medium cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          Borrar firma
        </button>
      </div>

      <div className="space-y-1">
        <label className="text-[11px] font-medium text-slate-500">
          Nombre o responsable de obra que firma
        </label>
        <input
          type="text"
          placeholder="Ej. Encargado de obra / Responsable cliente"
          value={firmadoPor}
          onChange={(e) => setFirmadoPor(e.target.value)}
          className="w-full px-3.5 py-2 bg-white border border-slate-200/80 rounded-2xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        />
      </div>

      <div className="relative bg-white rounded-2xl border border-dashed border-indigo-200 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={140}
          onPointerDown={iniciarTrazo}
          onPointerMove={moverTrazo}
          onPointerUp={terminarTrazo}
          onPointerCancel={terminarTrazo}
          style={{ touchAction: "none" }}
          className="w-full h-28 block cursor-crosshair"
        />
        {!tieneTrazo && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">
            Firma aquí con el dedo o el ratón
          </span>
        )}
      </div>
    </div>
  );
}

export default function InformesDiariosPage() {
  const obrasCatalogoBase = useMemo<OpcionObra[]>(
    () => [{ nombre: "Sin obra", cliente: "Sin cliente asignado" }],
    []
  );
  const vehiculosCatalogoBase = useMemo<string[]>(
    () => CATALOGO_VEHICULOS_TARIFAS.map((v) => v.matricula),
    []
  );

  const [obrasOficiales, setObrasOficiales] =
    useState<OpcionObra[]>(obrasCatalogoBase);
  const [operariosDisponibles, setOperariosDisponibles] = useState<string[]>([]);
  const [vehiculosDisponibles, setVehiculosDisponibles] = useState<string[]>(
    vehiculosCatalogoBase
  );

  const [rolActual, setRolActual] = useState<RolActual>("direccion");
  const [rolSesionOperario, setRolSesionOperario] = useState<boolean>(false);
  const [operarioSesionNombre, setOperarioSesionNombre] = useState<string>("");
  const [verPrecios, setVerPrecios] = useState<boolean>(true);
  const [informes, setInformes] = useState<InformeDiario[]>([]);

  const [facturas, setFacturas] = useState<FacturaGenerada[]>([]);
  const [documentosGenerados, setDocumentosGenerados] = useState<
    DocumentoGenerado[]
  >([]);
  const [documentoCreadoReciente, setDocumentoCreadoReciente] =
    useState<DocumentoGenerado | null>(null);
  const [tipoConversionForm, setTipoConversionForm] =
    useState<TipoDocumentoConversion>("factura");
  const [numeroDocumentoEditado, setNumeroDocumentoEditado] = useState<string>("");
  const [importeEditado, setImporteEditado] = useState<string>("");
  const [avisoMezclaSeleccion, setAvisoMezclaSeleccion] = useState<
    string | null
  >(null);

  const [recordatorios, setRecordatorios] = useState<RecordatorioOficina[]>([]);
  const [nuevoRecordatorioTexto, setNuevoRecordatorioTexto] = useState<string>("");

  const [avisoToast, setAvisoToast] = useState<{
    tipo: "ok" | "error" | "info";
    texto: string;
  } | null>(null);

  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroOrigen, setFiltroOrigen] = useState<"todos" | OrigenInforme>(
    "todos"
  );
  const [filtroEstado, setFiltroEstado] = useState<"todos" | EstadoInforme>(
    "todos"
  );
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isFacturaModalOpen, setIsFacturaModalOpen] = useState<boolean>(false);
  const [informeSeleccionado, setInformeSeleccionado] =
    useState<InformeDiario | null>(null);
  const [copiaActiva, setCopiaActiva] =
    useState<TipoCopia>("ORIGINAL (BLANCA)");
  const [facturaCreadaReciente, setFacturaCreadaReciente] =
    useState<FacturaGenerada | null>(null);

  const [seleccionadosFactura, setSeleccionadosFactura] = useState<string[]>([]);

  const [origenForm, setOrigenForm] = useState<OrigenInforme>("digital_app");
  const [numBlocManualForm, setNumBlocManualForm] = useState<string>("");
  const [obraSeleccionadaForm, setObraSeleccionadaForm] =
    useState<string>("Sin obra");
  const [clienteForm, setClienteForm] = useState<string>(
    "Sin cliente asignado"
  );
  const [operarioForm, setOperarioForm] = useState<string>("");
  const [vehiculoForm, setVehiculoForm] = useState<string>(
    vehiculosCatalogoBase[0] ?? ""
  );
  const [fechaForm, setFechaForm] = useState<string>("");
  const [horasForm, setHorasForm] = useState<string>("");
  const [conMartilloForm, setConMartilloForm] = useState<boolean>(false);
  const [precioHoraForm, setPrecioHoraForm] = useState<string>("");
  const [tarifaManualActiva, setTarifaManualActiva] = useState<boolean>(false);
  const [adjuntoUrlForm, setAdjuntoUrlForm] = useState<string>("");

  const [lineasForm, setLineasForm] = useState<LineaInforme[]>([
    { id: "1", concepto: "", cantidad: 1 },
  ]);

  const [firmadoPorForm, setFirmadoPorForm] = useState<string>("");
  const [tieneTrazoForm, setTieneTrazoForm] = useState<boolean>(false);
  const [anomaliasConfirmadas, setAnomaliasConfirmadas] = useState<boolean>(false);

  const [firmadoPorDetalle, setFirmadoPorDetalle] = useState<string>("");
  const [tieneTrazoDetalle, setTieneTrazoDetalle] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLDivElement>(null);
  const firmaFormCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const firmaDetalleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const puedeBorrarInforme = !rolSesionOperario && rolActual === "direccion";

  const mostrarToast = useCallback(
    (tipo: "ok" | "error" | "info", texto: string) => {
      setAvisoToast({ tipo, texto });
      setTimeout(() => {
        setAvisoToast((actual) => (actual?.texto === texto ? null : actual));
      }, 4500);
    },
    []
  );

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    setFechaForm(`${yyyy}-${mm}-${dd}`);
    setVerPrecios(puedeVerPrecios());
    try {
      const savedRec = window.localStorage.getItem(STORAGE_RECORDATORIOS_KEY);
      if (savedRec) {
        const parsed = JSON.parse(savedRec) as RecordatorioOficina[];
        if (Array.isArray(parsed)) {
          setRecordatorios(parsed);
        }
      }
      const savedInf = window.localStorage.getItem(STORAGE_INFORMES_KEY);
      if (savedInf) {
        const parsedInf = JSON.parse(savedInf) as InformeDiario[];
        if (Array.isArray(parsedInf)) {
          setInformes(parsedInf);
        }
      }
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_INFORMES_KEY,
        JSON.stringify(informes.slice(0, 50))
      );
    } catch {
      // Ignorar errores de cuota
    }
  }, [informes]);

  useEffect(() => {
    if (tarifaManualActiva) return;
    const calc = calcularImporteVehiculo({
      vehiculo: vehiculoForm,
      horas: Number(horasForm) || 0,
      conMartillo: conMartilloForm,
    });
    if (calc.tarifaAplicada > 0) {
      setPrecioHoraForm(String(calc.tarifaAplicada));
    }
  }, [vehiculoForm, conMartilloForm, horasForm, tarifaManualActiva]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_RECORDATORIOS_KEY,
        JSON.stringify(recordatorios)
      );
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }, [recordatorios]);

  useEffect(() => {
    setAnomaliasConfirmadas(false);
  }, [
    origenForm,
    numBlocManualForm,
    obraSeleccionadaForm,
    operarioForm,
    vehiculoForm,
    horasForm,
    lineasForm,
    firmadoPorForm,
    tieneTrazoForm,
    isModalOpen,
  ]);

  useEffect(() => {
    let activo = true;
    async function cargarCatalogosYInformes() {
      if (!supabase) return;

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      let esOperarioSesion = false;
      let pistasUsuario: string[] = [];

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        const p = (profile ?? {}) as Record<string, unknown>;
        const rolBD = String(p.rol ?? "").trim().toLowerCase();
        if (rolBD === "operario" || rolBD === "empleado") {
          esOperarioSesion = true;
          setRolSesionOperario(true);
          setRolActual("operario");
          setVerPrecios(false);
        } else {
          setRolSesionOperario(false);
        }

        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        pistasUsuario = [
          p.nombre,
          p.apellidos,
          p.nombre_completo,
          p.operario,
          p.email,
          meta.nombre,
          meta.full_name,
          meta.name,
          user.email,
          user.email ? user.email.split("@")[0] : "",
        ]
          .map((x) => String(x ?? "").trim())
          .filter(Boolean);
      }

      const hoyStr = new Date().toISOString().slice(0, 10);

      const [obrasRes, operariosRes, vehiculosRes, informesRes] =
        await Promise.allSettled([
          supabase.from("obras").select("nombre, codigo, cliente"),
          supabase.from("operarios").select("*"),
          supabase.from("vehiculos").select("matricula, nombre, tipo"),
          supabase
            .from("informes_diarios")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

      if (!activo) return;

      if (obrasRes.status === "fulfilled" && !obrasRes.value.error) {
        const filasObras = obrasRes.value.data ?? [];
        const mapeadas: OpcionObra[] = filasObras
          .map((row: Record<string, unknown>) => {
            const cod = String(row.codigo ?? "").trim();
            const nom = String(row.nombre ?? "").trim();
            const etiqueta = cod && nom ? `${cod} · ${nom}` : nom || cod;
            const cli =
              String(row.cliente ?? "").trim() || "Sin cliente asignado";
            return etiqueta ? { nombre: etiqueta, cliente: cli } : null;
          })
          .filter((x): x is OpcionObra => Boolean(x));

        setObrasOficiales([obrasCatalogoBase[0], ...mapeadas]);
      }

      if (operariosRes.status === "fulfilled" && !operariosRes.value.error) {
        const filasOps = operariosRes.value.data ?? [];
        let etiquetaCoincidente = "";

        const ops = filasOps
          .map((row: Record<string, unknown>) => {
            const nombreSolo = String(row.nombre ?? "").trim();
            const nombreCompleto = [row.nombre, row.apellidos]
              .map((p) => String(p ?? "").trim())
              .filter(Boolean)
              .join(" ");
            const cod = String(row.codigo ?? "").trim();
            if (!nombreCompleto) return "";
            const etiqueta = cod ? `${nombreCompleto} (${cod})` : nombreCompleto;

            const userIdOp = String(
              row.user_id ?? row.auth_user_id ?? ""
            ).trim();
            const emailOp = String(row.email ?? row.correo ?? "").trim();
            const camposOp = [
              nombreSolo,
              nombreCompleto,
              etiqueta,
              emailOp,
              emailOp ? emailOp.split("@")[0] : "",
            ]
              .map(normalizarTexto)
              .filter(Boolean);

            const coincideId = Boolean(user && userIdOp && userIdOp === user.id);
            const coincidePista = pistasUsuario.some((pista) => {
              const pNorm = normalizarTexto(pista);
              if (!pNorm) return false;
              return camposOp.some(
                (cNorm) =>
                  cNorm === pNorm ||
                  cNorm.startsWith(`${pNorm} `) ||
                  cNorm.includes(` ${pNorm} `) ||
                  cNorm.split("@")[0] === pNorm.split("@")[0]
              );
            });

            if (!etiquetaCoincidente && (coincideId || coincidePista)) {
              etiquetaCoincidente = etiqueta;
            }

            return etiqueta;
          })
          .filter(Boolean);

        if (
          !etiquetaCoincidente &&
          esOperarioSesion &&
          pistasUsuario.length > 0
        ) {
          const pistaNombre =
            pistasUsuario.find((p) => !p.includes("@")) || pistasUsuario[0];
          etiquetaCoincidente = pistaNombre;
        }

        const unicosOps = Array.from(
          new Set(etiquetaCoincidente ? [etiquetaCoincidente, ...ops] : ops)
        );
        setOperariosDisponibles(unicosOps);

        if (esOperarioSesion && etiquetaCoincidente) {
          setOperarioSesionNombre(etiquetaCoincidente);
          setOperarioForm(etiquetaCoincidente);
        } else if (unicosOps.length > 0) {
          setOperarioForm((prev) => prev || unicosOps[0]);
        }
      }

      if (vehiculosRes.status === "fulfilled" && !vehiculosRes.value.error) {
        const vehs = (vehiculosRes.value.data ?? [])
          .map((row: Record<string, unknown>) =>
            String(row.matricula ?? row.nombre ?? row.tipo ?? "").trim()
          )
          .filter(Boolean);
        const combinados = Array.from(
          new Set([...vehs, ...vehiculosCatalogoBase])
        );
        setVehiculosDisponibles(combinados);
        if (combinados.length > 0) {
          setVehiculoForm((prev) => prev || combinados[0]);
        }
      }

      if (informesRes.status === "fulfilled") {
        if (informesRes.value.error) {
          mostrarToast(
            "error",
            `Error al cargar informes desde Supabase: ${informesRes.value.error.message}`
          );
          return;
        }

        const data = informesRes.value.data ?? [];
        const cargados: InformeDiario[] = data.map((row, idx) => {
          const r = row as Record<string, unknown>;
          const origenRaw = String(r.origen ?? "digital_app")
            .toLowerCase()
            .trim();
          const origen: OrigenInforme =
            origenRaw === "talonario_bloc" || origenRaw === "bloc"
              ? "talonario_bloc"
              : "digital_app";
          const horas = parseNum(r.horas ?? r.horas_totales ?? 0);
          const vehiculo = String(r.vehiculo ?? "");
          const conMartillo = Boolean(r.con_martillo ?? false);
          const calc = calcularImporteVehiculo({
            vehiculo,
            horas,
            conMartillo,
          });
          const estadoRaw = String(r.estado ?? "pendiente").toLowerCase();
          const estado: EstadoInforme = estadoRaw.includes("factur")
            ? "facturado"
            : estadoRaw.includes("revis")
            ? "revisado"
            : "pendiente";

          const obraTexto = String(r.obra ?? "");
          const codObraNormalizado =
            String(r.cod_obra ?? "").trim().toUpperCase() ||
            extraerCodigoObra(obraTexto);

          const lineasRaw = Array.isArray(r.lineas)
            ? (r.lineas as LineaInforme[])
            : String(r.trabajo_realizado ?? "").trim()
            ? [
                {
                  id: `l-${idx}`,
                  concepto: String(r.trabajo_realizado),
                  cantidad: horas || 1,
                },
              ]
            : [];

          return {
            id: String(r.id ?? `bd-${idx}`),
            esPersistidoBD: Boolean(r.id),
            numero: String(
              r.numero ?? r.numero_formateado ?? `90000${idx + 1}`
            ),
            origen,
            creadoEn: String(r.created_at ?? `${hoyStr}T08:00:00.000Z`),
            obra: obraTexto,
            codObra: codObraNormalizado,
            cliente: String(r.cliente ?? "Sin cliente asignado"),
            operario: String(r.operario ?? ""),
            vehiculo,
            lineas: lineasRaw,
            fecha: String(r.fecha ?? hoyStr).slice(0, 10),
            horas,
            conMartillo,
            precioHora:
              parseNum(r.precio_hora) > 0
                ? parseNum(r.precio_hora)
                : calc.tarifaAplicada,
            importeTotal:
              parseNum(r.importe_total ?? r.importe ?? r.total) > 0
                ? parseNum(r.importe_total ?? r.importe ?? r.total)
                : calc.importeTotal,
            costeManoObra:
              parseNum(r.coste_mano_obra) > 0
                ? parseNum(r.coste_mano_obra)
                : Number((horas * 30).toFixed(2)),
            estado,
            historial: [
              {
                id: `h-bd-${idx}`,
                fechaHora:
                  String(r.created_at ?? "").slice(0, 16).replace("T", " ") ||
                  "Registro BD",
                actor: "direccion",
                accion: `Cargado desde base de datos (estado: ${estado})`,
              },
            ],
            firma: r.firma_data_url
              ? {
                  imagenDataUrl: String(r.firma_data_url),
                  firmadoPor: String(r.firmado_por ?? "Responsable de obra"),
                  firmadoEn: String(r.firmado_en ?? ""),
                }
              : undefined,
            adjuntoUrl: String(r.escaneo_url ?? ""),
          };
        });

        setInformes(cargados);
      }
    }

    void cargarCatalogosYInformes();
    return () => {
      activo = false;
    };
  }, [obrasCatalogoBase, vehiculosCatalogoBase, mostrarToast]);

  useEffect(() => {
    if (rolSesionOperario && operarioSesionNombre) {
      setOperarioForm(operarioSesionNombre);
    }
  }, [rolSesionOperario, operarioSesionNombre]);

  useEffect(() => {
    if (origenForm === "digital_app") {
      setAdjuntoUrlForm("");
    }
  }, [origenForm]);

  useEffect(() => {
    if (informeSeleccionado) {
      setFirmadoPorDetalle(informeSeleccionado.firma?.firmadoPor || "");
      setTieneTrazoDetalle(Boolean(informeSeleccionado.firma?.imagenDataUrl));
    }
  }, [informeSeleccionado]);

  const crearEventoHistorial = useCallback(
    (actor: RolActual, accion: string): EventoHistorialInforme => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fechaHora: new Date().toLocaleString("es-ES", {
        dateStyle: "short",
        timeStyle: "short",
      }),
      actor,
      accion,
    }),
    []
  );

  const conceptosSugeridos = useMemo(() => {
    const porObra = informes
      .filter((i) => i.obra === obraSeleccionadaForm)
      .flatMap((i) => i.lineas.map((l) => l.concepto.trim()))
      .filter(Boolean);

    const generales = informes
      .flatMap((i) => i.lineas.map((l) => l.concepto.trim()))
      .filter(Boolean);

    return Array.from(new Set([...porObra, ...generales])).slice(0, 6);
  }, [informes, obraSeleccionadaForm]);

  const resumenDireccion = useMemo(() => {
    const pendientes = informes.filter((i) => i.estado === "pendiente");
    const revisados = informes.filter((i) => i.estado === "revisado");
    const horasSinFacturar = informes
      .filter((i) => i.estado !== "facturado")
      .reduce((acc, i) => acc + (Number(i.horas) || 0), 0);
    const sinFirmaApp = informes.filter(
      (i) => i.origen === "digital_app" && !i.firma
    ).length;

    return {
      pendientesCount: pendientes.length,
      revisadosCount: revisados.length,
      horasSinFacturar,
      sinFirmaApp,
      documentosEmitidos: documentosGenerados.length,
    };
  }, [informes, documentosGenerados]);

  const limpiarCanvas = (
    canvasRef: React.RefObject<HTMLCanvasElement | null>,
    setTrazo: (val: boolean) => void
  ) => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    setTrazo(false);
  };

  const capturarFirmaActual = (
    canvasRef: React.RefObject<HTMLCanvasElement | null>,
    tieneTrazo: boolean,
    firmadoPor: string
  ): FirmaDigital | undefined => {
    if (!tieneTrazo) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    return {
      imagenDataUrl: canvas.toDataURL("image/png"),
      firmadoPor: firmadoPor.trim() || "Responsable de obra",
      firmadoEn: new Date().toLocaleString("es-ES", {
        dateStyle: "short",
        timeStyle: "short",
      }),
    };
  };

  const siguienteNumeroApp = () => {
    const correlativos = informes
      .map((i) => Number(String(i.numero ?? "").replace(/\D/g, "")))
      .filter((n) => Number.isFinite(n) && n >= 900000);
    const maxActual =
      correlativos.length > 0 ? Math.max(...correlativos) : 900000;
    return String(maxActual + 1);
  };

  const detectarAnomalias = (): AnomaliaDetectada[] => {
    const lista: AnomaliaDetectada[] = [];
    const origenEfectivo: OrigenInforme = origenForm;

    const numeroCandidato =
      origenEfectivo === "digital_app"
        ? siguienteNumeroApp()
        : numBlocManualForm.trim();

    if (
      numeroCandidato &&
      informes.some(
        (inf) =>
          inf.numero.trim().toLowerCase() === numeroCandidato.toLowerCase()
      )
    ) {
      lista.push({
        id: "num-duplicado",
        nivel: "aviso",
        mensaje: `El número "${numeroCandidato}" ya aparece en otro informe registrado.`,
      });
    }

    const tieneLineaVacia = lineasForm.some((l) => !l.concepto.trim());
    if (tieneLineaVacia) {
      lista.push({
        id: "concepto-vacio",
        nivel: "error",
        mensaje:
          "Hay un concepto sin descripción. Completa o elimina las líneas vacías.",
      });
    }

    const horasNum = Number(horasForm) || 0;
    if (horasNum <= 0) {
      lista.push({
        id: "horas-cero",
        nivel: "aviso",
        mensaje:
          "Las horas totales están en 0. Revisa si falta indicar las horas trabajadas.",
      });
    } else if (horasNum > 12) {
      lista.push({
        id: "horas-altas",
        nivel: "aviso",
        mensaje: `Se han indicado ${horasNum} horas (por encima de 12 h). Comprueba que sea correcto.`,
      });
    }

    if (origenEfectivo === "digital_app") {
      if (tieneTrazoForm && !firmadoPorForm.trim()) {
        lista.push({
          id: "firma-sin-nombre",
          nivel: "aviso",
          mensaje:
            "Hay firma dibujada pero no se ha indicado el nombre del responsable.",
        });
      } else if (!tieneTrazoForm && firmadoPorForm.trim()) {
        lista.push({
          id: "nombre-sin-firma",
          nivel: "aviso",
          mensaje:
            "Se ha escrito el nombre del responsable pero falta la firma en pantalla.",
        });
      }
    }

    return lista;
  };

  const anomaliasActuales = useMemo(
    () => detectarAnomalias(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      informes,
      origenForm,
      numBlocManualForm,
      horasForm,
      lineasForm,
      tieneTrazoForm,
      firmadoPorForm,
    ]
  );

  const aplicarSugerenciaConcepto = (conceptoTexto: string) => {
    setLineasForm((prev) => {
      const idxVacio = prev.findIndex((l) => !l.concepto.trim());
      if (idxVacio !== -1) {
        return prev.map((l, i) =>
          i === idxVacio ? { ...l, concepto: conceptoTexto } : l
        );
      }
      if (prev.length === 1 && !prev[0].concepto.trim()) {
        return [{ ...prev[0], concepto: conceptoTexto }];
      }
      return [
        ...prev,
        { id: Date.now().toString(), concepto: conceptoTexto, cantidad: 1 },
      ];
    });
  };

  const sincronizarHorasConConcepto = () => {
    const h = Number(horasForm);
    if (!h || h <= 0) return;
    setLineasForm((prev) =>
      prev.map((l, idx) => (idx === 0 ? { ...l, cantidad: h } : l))
    );
  };

  const handleCambiarEstadoInforme = async (
    inf: InformeDiario,
    nuevoEstado: EstadoInforme
  ) => {
    if (rolActual !== "direccion") {
      mostrarToast(
        "info",
        "Solo el rol Dirección puede cambiar el estado a revisado o facturado."
      );
      return;
    }

    const anteriorInformes = informes;
    const evento = crearEventoHistorial(
      rolActual,
      `Estado cambiado a "${nuevoEstado.toUpperCase()}"`
    );

    const actualizado: InformeDiario = {
      ...inf,
      estado: nuevoEstado,
      historial: [evento, ...(inf.historial || [])],
    };

    setInformes((prev) =>
      prev.map((item) => (item.id === actualizado.id ? actualizado : item))
    );
    if (informeSeleccionado?.id === actualizado.id) {
      setInformeSeleccionado(actualizado);
    }

    if (supabase && actualizado.esPersistidoBD) {
      const { error } = await supabase
        .from("informes_diarios")
        .update({ estado: nuevoEstado.toLowerCase() })
        .eq("id", actualizado.id);

      if (error) {
        setInformes(anteriorInformes);
        if (informeSeleccionado?.id === inf.id) {
          setInformeSeleccionado(inf);
        }
        mostrarToast("error", `No se pudo actualizar en BD: ${error.message}`);
        return;
      }
    }

    mostrarToast("ok", `Informe ${inf.numero} marcado como ${nuevoEstado}.`);
  };

  const handleBorrarInforme = async (id: string, numero: string) => {
    if (!puedeBorrarInforme) {
      mostrarToast("info", "El borrado directo está reservado a Dirección.");
      return;
    }

    const objetivo = informes.find((inf) => inf.id === id);
    const ok = window.confirm(`¿Eliminar el informe ${numero} de la aplicación?`);
    if (!ok) return;

    if (supabase && objetivo?.esPersistidoBD) {
      const { error } = await supabase
        .from("informes_diarios")
        .delete()
        .eq("id", id);
      if (error) {
        mostrarToast("error", `No se pudo borrar en BD: ${error.message}`);
        return;
      }
    }

    setInformes((prev) => prev.filter((inf) => inf.id !== id));
    setSeleccionadosFactura((prev) => prev.filter((item) => item !== id));
    if (informeSeleccionado?.id === id) {
      setInformeSeleccionado(null);
    }
    mostrarToast("ok", `Informe ${numero} eliminado.`);
  };

  const handleCambiarObra = (nombreObra: string) => {
    setObraSeleccionadaForm(nombreObra);
    const encontrada = obrasOficiales.find((o) => o.nombre === nombreObra);
    if (encontrada) {
      setClienteForm(encontrada.cliente);
    }
    const ultimoDeObra = informes.find(
      (i) => i.obra === nombreObra && i.vehiculo
    );
    if (ultimoDeObra?.vehiculo) {
      setTarifaManualActiva(false);
      setVehiculoForm(ultimoDeObra.vehiculo);
    }
  };

  const handleCambiarOperario = (nombreOperario: string) => {
    setOperarioForm(nombreOperario);
    const ultimoDeOperario = informes.find(
      (i) => i.operario === nombreOperario && i.vehiculo
    );
    if (ultimoDeOperario?.vehiculo) {
      setTarifaManualActiva(false);
      setVehiculoForm(ultimoDeOperario.vehiculo);
    }
  };

  const agregarLinea = () => {
    setLineasForm([
      ...lineasForm,
      { id: Date.now().toString(), concepto: "", cantidad: 1 },
    ]);
  };

  const actualizarLinea = (
    id: string,
    campo: keyof LineaInforme,
    valor: unknown
  ) => {
    setLineasForm(
      lineasForm.map((l) => (l.id === id ? { ...l, [campo]: valor } : l))
    );
  };

  const eliminarLinea = (id: string) => {
    if (lineasForm.length === 1) return;
    setLineasForm(lineasForm.filter((l) => l.id !== id));
  };

  const construirTextoEnvio = (inf: InformeDiario) => {
    const lineasValidas = inf.lineas.filter(
      (l) => l.concepto && l.concepto.trim()
    );
    const resumenLineas =
      lineasValidas.length > 0
        ? lineasValidas
            .map((l) => `• ${l.concepto.trim()} (${l.cantidad || 1} uds)`)
            .join("\n")
        : "• Sin concepto detallado";

    const estadoFirma = inf.firma
      ? `Firmado por: ${inf.firma.firmadoPor} (${inf.firma.firmadoEn}) · Aplicado a las 3 copias`
      : "Pendiente de firma";

    const obraTexto = inf.obra?.trim() ? inf.obra.trim() : "Sin obra";
    const clienteTexto = inf.cliente?.trim()
      ? inf.cliente.trim()
      : "Sin cliente asignado";
    const operarioTexto = inf.operario?.trim()
      ? inf.operario.trim()
      : "Sin especificar";
    const vehiculoTexto = inf.vehiculo?.trim()
      ? inf.vehiculo.trim()
      : "Sin especificar";

    return [
      `Informe Diario Nº ${inf.numero} (${
        inf.origen === "digital_app" ? "Digital App" : "Bloc"
      })`,
      `Fecha: ${inf.fecha}`,
      `Obra: ${obraTexto}`,
      `Cliente: ${clienteTexto}`,
      `Operario: ${operarioTexto} · Vehículo: ${vehiculoTexto} · Horas: ${inf.horas}h`,
      `Estado: ${inf.estado.toUpperCase()}`,
      `Conceptos:\n${resumenLineas}`,
      estadoFirma,
    ].join("\n");
  };

  const handleEnviarWhatsApp = (inf: InformeDiario) => {
    const texto = encodeURIComponent(construirTextoEnvio(inf));
    window.open(`https://wa.me/?text=${texto}`, "_blank", "noopener,noreferrer");
  };

  const handleEnviarCorreo = (inf: InformeDiario) => {
    const asunto = encodeURIComponent(
      `Informe Diario ${inf.numero} · ${
        inf.obra?.trim() || inf.cliente
      } (${inf.fecha})`
    );
    const cuerpo = encodeURIComponent(construirTextoEnvio(inf));
    window.location.href = `mailto:?subject=${asunto}&body=${cuerpo}`;
  };

  const handleCompartirMomento = async (inf: InformeDiario) => {
    const texto = construirTextoEnvio(inf);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Informe Diario ${inf.numero}`,
          text: texto,
        });
        return;
      } catch {
        // Fallback a WhatsApp si se cancela
      }
    }
    handleEnviarWhatsApp(inf);
  };

  const handleCrearInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteForm) return;

    const erroresBloqueantes = anomaliasActuales.filter(
      (a) => a.nivel === "error"
    );
    if (erroresBloqueantes.length > 0) {
      return;
    }

    const avisos = anomaliasActuales.filter((a) => a.nivel === "aviso");
    if (avisos.length > 0 && !anomaliasConfirmadas) {
      setAnomaliasConfirmadas(true);
      return;
    }

    const ahora = new Date();
    const hoyIso = ahora.toISOString().slice(0, 10);

    const origenEfectivo: OrigenInforme = origenForm;

    const operarioAsignado =
      rolSesionOperario && operarioSesionNombre
        ? operarioSesionNombre
        : operarioForm;

    const numeroManualLimpio = numBlocManualForm.trim();
    const numeroAsignado =
      origenEfectivo === "digital_app"
        ? siguienteNumeroApp()
        : numeroManualLimpio || `BLOC-${Date.now().toString().slice(-5)}`;

    const firmaCapturada =
      origenEfectivo === "digital_app"
        ? capturarFirmaActual(
            firmaFormCanvasRef,
            tieneTrazoForm,
            firmadoPorForm
          )
        : undefined;

    const horasNum = Number(horasForm) || 0;
    const calc = calcularImporteVehiculo({
      vehiculo: vehiculoForm,
      horas: horasNum,
      conMartillo: conMartilloForm,
    });
    const tarifaFinal =
      Number(precioHoraForm) > 0
        ? Number(precioHoraForm)
        : calc.tarifaAplicada;
    const importeFinal = Number((horasNum * tarifaFinal).toFixed(2));
    const costeManoObra = Number((horasNum * 30).toFixed(2));
    const obraLimpia =
      obraSeleccionadaForm === "Sin obra" ? "" : obraSeleccionadaForm;
    const codObraNormalizado = extraerCodigoObra(obraLimpia);
    const adjuntoFinal =
      origenEfectivo === "talonario_bloc"
        ? adjuntoUrlForm || undefined
        : undefined;

    const nuevoInformeItem: InformeDiario = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      esPersistidoBD: false,
      numero: numeroAsignado,
      origen: origenEfectivo,
      creadoEn: ahora.toISOString(),
      obra: obraLimpia,
      codObra: codObraNormalizado,
      cliente: clienteForm,
      operario: operarioAsignado,
      vehiculo: vehiculoForm,
      lineas: lineasForm,
      fecha: fechaForm || hoyIso,
      horas: horasNum,
      conMartillo: conMartilloForm,
      precioHora: tarifaFinal,
      importeTotal: importeFinal,
      costeManoObra,
      estado: "pendiente",
      historial: [
        crearEventoHistorial(
          rolActual,
          `Creado informe ${numeroAsignado} (${
            origenEfectivo === "digital_app" ? "Digital App" : "Bloc físico"
          })${codObraNormalizado ? ` · ${codObraNormalizado}` : " · Sin obra"}`
        ),
      ],
      firma: firmaCapturada,
      adjuntoUrl: adjuntoFinal,
    };

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from("informes_diarios")
        .insert({
          numero: nuevoInformeItem.numero,
          origen: nuevoInformeItem.origen,
          fecha: nuevoInformeItem.fecha,
          obra: nuevoInformeItem.obra || null,
          cod_obra: nuevoInformeItem.codObra || null,
          cliente: nuevoInformeItem.cliente,
          operario: nuevoInformeItem.operario,
          vehiculo: nuevoInformeItem.vehiculo,
          horas: nuevoInformeItem.horas,
          con_martillo: nuevoInformeItem.conMartillo,
          precio_hora: nuevoInformeItem.precioHora ?? 0,
          coste_mano_obra: nuevoInformeItem.costeManoObra ?? 0,
          importe: nuevoInformeItem.importeTotal ?? 0,
          total: nuevoInformeItem.importeTotal ?? 0,
          trabajo_realizado: nuevoInformeItem.lineas
            .map((l) => `${l.concepto} (${l.cantidad})`)
            .join(", "),
          lineas: nuevoInformeItem.lineas,
          estado: "pendiente",
          firma_data_url: nuevoInformeItem.firma?.imagenDataUrl ?? null,
          firmado_por: nuevoInformeItem.firma?.firmadoPor ?? null,
          firmado_en: nuevoInformeItem.firma?.firmadoEn ?? null,
          escaneo_url: nuevoInformeItem.adjuntoUrl ?? null,
        })
        .select("*")
        .single();

      if (error) {
        mostrarToast(
          "error",
          `Guardado en caché local, pero falló en Supabase: ${error.message}`
        );
      } else if (inserted && (inserted as Record<string, unknown>).id) {
        nuevoInformeItem.id = String((inserted as Record<string, unknown>).id);
        nuevoInformeItem.esPersistidoBD = true;
        mostrarToast(
          "ok",
          `Informe ${numeroAsignado} guardado en Supabase${
            codObraNormalizado ? ` (${codObraNormalizado})` : ""
          }.`
        );
      }
    }

    setInformes([nuevoInformeItem, ...informes]);
    setHorasForm("");
    setConMartilloForm(false);
    setTarifaManualActiva(false);
    setAdjuntoUrlForm("");
    setNumBlocManualForm("");
    setLineasForm([{ id: "1", concepto: "", cantidad: 1 }]);
    setFirmadoPorForm("");
    setAnomaliasConfirmadas(false);
    limpiarCanvas(firmaFormCanvasRef, setTieneTrazoForm);
    setIsModalOpen(false);
  };

  const handleGuardarFirmaEnDetalle = async () => {
    if (!informeSeleccionado || informeSeleccionado.origen !== "digital_app")
      return;
    const firmaCapturada = capturarFirmaActual(
      firmaDetalleCanvasRef,
      tieneTrazoDetalle,
      firmadoPorDetalle
    );
    if (!firmaCapturada) {
      mostrarToast(
        "info",
        "Dibuja primero la firma en el recuadro para aplicarla a las 3 copias."
      );
      return;
    }

    const actualizado: InformeDiario = {
      ...informeSeleccionado,
      firma: firmaCapturada,
      historial: [
        crearEventoHistorial(
          rolActual,
          `Firma aplicada por ${firmaCapturada.firmadoPor} en las 3 copias`
        ),
        ...(informeSeleccionado.historial || []),
      ],
    };

    if (supabase && actualizado.esPersistidoBD) {
      const { error } = await supabase
        .from("informes_diarios")
        .update({
          firma_data_url: firmaCapturada.imagenDataUrl,
          firmado_por: firmaCapturada.firmadoPor,
          firmado_en: firmaCapturada.firmadoEn,
        })
        .eq("id", actualizado.id);

      if (error) {
        mostrarToast(
          "error",
          `No se pudo guardar la firma en BD: ${error.message}`
        );
        return;
      }
    }

    setInformes(
      informes.map((i) => (i.id === actualizado.id ? actualizado : i))
    );
    setInformeSeleccionado(actualizado);
    mostrarToast("ok", "Firma guardada en las 3 copias.");
  };

  const handleArchivoFotoSubido = (
    e: React.ChangeEvent<HTMLInputElement>,
    desdeCamara: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const via = desdeCamara ? "cámara" : "archivo";
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAdjuntoUrlForm(reader.result);
      }
    };
    reader.readAsDataURL(file);

    setOrigenForm("talonario_bloc");
    setLineasForm([
      {
        id: `ocr-${Date.now()}`,
        concepto: `Captura desde ${via} (${file.name})`,
        cantidad: 1,
      },
    ]);
    e.target.value = "";
  };

  const handleDescargarPDFReal = async (copiaPersonalizada?: TipoCopia) => {
    const copiaAUsar = copiaPersonalizada || copiaActiva;
    setCopiaActiva(copiaAUsar);
    const fondoHoja = ESTILOS_COPIA[copiaAUsar].hojaBg;

    await new Promise((r) => setTimeout(r, 60));
    const element = pdfRef.current;
    if (!element) return;

    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: fondoHoja,
      });
      const imgData = canvas.toDataURL("image/png");

      const pdf = new jsPDF("p", "mm", "a4");
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const sufijoCopia = copiaAUsar
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_");
      pdf.save(
        `Informe_${informeSeleccionado?.numero || "Diario"}_${sufijoCopia}.pdf`
      );
    } catch (error) {
      console.error("Error al generar el PDF:", error);
      mostrarToast("error", "Hubo un error al generar el archivo PDF.");
    }
  };

  const prepararConversionSeleccionados = (
    tipoInicial: TipoDocumentoConversion = "factura"
  ) => {
    if (rolActual !== "direccion") {
      mostrarToast(
        "info",
        "Solo el rol Dirección puede convertir informes a albarán o factura."
      );
      return;
    }

    if (seleccionadosFactura.length === 0) {
      mostrarToast(
        "info",
        "Selecciona al menos un informe diario para convertir."
      );
      return;
    }

    const informesAConvertir = informes.filter((i) =>
      seleccionadosFactura.includes(i.id)
    );

    const clientesUnicos = Array.from(
      new Set(
        informesAConvertir.map(
          (i) => i.cliente?.trim() || "Sin cliente asignado"
        )
      )
    );
    const obrasUnicas = Array.from(
      new Set(informesAConvertir.map((i) => i.obra?.trim() || "Sin obra"))
    );

    const mensajesMezcla: string[] = [];
    if (clientesUnicos.length > 1) {
      mensajesMezcla.push(`Clientes distintos: ${clientesUnicos.join(" / ")}`);
    }
    if (obrasUnicas.length > 1) {
      mensajesMezcla.push(`Obras distintas: ${obrasUnicas.join(" / ")}`);
    }
    setAvisoMezclaSeleccion(
      mensajesMezcla.length > 0
        ? `Atención: vas a agrupar en un mismo documento partes con ${mensajesMezcla.join(
            " y "
          )}.`
        : null
    );

    let totalCalculado = 0;
    let totalHoras = 0;
    const conceptosSet = new Set<string>();

    informesAConvertir.forEach((inf) => {
      totalHoras += Number(inf.horas) || 0;
      inf.lineas.forEach((l) => {
        if (l.concepto?.trim()) {
          conceptosSet.add(
            `${l.concepto.trim()}${l.cantidad > 0 ? ` (${l.cantidad})` : ""}`
          );
        }
      });

      if (inf.importeTotal && inf.importeTotal > 0) {
        totalCalculado += inf.importeTotal;
      } else {
        const calc = calcularImporteVehiculo({
          vehiculo: inf.vehiculo,
          horas: inf.horas,
          conMartillo: Boolean(inf.conMartillo),
        });
        totalCalculado +=
          calc.importeTotal > 0 ? calc.importeTotal : inf.horas * 40;
      }
    });

    const anioActual = new Date().getFullYear();
    const hoyIso = new Date().toISOString().slice(0, 10);
    const correlativo = documentosGenerados.length + facturas.length + 1;
    const prefijo =
      tipoInicial === "albaran" ? `ALB-${anioActual}` : `FAC-${anioActual}`;
    const numeroSugerido = `${prefijo}-${String(correlativo).padStart(3, "0")}`;

    const borrador: DocumentoGenerado = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tipo: tipoInicial,
      numeroDocumento: numeroSugerido,
      cliente:
        clientesUnicos.length > 1 ? "Varios clientes" : clientesUnicos[0],
      obra: obrasUnicas.length > 1 ? "Varias obras" : obrasUnicas[0],
      informesIds: [...seleccionadosFactura],
      totalHoras,
      conceptosResumen: Array.from(conceptosSet),
      totalEstimado: totalCalculado,
      fecha: hoyIso,
    };

    setTipoConversionForm(tipoInicial);
    setNumeroDocumentoEditado(numeroSugerido);
    setImporteEditado(totalCalculado.toFixed(2));
    setDocumentoCreadoReciente(borrador);
    setFacturaCreadaReciente({
      id: borrador.id,
      numeroFactura: borrador.numeroDocumento,
      cliente: borrador.cliente,
      informesIds: borrador.informesIds,
      totalEstimado: borrador.totalEstimado,
      fecha: borrador.fecha,
    });
    setIsFacturaModalOpen(true);
  };

  const cambiarTipoEnBorrador = (nuevoTipo: TipoDocumentoConversion) => {
    setTipoConversionForm(nuevoTipo);
    const anioActual = new Date().getFullYear();
    const correlativo = documentosGenerados.length + facturas.length + 1;
    const prefijo =
      nuevoTipo === "albaran" ? `ALB-${anioActual}` : `FAC-${anioActual}`;
    const nuevoNum = `${prefijo}-${String(correlativo).padStart(3, "0")}`;
    setNumeroDocumentoEditado(nuevoNum);
    if (documentoCreadoReciente) {
      setDocumentoCreadoReciente({
        ...documentoCreadoReciente,
        tipo: nuevoTipo,
        numeroDocumento: nuevoNum,
      });
    }
  };

  const handleConfirmarConversionDocumento = async () => {
    if (!documentoCreadoReciente) return;

    const importeFinal = parseNum(importeEditado);
    const numeroFinal =
      numeroDocumentoEditado.trim() || documentoCreadoReciente.numeroDocumento;

    const documentoDefinitivo: DocumentoGenerado = {
      ...documentoCreadoReciente,
      tipo: tipoConversionForm,
      numeroDocumento: numeroFinal,
      totalEstimado:
        importeFinal > 0
          ? importeFinal
          : documentoCreadoReciente.totalEstimado,
    };

    const nuevoEstado: EstadoInforme =
      tipoConversionForm === "factura" ? "facturado" : "revisado";

    if (supabase) {
      const { error: errDoc } = await supabase
        .from("documentos_facturacion")
        .insert({
          tipo: documentoDefinitivo.tipo,
          numero: documentoDefinitivo.numeroDocumento,
          fecha: documentoDefinitivo.fecha,
          cliente_nombre: documentoDefinitivo.cliente,
          importe_base: documentoDefinitivo.totalEstimado,
          iva_porcentaje: 0,
          importe_total: documentoDefinitivo.totalEstimado,
          informe_ids: documentoDefinitivo.informesIds,
          estado: "Emitido",
        });

      if (errDoc) {
        mostrarToast(
          "error",
          `No se guardó el documento en BD (${errDoc.message}); aplicado solo en sesión.`
        );
      } else {
        const idsPersistidos = informes
          .filter(
            (i) =>
              documentoDefinitivo.informesIds.includes(i.id) &&
              i.esPersistidoBD
          )
          .map((i) => i.id);
        if (idsPersistidos.length > 0) {
          await supabase
            .from("informes_diarios")
            .update({ estado: nuevoEstado })
            .in("id", idsPersistidos);
        }
        mostrarToast(
          "ok",
          `${
            documentoDefinitivo.tipo === "albaran" ? "Albarán" : "Factura"
          } ${documentoDefinitivo.numeroDocumento} guardado en Supabase.`
        );
      }
    }

    setDocumentosGenerados((prev) => [documentoDefinitivo, ...prev]);

    if (tipoConversionForm === "factura") {
      setFacturas((prev) => [
        {
          id: documentoDefinitivo.id,
          numeroFactura: documentoDefinitivo.numeroDocumento,
          cliente: documentoDefinitivo.cliente,
          informesIds: documentoDefinitivo.informesIds,
          totalEstimado: documentoDefinitivo.totalEstimado,
          fecha: documentoDefinitivo.fecha,
        },
        ...prev,
      ]);
    }

    setInformes((prev) =>
      prev.map((i) =>
        documentoDefinitivo.informesIds.includes(i.id)
          ? {
              ...i,
              estado: nuevoEstado,
              historial: [
                crearEventoHistorial(
                  rolActual,
                  `Incluido en ${
                    documentoDefinitivo.tipo === "albaran"
                      ? "albarán"
                      : "factura"
                  } ${documentoDefinitivo.numeroDocumento}`
                ),
                ...(i.historial || []),
              ],
            }
          : i
      )
    );

    setDocumentoCreadoReciente(documentoDefinitivo);
    setFacturaCreadaReciente({
      id: documentoDefinitivo.id,
      numeroFactura: documentoDefinitivo.numeroDocumento,
      cliente: documentoDefinitivo.cliente,
      informesIds: documentoDefinitivo.informesIds,
      totalEstimado: documentoDefinitivo.totalEstimado,
      fecha: documentoDefinitivo.fecha,
    });
    setSeleccionadosFactura([]);
  };

  const toggleSeleccionInforme = (id: string) => {
    if (seleccionadosFactura.includes(id)) {
      setSeleccionadosFactura(
        seleccionadosFactura.filter((item) => item !== id)
      );
    } else {
      setSeleccionadosFactura([...seleccionadosFactura, id]);
    }
  };

  const handleAgregarRecordatorio = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpio = nuevoRecordatorioTexto.trim();
    if (!limpio) return;

    const nuevoRec: RecordatorioOficina = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      texto: limpio,
      completado: false,
    };

    setRecordatorios((prev) => [nuevoRec, ...prev]);
    setNuevoRecordatorioTexto("");

    if (supabase) {
      const { data } = await supabase
        .from("recordatorios_oficina")
        .insert({ texto: limpio, completado: false })
        .select("id")
        .single();
      if (data && (data as Record<string, unknown>).id) {
        const bdId = String((data as Record<string, unknown>).id);
        setRecordatorios((prev) =>
          prev.map((r) => (r.id === nuevoRec.id ? { ...r, id: bdId } : r))
        );
      }
    }
  };

  const toggleRecordatorio = (id: string) => {
    setRecordatorios((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, completado: !r.completado } : r
      )
    );
  };

  const borrarRecordatorio = (id: string) => {
    setRecordatorios((prev) => prev.filter((r) => r.id !== id));
  };

  const informesFiltrados = informes.filter((inf) => {
    const coincideOrigen =
      filtroOrigen === "todos" || inf.origen === filtroOrigen;
    const coincideEstado =
      filtroEstado === "todos" || inf.estado === filtroEstado;
    const texto = busqueda.toLowerCase();
    const coincideTexto =
      inf.cliente.toLowerCase().includes(texto) ||
      inf.obra.toLowerCase().includes(texto) ||
      (inf.codObra || "").toLowerCase().includes(texto) ||
      inf.numero.toLowerCase().includes(texto) ||
      inf.operario.toLowerCase().includes(texto) ||
      inf.vehiculo.toLowerCase().includes(texto);
    return coincideOrigen && coincideEstado && coincideTexto;
  });

  const cronologiaDigitalApp = [...informes]
    .filter((inf) => inf.origen === "digital_app")
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));

  const totalDigitalApp = informes.filter(
    (i) => i.origen === "digital_app"
  ).length;
  const totalTalonarioBloc = informes.filter(
    (i) => i.origen === "talonario_bloc"
  ).length;
  const estiloCopiaActual = ESTILOS_COPIA[copiaActiva];

  function descargarListadoCsv() {
    exportarCsv("informes-diarios.csv", [
      [
        "Número",
        "Origen",
        "Fecha",
        "Cód. Obra",
        "Obra",
        "Cliente",
        "Operario",
        "Vehículo",
        "Horas",
        "Estado",
        "Conceptos",
      ],
      ...informesFiltrados.map((i) => [
        i.numero,
        i.origen === "digital_app" ? "Digital App" : "Bloc físico",
        i.fecha,
        i.codObra || "",
        i.obra || "Sin obra",
        i.cliente,
        i.operario,
        i.vehiculo,
        String(i.horas),
        i.estado,
        i.lineas.map((l) => `${l.concepto} (${l.cantidad})`).join(" | "),
      ]),
    ]);
  }

  return (
    <ModuloShell
      titulo="Informes diarios"
      descripcion="Partes diarios digitales (9...) y de bloc (01...), horas por obra y conexión con Gasóleo y Viabilidad."
      soloOperarioPermitido={true}
    >
      <div
        className={`${plusJakarta.className} font-normal tabular-nums text-slate-800`}
      >
        <div className="max-w-7xl mx-auto space-y-5">
          {informeSeleccionado ? (
            <div className="space-y-5 max-w-3xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setInformeSeleccionado(null)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-950 bg-white px-4 py-2 rounded-full border border-slate-200/80 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Volver al listado
                </button>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 text-[11px]">
                    <Copy className="w-3.5 h-3.5 text-slate-400 ml-2" />
                    {(
                      [
                        "ORIGINAL (BLANCA)",
                        "COPIA CLIENTE (AMARILLA)",
                        "COPIA OFICINA (ROSA)",
                      ] as TipoCopia[]
                    ).map((copia) => (
                      <button
                        key={copia}
                        type="button"
                        onClick={() => setCopiaActiva(copia)}
                        className={`px-3 py-1 rounded-full font-medium transition-colors border cursor-pointer ${
                          copiaActiva === copia
                            ? ESTILOS_COPIA[copia].pillClass
                            : "text-slate-600 hover:text-slate-900 border-transparent"
                        }`}
                      >
                        {ESTILOS_COPIA[copia].botonCorto}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDescargarPDFReal(copiaActiva)}
                    className="inline-flex items-center gap-1.5 bg-emerald-100/85 hover:bg-emerald-200/80 text-emerald-950 border border-emerald-200/80 text-xs font-medium px-4 py-2 rounded-full transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Descargar PDF
                  </button>

                  {puedeBorrarInforme && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleBorrarInforme(
                          informeSeleccionado.id,
                          informeSeleccionado.numero
                        )
                      }
                      className="inline-flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200/80 text-xs font-medium px-3.5 py-2 rounded-full transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Borrar
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-gradient-to-r from-indigo-50/55 via-white to-sky-50/45 rounded-[28px] border border-slate-200/80 p-4 sm:p-5 space-y-3 text-xs shadow-[0_10px_28px_-14px_rgba(79,70,229,0.12)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    Estado actual:{" "}
                    <span className="uppercase px-2.5 py-0.5 rounded-full bg-white border border-slate-200/80 text-slate-900">
                      {informeSeleccionado.estado}
                    </span>
                  </span>

                  {!rolSesionOperario && rolActual === "direccion" && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          "pendiente",
                          "revisado",
                          "facturado",
                        ] as EstadoInforme[]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            void handleCambiarEstadoInforme(
                              informeSeleccionado,
                              st
                            )
                          }
                          className={`px-3 py-1 rounded-full font-medium border cursor-pointer capitalize ${
                            informeSeleccionado.estado === st
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-slate-600 border-slate-200/80 hover:text-slate-900"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {informeSeleccionado.historial &&
                  informeSeleccionado.historial.length > 0 && (
                    <div className="border-t border-slate-200/70 pt-2.5 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Historial del informe
                      </p>
                      <ul className="space-y-1 text-[11px] text-slate-600">
                        {informeSeleccionado.historial.map((ev) => (
                          <li
                            key={ev.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span>
                              <strong className="capitalize text-slate-800">
                                {ev.actor}:
                              </strong>{" "}
                              {ev.accion}
                            </span>
                            <span className="text-slate-400 shrink-0">
                              {ev.fechaHora}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>

              <div className="bg-white/95 rounded-full border border-slate-200/80 px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-[0_8px_20px_-14px_rgba(15,23,42,0.10)]">
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <Send className="w-4 h-4 text-emerald-700" />
                  <span>Enviar informe al momento:</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleEnviarWhatsApp(informeSeleccionado)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100/80 hover:bg-emerald-200/80 text-emerald-950 border border-emerald-200/80 font-medium cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEnviarCorreo(informeSeleccionado)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-100/80 hover:bg-amber-200/80 text-amber-950 border border-amber-200/80 font-medium cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Correo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCompartirMomento(informeSeleccionado)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-100/80 hover:bg-indigo-200/80 text-indigo-950 border border-indigo-200/80 font-medium cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Compartir
                  </button>
                </div>
              </div>

              {informeSeleccionado.origen === "digital_app" && (
                <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-5 space-y-3 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      Firma digital en las 3 copias
                    </span>
                    {informeSeleccionado.firma && (
                      <span className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full font-medium">
                        Firmado · {informeSeleccionado.firma.firmadoPor}
                      </span>
                    )}
                  </div>

                  <PadFirma
                    canvasRef={firmaDetalleCanvasRef}
                    tieneTrazo={tieneTrazoDetalle}
                    setTieneTrazo={setTieneTrazoDetalle}
                    firmadoPor={firmadoPorDetalle}
                    setFirmadoPor={setFirmadoPorDetalle}
                    onLimpiar={() =>
                      limpiarCanvas(firmaDetalleCanvasRef, setTieneTrazoDetalle)
                    }
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleGuardarFirmaEnDetalle()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      Aplicar firma a las 3 copias
                    </button>
                  </div>
                </div>
              )}

              <div
                ref={pdfRef}
                style={{
                  backgroundColor: estiloCopiaActual.hojaBg,
                  color: "#1f2937",
                  padding: "48px",
                  borderRadius: "24px",
                  border: "1px solid #e5e7eb",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                }}
                className="space-y-8"
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderBottom: `3px solid ${estiloCopiaActual.accentBorder}`,
                    paddingBottom: "24px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "16px",
                    }}
                  >
                    <img
                      src="/LOGO.png"
                      alt="Llabrés Pocoví S.L."
                      style={{ height: "48px", objectFit: "contain" }}
                    />
                    <div>
                      <h1
                        style={{
                          fontSize: "16px",
                          fontWeight: "800",
                          color: "#111827",
                          textTransform: "uppercase",
                          letterSpacing: "-0.3px",
                          margin: 0,
                        }}
                      >
                        Transports i Excavacions Llabrés Pocoví S.L.
                      </h1>
                      <p
                        style={{
                          fontSize: "11px",
                          color: "#6b7280",
                          margin: "3px 0 0 0",
                        }}
                      >
                        C/ Bartolomé Oliver, 32 - 2º | 07198 PALMA
                      </p>
                      <p
                        style={{
                          fontSize: "11px",
                          color: "#6b7280",
                          margin: "1px 0",
                        }}
                      >
                        CIF: B-16551996 | Tel: 649 67 32 12
                      </p>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "6px 14px",
                        backgroundColor: estiloCopiaActual.badgeBg,
                        color: estiloCopiaActual.badgeColor,
                        border: `1px solid ${estiloCopiaActual.badgeBorder}`,
                        fontWeight: "700",
                        fontSize: "10px",
                        borderRadius: "8px",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      {copiaActiva}
                    </span>
                    <p
                      style={{
                        fontSize: "14px",
                        fontWeight: "800",
                        color: "#1f2937",
                        marginTop: "8px",
                        marginBottom: "2px",
                        fontFamily: "monospace",
                      }}
                    >
                      {informeSeleccionado.numero}
                    </p>
                    <p
                      style={{
                        fontSize: "11px",
                        color: "#6b7280",
                        margin: 0,
                      }}
                    >
                      Fecha: {informeSeleccionado.fecha} (
                      {informeSeleccionado.origen === "digital_app"
                        ? "Digital App 9..."
                        : "Bloc físico"}
                      )
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "16px",
                    fontSize: "11px",
                    backgroundColor: "rgba(255, 255, 255, 0.72)",
                    padding: "20px",
                    borderRadius: "14px",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div>
                    <p
                      style={{
                        color: "#94a3b8",
                        textTransform: "uppercase",
                        fontSize: "9px",
                        fontWeight: "700",
                        letterSpacing: "0.5px",
                        margin: "0 0 3px 0",
                      }}
                    >
                      Cliente:
                    </p>
                    <p
                      style={{
                        fontWeight: "700",
                        color: "#0f172a",
                        fontSize: "13px",
                        margin: 0,
                      }}
                    >
                      {informeSeleccionado.cliente}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{
                        color: "#94a3b8",
                        textTransform: "uppercase",
                        fontSize: "9px",
                        fontWeight: "700",
                        letterSpacing: "0.5px",
                        margin: "0 0 3px 0",
                      }}
                    >
                      En la Obra:
                    </p>
                    <p
                      style={{
                        fontWeight: "700",
                        color: "#0f172a",
                        fontSize: "13px",
                        margin: 0,
                      }}
                    >
                      {informeSeleccionado.obra || "Sin obra"}
                    </p>
                  </div>
                  <div
                    style={{
                      borderTop: "1px solid #e2e8f0",
                      paddingTop: "12px",
                      marginTop: "4px",
                    }}
                  >
                    <p
                      style={{
                        color: "#94a3b8",
                        textTransform: "uppercase",
                        fontSize: "9px",
                        fontWeight: "700",
                        letterSpacing: "0.5px",
                        margin: "0 0 3px 0",
                      }}
                    >
                      Operario / Chófer:
                    </p>
                    <p
                      style={{
                        fontWeight: "600",
                        color: "#334155",
                        fontSize: "12px",
                        margin: 0,
                      }}
                    >
                      {informeSeleccionado.operario || "Sin especificar"}
                    </p>
                  </div>
                  <div
                    style={{
                      borderTop: "1px solid #e2e8f0",
                      paddingTop: "12px",
                      marginTop: "4px",
                    }}
                  >
                    <p
                      style={{
                        color: "#94a3b8",
                        textTransform: "uppercase",
                        fontSize: "9px",
                        fontWeight: "700",
                        letterSpacing: "0.5px",
                        margin: "0 0 3px 0",
                      }}
                    >
                      Vehículo / Recurso · Horas:
                    </p>
                    <p
                      style={{
                        fontWeight: "600",
                        color: "#334155",
                        fontSize: "12px",
                        margin: 0,
                      }}
                    >
                      {informeSeleccionado.vehiculo || "Sin especificar"} ·{" "}
                      {informeSeleccionado.horas} horas
                    </p>
                  </div>
                </div>

                <div style={{ marginTop: "16px" }}>
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: "700",
                      color: "#475569",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      marginBottom: "12px",
                    }}
                  >
                    Trabajos y Conceptos Realizados
                  </p>
                  <table
                    style={{
                      width: "100%",
                      fontSize: "11px",
                      textAlign: "left",
                      borderCollapse: "collapse",
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          borderBottom: "2px solid #cbd5e1",
                          color: "#64748b",
                          textTransform: "uppercase",
                          fontSize: "9px",
                          letterSpacing: "0.5px",
                        }}
                      >
                        <th style={{ paddingBottom: "10px" }}>
                          Descripción del Trabajo
                        </th>
                        <th
                          style={{ paddingBottom: "10px", textAlign: "right" }}
                        >
                          Cantidad / Unidades
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {informeSeleccionado.lineas.map((linea, idx) => (
                        <tr
                          key={idx}
                          style={{ borderBottom: "1px solid #e2e8f0" }}
                        >
                          <td
                            style={{
                              paddingTop: "14px",
                              paddingBottom: "14px",
                              fontWeight: "500",
                              color: "#0f172a",
                              fontSize: "12px",
                            }}
                          >
                            {linea.concepto || "Sin concepto detallado"}
                          </td>
                          <td
                            style={{
                              paddingTop: "14px",
                              paddingBottom: "14px",
                              textAlign: "right",
                              fontWeight: "700",
                              color: "#1e293b",
                              fontSize: "12px",
                            }}
                          >
                            {linea.cantidad} uds
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {informeSeleccionado.firma && (
                  <div
                    style={{
                      padding: "16px 20px",
                      borderRadius: "14px",
                      border: "1px solid #e2e8f0",
                      backgroundColor: "rgba(255, 255, 255, 0.82)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "16px",
                    }}
                  >
                    <div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "9px",
                          fontWeight: "700",
                          textTransform: "uppercase",
                          color: "#64748b",
                        }}
                      >
                        Firma ({copiaActiva})
                      </p>
                      <p
                        style={{
                          margin: "4px 0 0 0",
                          fontSize: "12px",
                          fontWeight: "700",
                          color: "#0f172a",
                        }}
                      >
                        {informeSeleccionado.firma.firmadoPor}
                      </p>
                      <p
                        style={{
                          margin: "2px 0 0 0",
                          fontSize: "10px",
                          color: "#64748b",
                        }}
                      >
                        {informeSeleccionado.firma.firmadoEn}
                      </p>
                    </div>
                    <img
                      src={informeSeleccionado.firma.imagenDataUrl}
                      alt="Firma digital"
                      style={{ height: "56px", objectFit: "contain" }}
                    />
                  </div>
                )}

                <div
                  style={{
                    paddingTop: "24px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    fontSize: "9px",
                    color: "#94a3b8",
                    borderTop: "1px solid #e2e8f0",
                  }}
                >
                  <div>
                    <p
                      style={{
                        margin: 0,
                        fontWeight: "600",
                        color: "#64748b",
                      }}
                    >
                      Transports i Excavacions Llabrés Pocoví S.L. ·{" "}
                      {copiaActiva}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p
                      style={{
                        margin: 0,
                        fontWeight: "700",
                        color: estiloCopiaActual.accentBorder,
                      }}
                    >
                      LLABRÉS POCOVÍ
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Cabecera de acción de Informes diarios */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-50/60 via-white to-sky-50/50 px-5 py-4 rounded-[28px] border border-slate-200/80 shadow-[0_12px_28px_-14px_rgba(79,70,229,0.12)]">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-xs font-semibold text-slate-900">
                    {totalDigitalApp} Digital App (9...) · {totalTalonarioBloc}{" "}
                    Bloc físico
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {!rolSesionOperario && (
                    <div className="inline-flex items-center bg-white/90 p-1 rounded-full border border-slate-200/80 text-xs">
                      <button
                        type="button"
                        onClick={() => setRolActual("operario")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                          rolActual === "operario"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Operario
                      </button>
                      <button
                        type="button"
                        onClick={() => setRolActual("direccion")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${
                          rolActual === "direccion"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Dirección
                      </button>
                    </div>
                  )}

                  {rolActual === "direccion" &&
                    verPrecios &&
                    seleccionadosFactura.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            prepararConversionSeleccionados("albaran")
                          }
                          className="inline-flex items-center gap-1.5 bg-amber-100/85 hover:bg-amber-200/80 text-amber-950 border border-amber-200/80 font-medium text-xs px-3.5 py-2 rounded-full transition-colors cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Pasar a albarán ({seleccionadosFactura.length})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            prepararConversionSeleccionados("factura")
                          }
                          className="inline-flex items-center gap-1.5 bg-indigo-100/85 hover:bg-indigo-200/80 text-indigo-950 border border-indigo-200/80 font-medium text-xs px-3.5 py-2 rounded-full transition-colors cursor-pointer"
                        >
                          <Euro className="w-3.5 h-3.5" />
                          Facturar ({seleccionadosFactura.length})
                        </button>
                      </div>
                    )}

                  <button
                    type="button"
                    onClick={descargarListadoCsv}
                    className="inline-flex items-center gap-1.5 bg-sky-100/80 hover:bg-sky-200/80 text-sky-950 border border-sky-200/80 font-medium text-xs px-3.5 py-2 rounded-full transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-800" />
                    CSV
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOrigenForm("digital_app");
                      setTarifaManualActiva(false);
                      setAnomaliasConfirmadas(false);
                      setIsModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-4 py-2 rounded-full transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-4 h-4" />
                    Nuevo informe diario
                  </button>
                </div>
              </div>

              {!rolSesionOperario && rolActual === "direccion" && (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 bg-gradient-to-br from-indigo-50/45 via-white to-sky-50/35 rounded-[28px] border border-slate-200/80 p-5 space-y-3 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-indigo-600" />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                        Resumen dirección
                      </h2>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="bg-gradient-to-b from-amber-50/80 to-white rounded-2xl p-3.5 border border-amber-200/70">
                        <p className="text-[11px] text-slate-500">Pendientes</p>
                        <p className="text-base font-semibold text-amber-800 mt-0.5">
                          {resumenDireccion.pendientesCount}
                        </p>
                      </div>
                      <div className="bg-gradient-to-b from-sky-50/80 to-white rounded-2xl p-3.5 border border-sky-200/70">
                        <p className="text-[11px] text-slate-500">Revisados</p>
                        <p className="text-base font-semibold text-sky-800 mt-0.5">
                          {resumenDireccion.revisadosCount}
                        </p>
                      </div>
                      <div className="bg-gradient-to-b from-indigo-50/80 to-white rounded-2xl p-3.5 border border-indigo-200/70">
                        <p className="text-[11px] text-slate-500">
                          Horas sin facturar
                        </p>
                        <p className="text-base font-semibold text-indigo-950 mt-0.5">
                          {resumenDireccion.horasSinFacturar}h
                        </p>
                      </div>
                      <div className="bg-gradient-to-b from-rose-50/80 to-white rounded-2xl p-3.5 border border-rose-200/70">
                        <p className="text-[11px] text-slate-500">
                          App sin firma
                        </p>
                        <p className="text-base font-semibold text-rose-800 mt-0.5">
                          {resumenDireccion.sinFirmaApp}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-gradient-to-br from-amber-50/45 via-white to-white rounded-[28px] border border-slate-200/80 p-5 space-y-2.5 text-xs shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StickyNote className="w-4 h-4 text-amber-700" />
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                          Recordatorios
                        </h2>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {recordatorios.filter((r) => !r.completado).length}{" "}
                        activos
                      </span>
                    </div>

                    <form
                      onSubmit={(e) => void handleAgregarRecordatorio(e)}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        placeholder="Añadir recordatorio..."
                        value={nuevoRecordatorioTexto}
                        onChange={(e) =>
                          setNuevoRecordatorioTexto(e.target.value)
                        }
                        className="flex-1 px-3.5 py-2 bg-slate-50/90 border border-slate-200/80 rounded-full text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
                      >
                        Añadir
                      </button>
                    </form>

                    {recordatorios.length > 0 && (
                      <ul className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                        {recordatorios.map((rec) => (
                          <li
                            key={rec.id}
                            className="flex items-center justify-between gap-2 bg-white px-3 py-1.5 rounded-2xl border border-slate-200/75"
                          >
                            <button
                              type="button"
                              onClick={() => toggleRecordatorio(rec.id)}
                              className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                            >
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border ${
                                  rec.completado
                                    ? "bg-emerald-600 border-emerald-600 text-white"
                                    : "bg-white border-slate-300"
                                }`}
                              >
                                {rec.completado && <Check className="w-3 h-3" />}
                              </span>
                              <span
                                className={
                                  rec.completado
                                    ? "line-through text-slate-400"
                                    : "text-slate-700"
                                }
                              >
                                {rec.texto}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => borrarRecordatorio(rec.id)}
                              className="text-slate-400 hover:text-rose-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              )}

              <section className="bg-white/95 rounded-[28px] border border-slate-200/80 p-5 space-y-3 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.10)]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-indigo-600" />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                      Cronología App (9...)
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono bg-indigo-50 text-indigo-950 border border-indigo-200/80 px-3 py-0.5 rounded-full font-semibold">
                    Próximo Nº: {siguienteNumeroApp()}
                  </span>
                </div>

                {cronologiaDigitalApp.length > 0 && (
                  <div className="flex items-stretch gap-3 overflow-x-auto pb-1 text-xs">
                    {cronologiaDigitalApp.map((item, idx) => {
                      const colorTag =
                        ACENTOS_CRONOLOGIA[idx % ACENTOS_CRONOLOGIA.length];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setInformeSeleccionado(item)}
                          className="min-w-[235px] text-left bg-slate-50/75 hover:bg-indigo-50/45 rounded-2xl border border-slate-200/80 p-3.5 transition-colors shrink-0 cursor-pointer space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-mono font-semibold border px-2 py-0.5 rounded-full ${colorTag}`}
                            >
                              #{idx + 1} · {item.numero}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {item.fecha} · {formatearHoraCorta(item.creadoEn)}
                            </span>
                          </div>
                          <p className="font-semibold text-slate-900 truncate">
                            {item.obra || "Sin obra"}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {item.operario || "Sin operario"} ·{" "}
                            {item.vehiculo || "Sin vehículo"}
                          </p>
                          {item.firma && (
                            <p className="text-[10px] text-emerald-800 font-medium truncate">
                              Firmado · 3 copias
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-r from-sky-50/50 via-white to-indigo-50/40 p-4 rounded-[28px] border border-slate-200/80 shadow-[0_10px_24px_-14px_rgba(15,23,42,0.10)]">
                <div className="relative w-full max-w-md">
                  <Search className="w-3.5 h-3.5 text-indigo-500/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar por cliente, obra, operario, vehículo o número..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200/80 rounded-full text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center bg-white/90 p-1 rounded-full border border-slate-200/80 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setFiltroOrigen("todos")}
                      className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                        filtroOrigen === "todos"
                          ? "bg-indigo-100 text-indigo-950"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Todos ({informes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroOrigen("digital_app")}
                      className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                        filtroOrigen === "digital_app"
                          ? "bg-indigo-100 text-indigo-950"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      App 9... ({totalDigitalApp})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroOrigen("talonario_bloc")}
                      className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                        filtroOrigen === "talonario_bloc"
                          ? "bg-amber-100 text-amber-950"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Bloc físico ({totalTalonarioBloc})
                    </button>
                  </div>

                  <div className="inline-flex items-center bg-white/90 p-1 rounded-full border border-slate-200/80 text-[11px]">
                    {(
                      ["todos", "pendiente", "revisado", "facturado"] as const
                    ).map((est) => (
                      <button
                        key={est}
                        type="button"
                        onClick={() => setFiltroEstado(est)}
                        className={`px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer capitalize ${
                          filtroEstado === est
                            ? "bg-sky-100 text-sky-950"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {est}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {informesFiltrados.length === 0 ? (
                <div className="bg-white/95 rounded-[28px] border border-slate-200/80 p-10 text-center text-xs text-slate-500">
                  No hay informes diarios registrados. Pulsa en{" "}
                  <strong className="text-slate-800">
                    Nuevo informe diario
                  </strong>{" "}
                  para crear el primero.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {informesFiltrados.map((inf) => {
                    const estaSeleccionado = seleccionadosFactura.includes(inf.id);
                    const esApp = inf.origen === "digital_app";
                    const estiloEstado =
                      inf.estado === "facturado"
                        ? "bg-emerald-100/80 text-emerald-900 border-emerald-200/80"
                        : inf.estado === "revisado"
                        ? "bg-sky-100/80 text-sky-900 border-sky-200/80"
                        : "bg-amber-100/80 text-amber-950 border-amber-200/80";

                    const conceptosTexto = inf.lineas
                      .map((l) => l.concepto?.trim())
                      .filter(Boolean)
                      .join(", ");

                    return (
                      <div
                        key={inf.id}
                        className={`bg-gradient-to-br ${
                          esApp
                            ? "from-indigo-50/40 via-white to-white"
                            : "from-amber-50/45 via-white to-white"
                        } rounded-[28px] border p-5 space-y-3.5 transition-all hover:-translate-y-0.5 shadow-[0_10px_24px_-14px_rgba(15,23,42,0.10)] ${
                          estaSeleccionado
                            ? "border-indigo-400 ring-2 ring-indigo-200"
                            : "border-slate-200/80"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            {rolActual === "direccion" &&
                              verPrecios &&
                              inf.estado !== "facturado" && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSeleccionInforme(inf.id);
                                  }}
                                  className="text-slate-400 hover:text-slate-900 cursor-pointer"
                                >
                                  {estaSeleccionado ? (
                                    <CheckSquare className="w-5 h-5 text-indigo-600" />
                                  ) : (
                                    <Square className="w-5 h-5" />
                                  )}
                                </button>
                              )}
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[11px] font-mono font-semibold border px-2.5 py-0.5 rounded-full ${
                                    esApp
                                      ? "bg-indigo-100/80 text-indigo-950 border-indigo-200/75"
                                      : "bg-amber-100/80 text-amber-950 border-amber-200/75"
                                  }`}
                                >
                                  {inf.numero}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-white border border-slate-200/80 px-2 py-0.5 rounded-full">
                                  {esApp ? (
                                    <>
                                      <Smartphone className="w-3 h-3" />
                                      Digital App
                                    </>
                                  ) : (
                                    <>
                                      <BookOpen className="w-3 h-3" />
                                      Bloc físico
                                    </>
                                  )}
                                </span>
                              </div>
                              <h3
                                onClick={() => setInformeSeleccionado(inf)}
                                className="text-sm font-semibold text-slate-900 mt-1.5 hover:text-indigo-700 cursor-pointer transition-colors"
                              >
                                {inf.cliente || "Sin cliente asignado"}
                              </h3>
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider border ${estiloEstado}`}
                          >
                            {inf.estado}
                          </span>
                        </div>

                        <div
                          onClick={() => setInformeSeleccionado(inf)}
                          className="space-y-1 text-xs text-slate-600 cursor-pointer"
                        >
                          <p className="font-medium text-slate-800 truncate">
                            <span className="text-slate-400">Obra:</span>{" "}
                            {inf.obra || "Sin obra"}
                          </p>
                          <p className="text-slate-500">
                            <span className="text-slate-400">Operario:</span>{" "}
                            {inf.operario || "Sin especificar"}
                          </p>
                          <p className="text-slate-500">
                            <span className="text-slate-400">Vehículo:</span>{" "}
                            {inf.vehiculo || "Sin especificar"}
                          </p>
                          <p className="text-slate-500 italic truncate">
                            <span className="text-slate-400 not-italic">
                              Conceptos:
                            </span>{" "}
                            {conceptosTexto || "Sin concepto detallado"}
                          </p>
                        </div>

                        {rolActual === "direccion" &&
                          inf.estado !== "facturado" && (
                            <div className="flex items-center gap-1.5 flex-wrap pt-1">
                              {inf.estado === "pendiente" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCambiarEstadoInforme(
                                      inf,
                                      "revisado"
                                    )
                                  }
                                  className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-sky-100/80 hover:bg-sky-200/80 text-sky-950 border border-sky-200/80 cursor-pointer"
                                >
                                  Marcar revisado
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCambiarEstadoInforme(
                                    inf,
                                    "facturado"
                                  )
                                }
                                className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100/80 hover:bg-emerald-200/80 text-emerald-950 border border-emerald-200/80 cursor-pointer"
                              >
                                Marcar facturado
                              </button>
                            </div>
                          )}

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                          <span className="text-slate-500">
                            {inf.fecha} · {inf.horas}h
                          </span>
                          <div className="flex items-center gap-1.5">
                            {inf.firma && (
                              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full">
                                Firmado
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEnviarWhatsApp(inf)}
                              title="Enviar por WhatsApp"
                              className="p-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/80 cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEnviarCorreo(inf)}
                              title="Enviar por correo"
                              className="p-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200/80 cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            {puedeBorrarInforme && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleBorrarInforme(inf.id, inf.numero)
                                }
                                title="Borrar informe"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200/80 text-[11px] font-medium cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Borrar
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {isFacturaModalOpen &&
            documentoCreadoReciente &&
            facturaCreadaReciente && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/25 backdrop-blur-xs">
                <div className="min-h-full flex items-start justify-center p-4 py-8">
                  <div className="bg-white rounded-[34px] max-w-md w-full p-6 sm:p-7 space-y-4 border border-slate-200/80 text-xs shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {seleccionadosFactura.length > 0
                          ? "Convertir informes diarios"
                          : `${
                              tipoConversionForm === "albaran"
                                ? "Albarán"
                                : "Factura"
                            } generado (${numeroDocumentoEditado})`}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsFacturaModalOpen(false)}
                        className="p-1.5 rounded-full bg-slate-50 border border-slate-200/80 text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {avisoMezclaSeleccion && (
                      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/90 p-3 text-amber-950 space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0" />
                          <span>Clientes u obras distintos</span>
                        </div>
                        <p className="text-[11px] text-amber-900">
                          {avisoMezclaSeleccion}
                        </p>
                      </div>
                    )}

                    <div className="inline-flex items-center bg-slate-100 p-1 rounded-full border border-slate-200/80 gap-1">
                      <button
                        type="button"
                        onClick={() => cambiarTipoEnBorrador("albaran")}
                        className={`px-3.5 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                          tipoConversionForm === "albaran"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Albarán
                      </button>
                      <button
                        type="button"
                        onClick={() => cambiarTipoEnBorrador("factura")}
                        className={`px-3.5 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                          tipoConversionForm === "factura"
                            ? "bg-indigo-600 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Factura
                      </button>
                    </div>

                    <div className="space-y-2 text-slate-700">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500">
                          Número de documento
                        </label>
                        <input
                          type="text"
                          value={numeroDocumentoEditado}
                          onChange={(e) =>
                            setNumeroDocumentoEditado(e.target.value)
                          }
                          className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-2xl font-mono font-semibold text-slate-900"
                        />
                      </div>
                      <p>
                        <span className="text-slate-400">Cliente:</span>{" "}
                        <strong>{documentoCreadoReciente.cliente}</strong>
                      </p>
                      <p>
                        <span className="text-slate-400">Obra:</span>{" "}
                        <strong>{documentoCreadoReciente.obra}</strong>
                      </p>
                      <p>
                        <span className="text-slate-400">Partes incluidos:</span>{" "}
                        {documentoCreadoReciente.informesIds.length} (
                        {documentoCreadoReciente.totalHoras}h totales)
                      </p>
                      {documentoCreadoReciente.conceptosResumen.length > 0 && (
                        <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/75 space-y-1">
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Conceptos acumulados:
                          </p>
                          <p className="text-[11px] text-slate-700">
                            {documentoCreadoReciente.conceptosResumen.join(
                              " · "
                            )}
                          </p>
                        </div>
                      )}
                      {verPrecios && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500">
                            Importe estimado (€)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={importeEditado}
                            onChange={(e) => setImporteEditado(e.target.value)}
                            className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-2xl font-semibold text-slate-900"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => setIsFacturaModalOpen(false)}
                        className="px-4 py-2 font-medium text-slate-600 bg-slate-50 border border-slate-200/80 hover:bg-slate-100 rounded-full cursor-pointer"
                      >
                        Cerrar
                      </button>
                      {seleccionadosFactura.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleConfirmarConversionDocumento()
                          }
                          className="px-5 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-full cursor-pointer"
                        >
                          Generar{" "}
                          {tipoConversionForm === "albaran"
                            ? "albarán"
                            : "factura"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

          {isModalOpen && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/25 backdrop-blur-xs">
              <div className="min-h-full flex items-start justify-center p-4 py-6 sm:py-10">
                <div className="bg-gradient-to-br from-indigo-50/45 via-white to-sky-50/35 rounded-[34px] max-w-2xl w-full p-5 sm:p-7 space-y-4 border border-slate-200/80 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
                    <h3 className="text-base font-semibold text-slate-900">
                      Nuevo Informe Diario
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="p-1.5 rounded-full bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => handleArchivoFotoSubido(e, false)}
                    accept="image/*"
                    className="hidden"
                  />
                  <input
                    type="file"
                    ref={cameraInputRef}
                    onChange={(e) => handleArchivoFotoSubido(e, true)}
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                  />

                  {origenForm === "talonario_bloc" && (
                    <div className="bg-white/95 p-4 rounded-2xl border border-dashed border-indigo-200 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-2xl bg-indigo-100 text-indigo-800 flex items-center justify-center shrink-0">
                            <Camera className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-900">
                              Escanear talonario desde cámara o subir foto
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 border border-indigo-200/80 hover:bg-indigo-100 text-xs font-medium text-indigo-950 rounded-full transition-colors cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5 text-indigo-700" />
                            Cámara
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 border border-amber-200/80 hover:bg-amber-100 text-xs font-medium text-amber-950 rounded-full transition-colors cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-amber-800" />
                            Subir foto
                          </button>
                        </div>
                      </div>

                      {adjuntoUrlForm && (
                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                          <img
                            src={adjuntoUrlForm}
                            alt="Vista previa del parte escaneado"
                            className="h-24 rounded-xl border border-slate-200/80 object-contain bg-slate-50 p-1"
                          />
                          <button
                            type="button"
                            onClick={() => setAdjuntoUrlForm("")}
                            className="text-[11px] text-rose-700 hover:underline cursor-pointer"
                          >
                            Quitar captura
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handleCrearInforme(e)}
                    className="space-y-4 text-xs"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          Tipo de informe
                        </label>
                        <select
                          value={origenForm}
                          onChange={(e) =>
                            setOrigenForm(e.target.value as OrigenInforme)
                          }
                          className="w-full px-3.5 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 cursor-pointer font-medium text-slate-900"
                        >
                          <option value="digital_app">
                            Digital en App ({siguienteNumeroApp()})
                          </option>
                          <option value="talonario_bloc">
                            Talonario en Bloc físico (numeración manual)
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          {origenForm === "digital_app"
                            ? "Número correlativo App (serie 9...)"
                            : "Numeración manual del bloc físico"}
                        </label>
                        {origenForm === "digital_app" ? (
                          <input
                            type="text"
                            disabled
                            value={siguienteNumeroApp()}
                            className="w-full px-3.5 py-2.5 bg-white text-indigo-900 border border-slate-200/80 rounded-2xl font-mono font-semibold cursor-not-allowed"
                          />
                        ) : (
                          <input
                            type="text"
                            placeholder="Escribe aquí el número físico (ej. Nº010425)"
                            value={numBlocManualForm}
                            onChange={(e) => setNumBlocManualForm(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 font-mono font-semibold text-slate-900"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          Obra
                        </label>
                        <select
                          value={obraSeleccionadaForm}
                          onChange={(e) => handleCambiarObra(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 cursor-pointer font-medium text-slate-900"
                        >
                          {obrasOficiales.map((o, idx) => (
                            <option key={idx} value={o.nombre}>
                              {o.nombre}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          Cliente
                        </label>
                        <input
                          type="text"
                          disabled
                          value={clienteForm}
                          className="w-full px-3.5 py-2.5 bg-slate-50 text-slate-600 border border-slate-200/80 rounded-2xl font-semibold cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          Operario / Chófer
                        </label>
                        {rolSesionOperario ? (
                          <input
                            type="text"
                            disabled
                            value={
                              operarioSesionNombre ||
                              operarioForm ||
                              "Operario"
                            }
                            className="w-full px-3 py-2.5 bg-slate-50 text-slate-600 border border-slate-200/80 rounded-2xl font-medium cursor-not-allowed"
                          />
                        ) : (
                          <select
                            value={operarioForm}
                            onChange={(e) =>
                              handleCambiarOperario(e.target.value)
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 cursor-pointer font-medium text-slate-900"
                          >
                            {operariosDisponibles.length === 0 ? (
                              <option value="">Sin operarios en BD</option>
                            ) : (
                              operariosDisponibles.map((op, idx) => (
                                <option key={idx} value={op}>
                                  {op}
                                </option>
                              ))
                            )}
                          </select>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          Vehículo / Recurso
                        </label>
                        <select
                          value={vehiculoForm}
                          onChange={(e) => {
                            setTarifaManualActiva(false);
                            setVehiculoForm(e.target.value);
                          }}
                          className="w-full px-3 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 cursor-pointer font-medium text-slate-900"
                        >
                          {vehiculosDisponibles.length === 0 ? (
                            <option value="">Sin vehículos</option>
                          ) : (
                            vehiculosDisponibles.map((veh, idx) => (
                              <option key={idx} value={veh}>
                                {veh}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-medium text-slate-700">
                          Fecha
                        </label>
                        <input
                          type="date"
                          value={fechaForm}
                          onChange={(e) => setFechaForm(e.target.value)}
                          className="w-full px-3 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 text-slate-900"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <label className="font-medium text-slate-700">
                            Horas Totales
                          </label>
                          {Number(horasForm) > 0 && (
                            <button
                              type="button"
                              onClick={sincronizarHorasConConcepto}
                              className="text-[10px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                            >
                              Pasar a uds
                            </button>
                          )}
                        </div>
                        <input
                          type="number"
                          step="0.5"
                          placeholder="Ej. 8"
                          value={horasForm}
                          onChange={(e) => setHorasForm(e.target.value)}
                          className="w-full px-3 py-2.5 bg-white border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-200 text-slate-900"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={conMartilloForm}
                        onChange={(e) => {
                          setTarifaManualActiva(false);
                          setConMartilloForm(e.target.checked);
                        }}
                      />
                      <span>Con martillo</span>
                    </label>

                    {!rolSesionOperario && rolActual !== "operario" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white/95 p-3.5 rounded-2xl border border-slate-200/80 text-xs">
                        <div className="space-y-1">
                          <label className="font-medium text-slate-500">
                            Tarifa referencia (€/h)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={precioHoraForm}
                            onChange={(e) => {
                              setTarifaManualActiva(true);
                              setPrecioHoraForm(e.target.value);
                            }}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl font-semibold text-slate-900"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="font-medium text-slate-500 block">
                            Importe estimado horas
                          </span>
                          <p className="px-2.5 py-1.5 font-semibold text-slate-900">
                            {(
                              (Number(horasForm) || 0) *
                              (Number(precioHoraForm) || 0)
                            ).toFixed(2)}{" "}
                            €
                          </p>
                        </div>
                        <div className="space-y-1">
                          <span className="font-medium text-slate-500 block">
                            Mano de obra (30 €/h)
                          </span>
                          <p className="px-2.5 py-1.5 font-semibold text-amber-900">
                            {((Number(horasForm) || 0) * 30).toFixed(2)} €
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="font-semibold text-slate-800 uppercase tracking-wider text-[11px]">
                          Conceptos y Trabajos Realizados
                        </label>
                        <button
                          type="button"
                          onClick={agregarLinea}
                          className="font-semibold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Añadir concepto
                        </button>
                      </div>

                      {conceptosSugeridos.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap bg-white/95 p-2.5 rounded-2xl border border-slate-200/80">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-800 mr-1">
                            <Sparkles className="w-3 h-3" />
                            Autocompletar:
                          </span>
                          {conceptosSugeridos.map((sugerencia) => (
                            <button
                              key={sugerencia}
                              type="button"
                              onClick={() =>
                                aplicarSugerenciaConcepto(sugerencia)
                              }
                              className="text-[11px] bg-indigo-50/70 hover:bg-indigo-100 text-slate-700 hover:text-indigo-950 border border-indigo-200/70 px-2.5 py-1 rounded-full transition-colors cursor-pointer truncate max-w-[230px]"
                            >
                              {sugerencia}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2">
                        {lineasForm.map((linea) => (
                          <div
                            key={linea.id}
                            className="grid grid-cols-12 gap-2 items-center bg-white/95 p-2.5 rounded-2xl border border-slate-200/80"
                          >
                            <div className="col-span-9">
                              <input
                                type="text"
                                placeholder="Descripción del trabajo (ej. 12 balas, viaje de áridos...)"
                                value={linea.concepto}
                                onChange={(e) =>
                                  actualizarLinea(
                                    linea.id,
                                    "concepto",
                                    e.target.value
                                  )
                                }
                                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-200 text-slate-900"
                              />
                            </div>
                            <div className="col-span-2">
                              <input
                                type="number"
                                placeholder="Cant."
                                value={linea.cantidad}
                                onChange={(e) =>
                                  actualizarLinea(
                                    linea.id,
                                    "cantidad",
                                    Number(e.target.value)
                                  )
                                }
                                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-200 text-center text-slate-900"
                              />
                            </div>
                            <div className="col-span-1 text-center">
                              <button
                                type="button"
                                onClick={() => eliminarLinea(linea.id)}
                                className="text-slate-400 hover:text-rose-700 transition-colors cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {origenForm === "digital_app" && (
                      <PadFirma
                        canvasRef={firmaFormCanvasRef}
                        tieneTrazo={tieneTrazoForm}
                        setTieneTrazo={setTieneTrazoForm}
                        firmadoPor={firmadoPorForm}
                        setFirmadoPor={setFirmadoPorForm}
                        onLimpiar={() =>
                          limpiarCanvas(firmaFormCanvasRef, setTieneTrazoForm)
                        }
                      />
                    )}

                    {anomaliasActuales.length > 0 && (
                      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/90 p-3.5 space-y-2">
                        <div className="flex items-center gap-1.5 font-semibold text-amber-950">
                          <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0" />
                          <span>Avisos antes de guardar:</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-amber-900 text-[11px]">
                          {anomaliasActuales.map((a) => (
                            <li key={a.id}>{a.mensaje}</li>
                          ))}
                        </ul>
                        {anomaliasActuales.some((a) => a.nivel === "aviso") &&
                          !anomaliasActuales.some((a) => a.nivel === "error") && (
                            <p className="text-[11px] font-medium text-amber-950 pt-0.5">
                              {anomaliasConfirmadas
                                ? "Pulsa en «Confirmar y guardar» para guardar."
                                : "Al pulsar «Guardar informe diario» se pedirá confirmación."}
                            </p>
                          )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="px-4 py-2 font-medium text-slate-600 bg-white border border-slate-200/80 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-full transition-colors cursor-pointer"
                      >
                        {anomaliasActuales.some((a) => a.nivel === "aviso") &&
                        !anomaliasActuales.some((a) => a.nivel === "error") &&
                        anomaliasConfirmadas
                          ? "Confirmar y guardar"
                          : "Guardar informe diario"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {avisoToast && (
            <div
              className={`fixed bottom-4 right-4 z-50 rounded-2xl px-4 py-3 text-xs font-medium shadow-lg text-white flex items-center gap-3 ${
                avisoToast.tipo === "error"
                  ? "bg-rose-700"
                  : avisoToast.tipo === "ok"
                  ? "bg-emerald-700"
                  : "bg-slate-900"
              }`}
            >
              <span>{avisoToast.texto}</span>
              <button
                type="button"
                onClick={() => setAvisoToast(null)}
                className="w-5 h-5 rounded-full hover:bg-black/15 flex items-center justify-center cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </ModuloShell>
  );
}