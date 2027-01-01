"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { supabase } from "../../lib/supabaseClient";
import {
  Building2,
  Users,
  Truck,
  RefreshCw,
  Download,
  FileText,
  CheckCircle2,
  AlertTriangle,
  X,
  Calendar,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  Sparkles,
  Plus,
  RotateCcw,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

type RolInterno = "admin" | "jefe" | "operario";
type NivelAnalisis = "OBRAS" | "OPERARIOS" | "VEHICULOS";
type ModoGraficoDerecho = "PRODUCCION" | "COSTES";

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
  beneficioSimulado: number;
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

const ALL_KEY = "__TODAS__";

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

function escaparPdf(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function construirBlobPdfEsquematico(
  titulo: string,
  subtitulo: string,
  lineas: string[]
): Blob {
  const cmds: string[] = [
    "BT",
    "/F1 16 Tf",
    "42 795 Td",
    `(${escaparPdf(titulo)}) Tj`,
    "/F1 10 Tf",
    "0 -18 Td",
    `(${escaparPdf(subtitulo)}) Tj`,
    "0 -24 Td",
    "/F1 10 Tf",
  ];

  for (const linea of lineas) {
    cmds.push(`(${escaparPdf(linea)}) Tj`);
    cmds.push("0 -15 Td");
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
  const [guardandoSim, setGuardandoSim] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [nivel, setNivel] = useState<NivelAnalisis>("OBRAS");
  const [seleccionadaClave, setSeleccionadaClave] = useState<string>(ALL_KEY);
  const [modoGrafico, setModoGrafico] =
    useState<ModoGraficoDerecho>("PRODUCCION");
  const [busqueda, setBusqueda] = useState("");

  const [usarRangoFecha, setUsarRangoFecha] = useState(false);
  const [fechaDesde, setFechaDesde] = useState("2026-11-01");
  const [fechaHasta, setFechaHasta] = useState("2026-11-30");

  const [umbralViable, setUmbralViable] = useState(15);
  const [umbralAjustado, setUmbralAjustado] = useState(0);
  const [simulacionDraft, setSimulacionDraft] = useState<Record<string, number>>(
    {}
  );
  const [ajustePctSlider, setAjustePctSlider] = useState(0);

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
      }, 5000);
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

        const inicialSim: Record<string, number> = {};
        listaViab.forEach((row) => {
          const cod = normalizarCodigoObra(row.cod_obra);
          if (
            cod &&
            row.facturacion_simulada !== undefined &&
            row.facturacion_simulada !== null
          ) {
            inicialSim[cod] = Number(row.facturacion_simulada) || 0;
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

    const filasObras: FilaAnalisis[] = Array.from(obrasMeta.keys()).map(
      (cod) => {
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
          simDraft !== undefined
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
          beneficioSimulado: benSim,
          margenSimulado: margenSim,
          sinFacturar: facEmitida <= 0 && prodPartes <= 0,
          enPerdida: beneficio < 0,
        };
      }
    );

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
      const simVal = simulacionDraft[`OP-${key}`] ?? item.prod;
      const benSim = simVal - item.costeHoras;
      const marSim = simVal > 0 ? (benSim / simVal) * 100 : 0;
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
        facturacionSimulada: simVal,
        beneficioSimulado: benSim,
        margenSimulado: marSim,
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
        const simVal = simulacionDraft[`VEH-${mat}`] ?? infoVeh.prod;
        const benSim = simVal - costeTot;
        const marSim = simVal > 0 ? (benSim / simVal) * 100 : 0;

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
          facturacionSimulada: simVal,
          beneficioSimulado: benSim,
          margenSimulado: marSim,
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

  const listaNivel = useMemo(
    () => calculosCompletos[nivel] || [],
    [calculosCompletos, nivel]
  );

  const registroActivo = useMemo<FilaAnalisis>(() => {
    if (seleccionadaClave !== ALL_KEY) {
      const encontrada = listaNivel.find((f) => f.clave === seleccionadaClave);
      if (encontrada) return encontrada;
    }

    const horas = listaNivel.reduce((a, f) => a + f.horas, 0);
    const prodPartes = listaNivel.reduce((a, f) => a + f.produccionPartes, 0);
    const facEmitida = listaNivel.reduce((a, f) => a + f.facturacionEmitida, 0);
    const facBase = listaNivel.reduce((a, f) => a + f.facturacionBase, 0);
    const costeHoras = listaNivel.reduce((a, f) => a + f.costeHoras, 0);
    const gasA = listaNivel.reduce((a, f) => a + f.gasoilA, 0);
    const gasB = listaNivel.reduce((a, f) => a + f.gasoilB, 0);
    const gasTotal = listaNivel.reduce((a, f) => a + f.gasoilTotal, 0);
    const costeTotal = listaNivel.reduce((a, f) => a + f.costeTotal, 0);
    const beneficio = facBase - costeTotal;
    const margenReal = facBase > 0 ? (beneficio / facBase) * 100 : 0;
    const facSim = listaNivel.reduce((a, f) => a + f.facturacionSimulada, 0);
    const benSim = facSim - costeTotal;
    const margenSim = facSim > 0 ? (benSim / facSim) * 100 : 0;

    return {
      clave: ALL_KEY,
      titulo: `Consolidado general (${nivel.toLowerCase()})`,
      subtitulo: `${listaNivel.length} registros incluidos`,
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
      beneficioSimulado: benSim,
      margenSimulado: margenSim,
      sinFacturar: facBase <= 0,
      enPerdida: beneficio < 0,
    };
  }, [listaNivel, seleccionadaClave, nivel]);

  const semaforo = useMemo(() => {
    const refMargen =
      Math.abs(registroActivo.facturacionSimulada - registroActivo.facturacionBase) >
      0.01
        ? registroActivo.margenSimulado
        : registroActivo.margenReal;

    if (refMargen >= umbralViable) {
      return {
        estado: "VIABLE",
        badgeClass: "bg-emerald-100 text-emerald-900",
        dotClass: "bg-emerald-500 ring-4 ring-emerald-100",
        cardClass: "border-emerald-200/80 from-emerald-50/55 via-white to-white",
        desc: `Margen (${formatearPorcentaje(
          refMargen
        )}) por encima o igual al umbral viable (${formatearPorcentaje(
          umbralViable
        )}).`,
      };
    }
    if (refMargen >= umbralAjustado) {
      return {
        estado: "MARGEN AJUSTADO",
        badgeClass: "bg-amber-100 text-amber-950",
        dotClass: "bg-amber-500 ring-4 ring-amber-100",
        cardClass: "border-amber-200/80 from-amber-50/60 via-white to-white",
        desc: `Margen (${formatearPorcentaje(
          refMargen
        )}) en zona ajustada; conviene revisar costes o facturación para llegar a ${formatearPorcentaje(
          umbralViable
        )}.`,
      };
    }
    return {
      estado: "NO VIABLE",
      badgeClass: "bg-rose-100 text-rose-900",
      dotClass: "bg-rose-500 ring-4 ring-rose-100",
      cardClass: "border-rose-200/85 from-rose-50/65 via-white to-white",
      desc: `Margen (${formatearPorcentaje(
        refMargen
      )}) por debajo del mínimo (${formatearPorcentaje(
        umbralAjustado
      )}). Costes superiores al ingreso o margen insuficiente.`,
    };
  }, [registroActivo, umbralViable, umbralAjustado]);

  const filasTabla = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return listaNivel;
    return listaNivel.filter(
      (f) =>
        f.titulo.toLowerCase().includes(q) ||
        f.subtitulo.toLowerCase().includes(q) ||
        f.clave.toLowerCase().includes(q)
    );
  }, [listaNivel, busqueda]);

  function actualizarSimulacionActiva(nuevoValor: number) {
    const limpio = Math.max(0, Number(nuevoValor) || 0);
    if (registroActivo.clave === ALL_KEY) {
      const baseActual = registroActivo.facturacionBase;
      if (baseActual > 0) {
        const ratio = limpio / baseActual;
        setSimulacionDraft((prev) => {
          const next = { ...prev };
          listaNivel.forEach((f) => {
            next[f.clave] = Math.round(f.facturacionBase * ratio * 100) / 100;
          });
          return next;
        });
      }
    } else {
      setSimulacionDraft((prev) => ({
        ...prev,
        [registroActivo.clave]: limpio,
      }));
    }

    const base = registroActivo.facturacionBase;
    if (base > 0) {
      const pct = Math.round(((limpio - base) / base) * 100);
      setAjustePctSlider(Math.max(-50, Math.min(50, pct)));
    } else {
      setAjustePctSlider(0);
    }
  }

  function aplicarAjustePorcentual(pct: number) {
    setAjustePctSlider(pct);
    const base = registroActivo.facturacionBase;
    const calculado = Math.max(0, Math.round(base * (1 + pct / 100) * 100) / 100);
    if (registroActivo.clave === ALL_KEY) {
      setSimulacionDraft((prev) => {
        const next = { ...prev };
        listaNivel.forEach((f) => {
          next[f.clave] =
            Math.round(f.facturacionBase * (1 + pct / 100) * 100) / 100;
        });
        return next;
      });
    } else {
      setSimulacionDraft((prev) => ({
        ...prev,
        [registroActivo.clave]: calculado,
      }));
    }
  }

  async function guardarSimulacionEnSupabase() {
    if (nivel !== "OBRAS" || registroActivo.clave === ALL_KEY) {
      pushToast(
        "alerta",
        "Selecciona una obra",
        "Para guardar en base de datos, selecciona una obra individual."
      );
      return;
    }

    setGuardandoSim(true);
    try {
      const cod = registroActivo.clave;
      const valor = registroActivo.facturacionSimulada;
      const existente = viabilidadBd.find(
        (r) => normalizarCodigoObra(r.cod_obra) === cod
      );

      if (existente) {
        const { error } = await supabase
          .from("viabilidad")
          .update({
            facturacion_simulada: valor,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existente.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("viabilidad").insert({
          cod_obra: cod,
          facturacion_simulada: valor,
        });
        if (error) throw error;
      }

      pushToast(
        "exito",
        "Simulación guardada",
        `${cod}: ${formatearMoneda(valor)}.`
      );
      await cargarDatos(false);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo guardar simulación";
      pushToast("error", "Error", msg);
    } finally {
      setGuardandoSim(false);
    }
  }

  function descargarPdfReal() {
    const fechaHoy = new Date().toLocaleDateString("es-ES");
    const r = registroActivo;
    const suelo20 =
      100 - Math.min(95, Math.max(0, umbralViable)) > 0
        ? r.costeTotal /
          (1 - Math.min(95, Math.max(0, umbralViable)) / 100)
        : r.costeTotal;

    const lineasPdf = [
      `Fecha de informe: ${fechaHoy} | Estado: ${semaforo.estado}`,
      `Detalle: ${r.subtitulo} | Horas registradas: ${formatearHoras(r.horas)}`,
      "------------------------------------------------------------------------",
      "ESQUEMA DE VIABILIDAD (ORIGEN -> CONSUMOS -> BALANCE)",
      `1. ORIGEN: Facturas validas ${formatearMoneda(
        r.facturacionEmitida
      )} | Partes ${formatearMoneda(
        r.produccionPartes
      )} | Base ${formatearMoneda(r.facturacionBase)}`,
      `2. CONSUMOS: Coste horas ${formatearMoneda(
        r.costeHoras
      )} | Gasoil A ${formatearMoneda(r.gasoilA)} | Gasoil B ${formatearMoneda(
        r.gasoilB
      )}`,
      `   Gasoil total: ${formatearMoneda(
        r.gasoilTotal
      )} | Coste total: ${formatearMoneda(r.costeTotal)}`,
      `3. BALANCE REAL: Beneficio ${formatearMoneda(
        r.beneficio
      )} | Margen real ${formatearPorcentaje(r.margenReal)}`,
      "------------------------------------------------------------------------",
      "ESCENARIO SIMULADO Y OBJETIVO",
      `Facturacion simulada: ${formatearMoneda(
        r.facturacionSimulada
      )} | Beneficio simulado: ${formatearMoneda(
        r.beneficioSimulado
      )} | Margen sim.: ${formatearPorcentaje(r.margenSimulado)}`,
      `Facturacion orientativa para margen ${formatearPorcentaje(
        umbralViable
      )}: ${formatearMoneda(suelo20)}`,
    ];

    const blob = construirBlobPdfEsquematico(
      `INFORME ESQUEMATICO DE VIABILIDAD - ${r.titulo}`,
      "APP GESTION INTEGRA - Analisis economico y operativo",
      lineasPdf
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `viabilidad-${r.clave.toLowerCase()}-${new Date()
      .toISOString()
      .slice(0, 10)}.pdf`;
    link.click();
    URL.revokeObjectURL(url);

    pushToast(
      "exito",
      "PDF generado",
      "Se ha descargado el informe esquemático en formato PDF."
    );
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
      ...filasTabla.map((f) => [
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
      .map((row) =>
        row.map((c) => `"${String(c ?? "").replaceAll('"', '""')}"`).join(";")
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

  const barrasEcon = [
    {
      etiqueta: "Coste total",
      valor: registroActivo.costeTotal,
      color: "bg-rose-500",
    },
    {
      etiqueta: "Fact. base",
      valor: registroActivo.facturacionBase,
      color: "bg-slate-900",
    },
    {
      etiqueta: "Fact. simulada",
      valor: registroActivo.facturacionSimulada,
      color: "bg-blue-600",
    },
    {
      etiqueta: "Beneficio real",
      valor: registroActivo.beneficio,
      color: registroActivo.beneficio >= 0 ? "bg-emerald-500" : "bg-rose-400",
    },
    {
      etiqueta: "Beneficio sim.",
      valor: registroActivo.beneficioSimulado,
      color:
        registroActivo.beneficioSimulado >= 0
          ? "bg-indigo-500"
          : "bg-rose-400",
    },
  ];
  const maxAbsEcon = Math.max(
    ...barrasEcon.map((b) => Math.abs(b.valor)),
    1
  );

  const barrasDerecha =
    modoGrafico === "PRODUCCION"
      ? [
          {
            etiqueta: "Horas",
            valor: registroActivo.horas,
            texto: formatearHoras(registroActivo.horas),
            color: "bg-sky-500",
          },
          {
            etiqueta: "Partes (€)",
            valor: registroActivo.produccionPartes,
            texto: formatearMoneda(registroActivo.produccionPartes),
            color: "bg-indigo-500",
          },
          {
            etiqueta: "Facturas (€)",
            valor: registroActivo.facturacionEmitida,
            texto: formatearMoneda(registroActivo.facturacionEmitida),
            color: "bg-emerald-500",
          },
        ]
      : [
          {
            etiqueta: "Coste horas",
            valor: registroActivo.costeHoras,
            texto: formatearMoneda(registroActivo.costeHoras),
            color: "bg-blue-500",
          },
          {
            etiqueta: "Gasoil A",
            valor: registroActivo.gasoilA,
            texto: formatearMoneda(registroActivo.gasoilA),
            color: "bg-amber-500",
          },
          {
            etiqueta: "Gasoil B",
            valor: registroActivo.gasoilB,
            texto: formatearMoneda(registroActivo.gasoilB),
            color: "bg-orange-500",
          },
        ];
  const maxDerecha = Math.max(...barrasDerecha.map((b) => b.valor), 1);

  return (
    <ModuloShell
      titulo="Viabilidad y rentabilidad"
      descripcion="Panel interactivo de simulación, esquema de costes y rentabilidad sobre datos reales."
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

        {/* Cabecera de nivel, selector y exportación PDF/CSV */}
        <section className="bg-gradient-to-r from-indigo-50/70 via-white to-sky-50/60 border border-slate-200/80 rounded-3xl p-4 sm:p-5 shadow-[0_12px_28px_-14px_rgba(79,70,229,0.12)] space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xs">
                VO
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  Viabilidad de Obra — Panel Interactivo
                </h2>
                <p className="text-[11px] text-slate-500">
                  Cruce de partes diarios, Gasoil A/B y facturas válidas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-white/90 p-1 rounded-2xl border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => {
                    setNivel("OBRAS");
                    setSeleccionadaClave(ALL_KEY);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer font-medium transition-all ${
                    nivel === "OBRAS"
                      ? "bg-sky-100 text-sky-950"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Obras
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNivel("OPERARIOS");
                    setSeleccionadaClave(ALL_KEY);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer font-medium transition-all ${
                    nivel === "OPERARIOS"
                      ? "bg-indigo-100 text-indigo-950"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Operarios
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNivel("VEHICULOS");
                    setSeleccionadaClave(ALL_KEY);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer font-medium transition-all ${
                    nivel === "VEHICULOS"
                      ? "bg-amber-100 text-amber-950"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  Vehículos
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
                onClick={descargarPdfReal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer transition-all"
              >
                <FileText className="w-3.5 h-3.5" />
                Descargar PDF
              </button>

              <button
                type="button"
                onClick={exportarCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100/85 hover:bg-amber-200/80 text-amber-950 font-medium cursor-pointer transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              <label
                htmlFor="selectorViabilidad"
                className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
              >
                Elemento activo:
              </label>
              <select
                id="selectorViabilidad"
                value={seleccionadaClave}
                onChange={(e) => setSeleccionadaClave(e.target.value)}
                className="flex-1 max-w-md rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value={ALL_KEY}>
                  Todas ({nivel.toLowerCase()} — Consolidado)
                </option>
                {listaNivel.map((item) => (
                  <option key={item.clave} value={item.clave}>
                    {item.titulo}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  if (listaNivel.length > 0) {
                    setSeleccionadaClave(listaNivel[0].clave);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-700 font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Primer registro
              </button>

              <button
                type="button"
                onClick={() => {
                  setSimulacionDraft({});
                  setAjustePctSlider(0);
                  setSeleccionadaClave(ALL_KEY);
                  pushToast(
                    "exito",
                    "Simulación restablecida",
                    "Se han recuperado los importes base."
                  );
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 text-slate-700 font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restablecer
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setUsarRangoFecha((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer transition-all ${
                  usarRangoFecha
                    ? "bg-indigo-600 text-white font-medium"
                    : "bg-white text-slate-700 border border-slate-200/80"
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
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800"
                  />
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800"
                  />
                </>
              )}
            </div>
          </div>
        </section>

        {/* Semáforo de viabilidad + umbrales */}
        <section
          className={`rounded-3xl border bg-gradient-to-r p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 text-xs ${semaforo.cardClass}`}
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <div className={`w-4 h-4 rounded-full shrink-0 ${semaforo.dotClass}`} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Semáforo de viabilidad
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${semaforo.badgeClass}`}
                >
                  {semaforo.estado}
                </span>
                <span className="text-slate-700 font-medium">
                  · {registroActivo.titulo}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">{semaforo.desc}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/90 border border-slate-200/75 rounded-2xl px-3.5 py-2">
            <span className="font-medium text-slate-600">Viable ≥</span>
            <input
              type="number"
              step="0.5"
              value={umbralViable}
              onChange={(e) => setUmbralViable(Number(e.target.value) || 0)}
              className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right font-semibold text-slate-900"
            />
            <span className="text-slate-400">%</span>
            <span className="text-slate-300">|</span>
            <span className="font-medium text-slate-600">Ajustado ≥</span>
            <input
              type="number"
              step="0.5"
              value={umbralAjustado}
              onChange={(e) => setUmbralAjustado(Number(e.target.value) || 0)}
              className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right font-semibold text-slate-900"
            />
            <span className="text-slate-400">%</span>
          </div>
        </section>

        {/* 4 KPIs principales */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Beneficio real
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                Base − Coste
              </span>
            </div>
            <div
              className={`mt-2 text-xl sm:text-2xl font-semibold ${
                registroActivo.beneficio >= 0
                  ? "text-slate-900"
                  : "text-rose-700"
              }`}
            >
              {formatearMoneda(registroActivo.beneficio)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Coste total: {formatearMoneda(registroActivo.costeTotal)}
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Margen real
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                Beneficio / Base
              </span>
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-semibold text-slate-900">
              {formatearPorcentaje(registroActivo.margenReal)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Ingreso base: {formatearMoneda(registroActivo.facturacionBase)}
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-blue-600">
                Beneficio simulado
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                Sim. − Coste
              </span>
            </div>
            <div
              className={`mt-2 text-xl sm:text-2xl font-semibold ${
                registroActivo.beneficioSimulado >= 0
                  ? "text-blue-700"
                  : "text-rose-700"
              }`}
            >
              {formatearMoneda(registroActivo.beneficioSimulado)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Fact. simulada:{" "}
              {formatearMoneda(registroActivo.facturacionSimulada)}
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/80 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-indigo-600">
                Margen simulado
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                Simulación
              </span>
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-semibold text-indigo-700">
              {formatearPorcentaje(registroActivo.margenSimulado)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Horas: {formatearHoras(registroActivo.horas)} · Gasoil:{" "}
              {formatearMoneda(registroActivo.gasoilTotal)}
            </p>
          </div>
        </section>

        {/* Esquema visual en 3 pasos + Panel interactivo de simulación */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 text-xs">
          {/* Izquierda (7 cols): Esquema visual claro para enseñar a dirección */}
          <div className="xl:col-span-7 rounded-3xl bg-gradient-to-br from-amber-50/55 via-white to-indigo-50/40 border border-slate-200/80 p-5 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.10)] space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-900 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Esquema de Rentabilidad en 3 Pasos
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Lectura directa de entradas, consumos de horas/gasoil y
                    resultado final.
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {registroActivo.subtitulo}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-sky-50/85 border border-sky-200/70 p-3.5 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-800 block">
                  1 · Entradas (Base)
                </span>
                <strong className="text-sm font-semibold text-slate-900 block">
                  {formatearMoneda(registroActivo.facturacionBase)}
                </strong>
                <p className="text-[11px] text-slate-600">
                  Facturas: {formatearMoneda(registroActivo.facturacionEmitida)}{" "}
                  · Partes: {formatearMoneda(registroActivo.produccionPartes)}
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/85 border border-amber-200/70 p-3.5 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 block">
                  2 · Consumos reales
                </span>
                <strong className="text-sm font-semibold text-slate-900 block">
                  {formatearMoneda(registroActivo.costeTotal)}
                </strong>
                <p className="text-[11px] text-slate-600">
                  Horas: {formatearMoneda(registroActivo.costeHoras)} · Gasoil
                  A: {formatearMoneda(registroActivo.gasoilA)} · Gasoil B:{" "}
                  {formatearMoneda(registroActivo.gasoilB)}
                </p>
              </div>

              <div className="rounded-2xl bg-indigo-50/85 border border-indigo-200/70 p-3.5 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-800 block">
                  3 · Balance y margen
                </span>
                <strong
                  className={`text-sm font-semibold flex items-center gap-1 ${
                    registroActivo.beneficio < 0
                      ? "text-rose-700"
                      : "text-emerald-700"
                  }`}
                >
                  {registroActivo.beneficio < 0 ? (
                    <TrendingDown className="w-4 h-4" />
                  ) : (
                    <TrendingUp className="w-4 h-4" />
                  )}
                  {formatearMoneda(registroActivo.beneficio)}
                </strong>
                <p className="text-[11px] text-slate-600">
                  Margen real: {formatearPorcentaje(registroActivo.margenReal)}{" "}
                  · Simulado:{" "}
                  {formatearPorcentaje(registroActivo.margenSimulado)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="rounded-2xl bg-white/95 border border-slate-200/75 p-3">
                <span className="text-[10px] text-slate-400 block">
                  Horas imputadas
                </span>
                <strong className="text-slate-900">
                  {formatearHoras(registroActivo.horas)}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/95 border border-slate-200/75 p-3">
                <span className="text-[10px] text-slate-400 block">
                  Gasoil A
                </span>
                <strong className="text-slate-900">
                  {formatearMoneda(registroActivo.gasoilA)}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/95 border border-slate-200/75 p-3">
                <span className="text-[10px] text-slate-400 block">
                  Gasoil B
                </span>
                <strong className="text-slate-900">
                  {formatearMoneda(registroActivo.gasoilB)}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/95 border border-slate-200/75 p-3">
                <span className="text-[10px] text-slate-400 block">
                  Gasoil total
                </span>
                <strong className="text-slate-900">
                  {formatearMoneda(registroActivo.gasoilTotal)}
                </strong>
              </div>
            </div>
          </div>

          {/* Derecha (5 cols): Simulador interactivo de facturación */}
          <div className="xl:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.10)] space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                Simulador de Facturación y Margen
              </h3>
              <p className="text-[11px] text-slate-500">
                Ajusta el importe simulado o el porcentaje para comprobar el
                impacto en margen.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-amber-50/75 border border-amber-200/70 p-3">
                <span className="text-[10px] font-semibold text-amber-900 block">
                  GASOIL TOTAL
                </span>
                <strong className="text-sm font-semibold text-amber-950 mt-0.5 block">
                  {formatearMoneda(registroActivo.gasoilTotal)}
                </strong>
              </div>
              <div className="rounded-2xl bg-rose-50/75 border border-rose-200/70 p-3">
                <span className="text-[10px] font-semibold text-rose-900 block">
                  COSTE TOTAL
                </span>
                <strong className="text-sm font-semibold text-rose-950 mt-0.5 block">
                  {formatearMoneda(registroActivo.costeTotal)}
                </strong>
              </div>
            </div>

            <div className="rounded-2xl bg-blue-50/70 border border-blue-200/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="inputFactSimulada"
                  className="text-xs font-semibold text-blue-950"
                >
                  Facturación simulada (€)
                </label>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-900">
                  {ajustePctSlider >= 0
                    ? `+${ajustePctSlider}%`
                    : `${ajustePctSlider}%`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="inputFactSimulada"
                  type="number"
                  step="50"
                  min="0"
                  value={registroActivo.facturacionSimulada}
                  onChange={(e) =>
                    actualizarSimulacionActiva(Number(e.target.value) || 0)
                  }
                  className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                {nivel === "OBRAS" && registroActivo.clave !== ALL_KEY && (
                  <button
                    type="button"
                    disabled={guardandoSim}
                    onClick={() => void guardarSimulacionEnSupabase()}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium cursor-pointer"
                  >
                    {guardandoSim ? "Guardando..." : "Guardar"}
                  </button>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-blue-900 mb-1">
                  <span>Ajuste % vs. Facturación base</span>
                  <span>
                    Base: {formatearMoneda(registroActivo.facturacionBase)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={ajustePctSlider}
                  onChange={(e) =>
                    aplicarAjustePorcentual(Number(e.target.value) || 0)
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-blue-800/80 mt-0.5">
                  <span>-50%</span>
                  <button
                    type="button"
                    onClick={() => aplicarAjustePorcentual(0)}
                    className="underline font-medium cursor-pointer"
                  >
                    Igualar a base
                  </button>
                  <span>+50%</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Gráficos interactivos (Costes/Facturación/Beneficio y Producción/Costes) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Coste vs. Facturación y Beneficio
              </h3>
              <p className="text-[11px] text-slate-500">
                Comparativa económica en euros para el elemento seleccionado.
              </p>
            </div>

            <div className="space-y-2.5">
              {barrasEcon.map((b) => {
                const anchoPct = Math.min(
                  100,
                  Math.round((Math.abs(b.valor) / maxAbsEcon) * 100)
                );
                return (
                  <div key={b.etiqueta} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">
                        {b.etiqueta}
                      </span>
                      <strong className="text-slate-900">
                        {formatearMoneda(b.valor)}
                      </strong>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${anchoPct}%` }}
                        className={`h-full rounded-full transition-all ${b.color}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {modoGrafico === "PRODUCCION"
                    ? "Actividad y Facturación"
                    : "Desglose de Costes"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {modoGrafico === "PRODUCCION"
                    ? "Horas registradas, producción en partes y facturación."
                    : "Peso de coste de horas, Gasoil A y Gasoil B."}
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setModoGrafico("PRODUCCION")}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    modoGrafico === "PRODUCCION"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Actividad
                </button>
                <button
                  type="button"
                  onClick={() => setModoGrafico("COSTES")}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                    modoGrafico === "COSTES"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Costes
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {barrasDerecha.map((b) => {
                const anchoPct = Math.min(
                  100,
                  Math.round((b.valor / maxDerecha) * 100)
                );
                return (
                  <div key={b.etiqueta} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">
                        {b.etiqueta}
                      </span>
                      <strong className="text-slate-900">{b.texto}</strong>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${anchoPct}%` }}
                        className={`h-full rounded-full transition-all ${b.color}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tabla resumen interactiva */}
        <section className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-2xs space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Resumen de {nivel.toLowerCase()}
              </h3>
              <p className="text-[11px] text-slate-500">
                Haz clic en cualquier fila para cargarla en el simulador y
                descargar su PDF.
              </p>
            </div>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código, obra, cliente, operario o matrícula..."
              className="w-full sm:w-72 rounded-xl border border-slate-200/90 bg-slate-50 focus:bg-white px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          {cargando ? (
            <div className="py-8 text-center text-slate-400">
              Calculando viabilidad...
            </div>
          ) : filasTabla.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              No hay registros disponibles para mostrar.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="min-w-full divide-y divide-slate-200 text-left">
                <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3.5 py-3">Elemento</th>
                    <th className="px-3 py-3 text-right">Horas</th>
                    <th className="px-3 py-3 text-right">Base</th>
                    <th className="px-3 py-3 text-right">Coste horas</th>
                    <th className="px-3 py-3 text-right">Gasoil A/B</th>
                    <th className="px-3 py-3 text-right">Coste total</th>
                    <th className="px-3 py-3 text-right">Beneficio</th>
                    <th className="px-3 py-3 text-right">Margen</th>
                    <th className="px-3 py-3 text-right">Margen sim.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filasTabla.map((f) => {
                    const activa = f.clave === seleccionadaClave;
                    return (
                      <tr
                        key={f.clave}
                        onClick={() => setSeleccionadaClave(f.clave)}
                        className={`cursor-pointer transition-colors ${
                          activa ? "bg-indigo-50/70" : "hover:bg-slate-50/80"
                        }`}
                      >
                        <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {f.titulo}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
                          {formatearHoras(f.horas)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                          {formatearMoneda(f.facturacionBase)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
                          {formatearMoneda(f.costeHoras)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600 whitespace-nowrap">
                          {formatearMoneda(f.gasoilA)} /{" "}
                          {formatearMoneda(f.gasoilB)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium text-rose-700">
                          {formatearMoneda(f.costeTotal)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-semibold ${
                            f.beneficio >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {formatearMoneda(f.beneficio)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium text-slate-800">
                          {formatearPorcentaje(f.margenReal)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-indigo-700">
                          {formatearPorcentaje(f.margenSimulado)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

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