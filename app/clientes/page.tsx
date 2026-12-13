"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckSquare,
  Square,
  Upload,
  Download,
  X,
  Building2,
  Receipt,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Sparkles,
  RotateCcw,
  Copy,
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

interface Cliente {
  id: string;
  codigo?: string | null;
  nombre_corto?: string | null;
  razon_social?: string | null;
  empresa?: string | null;
  nombre?: string | null;
  cif?: string | null;
  nif?: string | null;
  cuenta_contable_cliente?: string | null;
  contacto?: string | null;
  telefono?: string | null;
  telf?: string | null;
  email?: string | null;
  direccion?: string | null;
  codigo_postal?: string | null;
  poblacion?: string | null;
  provincia?: string | null;
  pais?: string | null;
  web?: string | null;
  observaciones?: string | null;
  activo?: boolean | null;
  estado?: string | null;
}

interface FormCliente {
  codigo: string;
  nombre_corto: string;
  razon_social: string;
  cif: string;
  cuenta_contable_cliente: string;
  telefono: string;
  email: string;
  direccion: string;
  codigo_postal: string;
  poblacion: string;
  provincia: string;
  pais: string;
  web: string;
  observaciones: string;
  activo: boolean;
}

const FORM_VACIO: FormCliente = {
  codigo: "",
  nombre_corto: "",
  razon_social: "",
  cif: "",
  cuenta_contable_cliente: "",
  telefono: "",
  email: "",
  direccion: "",
  codigo_postal: "",
  poblacion: "",
  provincia: "",
  pais: "España",
  web: "",
  observaciones: "",
  activo: true,
};

const SOMBRA_PANEL =
  "0 18px 38px -16px rgba(15, 23, 42, 0.10), 0 4px 12px -4px rgba(79, 70, 229, 0.08)";

const SOMBRA_PANEL_HOVER =
  "0 24px 46px -14px rgba(15, 23, 42, 0.14), 0 8px 18px -6px rgba(79, 70, 229, 0.14)";

const TEMAS_TARJETA = [
  {
    avatar: "bg-indigo-100 text-indigo-700",
    etiqueta: "text-indigo-700",
    sombra:
      "0 18px 36px -16px rgba(79, 70, 229, 0.24), 0 4px 12px -4px rgba(15, 23, 42, 0.08)",
    sombraHover:
      "0 26px 48px -12px rgba(79, 70, 229, 0.36), 0 10px 20px -6px rgba(15, 23, 42, 0.12)",
  },
  {
    avatar: "bg-rose-100 text-rose-700",
    etiqueta: "text-rose-700",
    sombra:
      "0 18px 36px -16px rgba(225, 29, 72, 0.22), 0 4px 12px -4px rgba(15, 23, 42, 0.08)",
    sombraHover:
      "0 26px 48px -12px rgba(225, 29, 72, 0.34), 0 10px 20px -6px rgba(15, 23, 42, 0.12)",
  },
  {
    avatar: "bg-emerald-100 text-emerald-700",
    etiqueta: "text-emerald-700",
    sombra:
      "0 18px 36px -16px rgba(5, 150, 105, 0.22), 0 4px 12px -4px rgba(15, 23, 42, 0.08)",
    sombraHover:
      "0 26px 48px -12px rgba(5, 150, 105, 0.34), 0 10px 20px -6px rgba(15, 23, 42, 0.12)",
  },
  {
    avatar: "bg-amber-100 text-amber-800",
    etiqueta: "text-amber-800",
    sombra:
      "0 18px 36px -16px rgba(217, 119, 6, 0.22), 0 4px 12px -4px rgba(15, 23, 42, 0.08)",
    sombraHover:
      "0 26px 48px -12px rgba(217, 119, 6, 0.34), 0 10px 20px -6px rgba(15, 23, 42, 0.12)",
  },
];

function obtenerNombre(c: Cliente) {
  return (
    c.razon_social ||
    c.nombre_corto ||
    c.empresa ||
    c.nombre ||
    `Cliente #${c.id}`
  );
}

function obtenerInicial(nombre: string) {
  const limpio = nombre.trim();
  return limpio ? limpio.charAt(0).toUpperCase() : "C";
}

function indiceColor(id: string) {
  let suma = 0;
  for (let i = 0; i < id.length; i++) {
    suma += id.charCodeAt(i);
  }
  return suma;
}

function obtenerTema(id: string) {
  return TEMAS_TARJETA[indiceColor(id) % TEMAS_TARJETA.length];
}

function obtenerCif(c: Cliente) {
  const val = c.cif || c.nif || "";
  return val.trim() === "." ? "" : val.trim();
}

function obtenerTelefono(c: Cliente) {
  const val = c.telefono || c.telf || "";
  return val.trim() === "." ? "" : val.trim();
}

function estaActivo(c: Cliente) {
  if (typeof c.activo === "boolean") return c.activo;
  const est = (c.estado || "").toLowerCase();
  if (est.includes("inactivo") || est.includes("baja")) return false;
  return true;
}

function tieneDatosCompletos(c: Cliente): boolean {
  const tieneCif = Boolean(obtenerCif(c));
  const tieneContacto = Boolean(
    obtenerTelefono(c) || (c.email || "").trim()
  );
  return tieneCif && tieneContacto;
}

function sugerirSiguienteCodigo(clientes: Cliente[]) {
  let maxNum = clientes.length;
  for (const c of clientes) {
    const match = (c.codigo || "").match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `CLI.${String(maxNum + 1).padStart(3, "0")}`;
}

function sugerirSiguienteCuenta(clientes: Cliente[]) {
  const cuentasNum = clientes
    .map((c) =>
      parseInt((c.cuenta_contable_cliente || "").replace(/\D/g, ""), 10)
    )
    .filter((n) => !Number.isNaN(n));
  if (cuentasNum.length === 0) return "";
  return String(Math.max(...cuentasNum) + 1);
}

const INPUT_LIMPIO =
  "w-full text-sm font-normal px-4 py-3 rounded-2xl bg-slate-50/70 text-slate-800 placeholder:text-slate-400 hover:bg-slate-50 hover:-translate-y-0.5 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all duration-200";

function TarjetaCliente({
  cliente,
  marcado,
  onToggle,
  onAbrirFicha,
  onAbrirEditar,
  onBorrar,
  onCopiar,
}: {
  cliente: Cliente;
  marcado: boolean;
  onToggle: () => void;
  onAbrirFicha: (tab?: "empresa" | "ventas" | "gastos") => void;
  onAbrirEditar: () => void;
  onBorrar: () => void;
  onCopiar: (texto: string, etiqueta: string) => void;
}) {
  const [flotando, setFlotando] = useState(false);
  const nombre = obtenerNombre(cliente);
  const cif = obtenerCif(cliente);
  const telefono = obtenerTelefono(cliente);
  const activo = estaActivo(cliente);
  const tema = obtenerTema(cliente.id);
  const elevado = flotando || marcado;

  return (
    <div
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        borderRadius: "36px",
        boxShadow: elevado ? tema.sombraHover : tema.sombra,
      }}
      className={`px-4 py-3 bg-white transition-all duration-200 flex flex-col justify-between gap-2 group ${
        elevado ? "-translate-y-1 scale-[1.01]" : "translate-y-0 scale-100"
      } ${marcado ? "ring-2 ring-indigo-300" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggle}
            className="mt-1 shrink-0 cursor-pointer"
            aria-label={`Seleccionar ${nombre}`}
          >
            {marcado ? (
              <CheckSquare className="w-4 h-4 text-indigo-600" />
            ) : (
              <Square className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
            )}
          </button>

          <span
            className={`w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center shrink-0 transition-transform duration-200 ${
              flotando ? "scale-105" : "scale-100"
            } ${tema.avatar}`}
          >
            {obtenerInicial(nombre)}
          </span>

          <div className="min-w-0">
            <span
              className={`block text-[11px] font-medium leading-tight ${tema.etiqueta}`}
            >
              {cliente.codigo || "Sin código"}
            </span>
            <button
              type="button"
              onClick={() => onAbrirFicha("empresa")}
              className="text-left cursor-pointer block"
            >
              <span className="text-[13px] font-medium text-slate-800 group-hover:text-indigo-700 transition-colors leading-snug line-clamp-1 break-words">
                {nombre}
              </span>
            </button>
          </div>
        </div>

        <span
          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 ${
            activo
              ? "bg-emerald-50 text-emerald-700"
              : "bg-rose-50 text-rose-700"
          }`}
        >
          {activo ? "Activo" : "Inactivo"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 pl-6 text-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <span className="block text-[10px] text-slate-400 leading-tight">
              CIF / NIF
            </span>
            {cif && (
              <button
                type="button"
                onClick={() => onCopiar(cif, "CIF / NIF")}
                className="text-slate-300 hover:text-indigo-600 cursor-pointer transition-colors"
                title="Copiar CIF / NIF"
              >
                <Copy className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
          <span className="text-slate-700 text-xs font-normal tabular-nums truncate block">
            {cif || "No indicado"}
          </span>
        </div>

        <div className="min-w-0">
          <span className="block text-[10px] text-slate-400 leading-tight">
            Teléfono / Cuenta
          </span>
          <span className="text-slate-700 text-xs font-normal tabular-nums truncate block">
            {telefono ||
              (cliente.cuenta_contable_cliente
                ? `Cta. ${cliente.cuenta_contable_cliente}`
                : "—")}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 pl-6">
          <button
            type="button"
            onClick={() => onAbrirFicha("ventas")}
            className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            Ventas
          </button>
          <button
            type="button"
            onClick={() => onAbrirFicha("gastos")}
            className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50/80 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            Gastos
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAbrirFicha("empresa")}
            className="px-3 py-1 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Ficha
          </button>
          <button
            type="button"
            onClick={onAbrirEditar}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 hover:bg-amber-100 hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={onBorrar}
            className="w-6 h-6 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center shrink-0"
            title="Borrar"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

function FilaCliente({
  cliente,
  marcado,
  onToggle,
  onAbrirFicha,
  onAbrirEditar,
  onBorrar,
}: {
  cliente: Cliente;
  marcado: boolean;
  onToggle: () => void;
  onAbrirFicha: (tab?: "empresa" | "ventas" | "gastos") => void;
  onAbrirEditar: () => void;
  onBorrar: () => void;
}) {
  const [flotando, setFlotando] = useState(false);
  const nombre = obtenerNombre(cliente);
  const cif = obtenerCif(cliente);
  const activo = estaActivo(cliente);
  const tema = obtenerTema(cliente.id);
  const elevado = flotando || marcado;

  return (
    <tr
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: elevado ? tema.sombraHover : tema.sombra,
      }}
      className={`bg-white transition-all duration-200 group ${
        elevado ? "-translate-y-1 scale-[1.004]" : "translate-y-0 scale-100"
      } ${marcado ? "ring-2 ring-indigo-300" : ""}`}
    >
      <td className="py-3.5 pl-5 pr-2 rounded-l-[28px] w-9">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex items-center cursor-pointer"
          aria-label={`Seleccionar ${nombre}`}
        >
          {marcado ? (
            <CheckSquare className="w-4 h-4 text-indigo-600" />
          ) : (
            <Square className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
          )}
        </button>
      </td>

      <td className="py-3.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
        {cliente.codigo || "—"}
      </td>

      <td
        onClick={() => onAbrirFicha("empresa")}
        className="py-3.5 px-3 text-slate-800 group-hover:text-indigo-700 cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center shrink-0 transition-transform duration-200 ${
              flotando ? "scale-105" : "scale-100"
            } ${tema.avatar}`}
          >
            {obtenerInicial(nombre)}
          </span>
          <span className="font-normal">{nombre}</span>
        </div>
      </td>

      <td className="py-3.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
        {cif || "—"}
      </td>

      <td className="py-3.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
        {cliente.cuenta_contable_cliente
          ? `Cta. ${cliente.cuenta_contable_cliente}`
          : "—"}
      </td>

      <td className="py-3.5 px-3 whitespace-nowrap">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
            activo
              ? "bg-emerald-50 text-emerald-700"
              : "bg-rose-50 text-rose-700"
          }`}
        >
          {activo ? "Activo" : "Inactivo"}
        </span>
      </td>

      <td className="py-3.5 pl-2 pr-5 rounded-r-[28px] text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAbrirFicha("empresa")}
            className="px-3.5 py-1 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Ficha
          </button>
          <button
            type="button"
            onClick={onAbrirEditar}
            className="w-7 h-7 rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
            title="Editar"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onBorrar}
            className="w-7 h-7 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
            title="Borrar"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [vista, setVista] = useState<"tarjetas" | "listado">("tarjetas");

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "TODOS" | "ACTIVOS" | "INACTIVOS"
  >("TODOS");
  const [filtroCif, setFiltroCif] = useState<"TODOS" | "CON_CIF" | "SIN_CIF">(
    "TODOS"
  );
  const [filtroCuenta, setFiltroCuenta] = useState<
    "TODOS" | "CON_CUENTA" | "SIN_CUENTA"
  >("TODOS");
  const [filtroCompletitud, setFiltroCompletitud] = useState<
    "TODOS" | "COMPLETOS" | "INCOMPLETOS"
  >("TODOS");

  const [ordenCampo, setOrdenCampo] = useState<
    "codigo" | "razon_social" | "cuenta"
  >("codigo");
  const [ordenAsc, setOrdenAsc] = useState(true);

  const [seleccionados, setSeleccionados] = useState<string[]>([]);

  const [fichaCliente, setFichaCliente] = useState<Cliente | null>(null);
  const [tabFicha, setTabFicha] = useState<"empresa" | "ventas" | "gastos">(
    "empresa"
  );

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormCliente>(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);

  const copiarDato = useCallback(async (texto: string, etiqueta: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso(`${etiqueta} copiado al portapapeles (${texto}).`);
    } catch {
      setAviso(`No se pudo copiar ${etiqueta}.`);
    }
  }, []);

  const cargarClientes = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    if (!supabase) {
      setErrorCarga(
        "Faltan las variables de entorno de Supabase para cargar los clientes."
      );
      setClientes([]);
      setCargando(false);
      return;
    }

    const { data, error } = await supabase
      .from("clientes")
      .select("*")
      .order("codigo", { ascending: true });

    if (!error) {
      setClientes((data ?? []) as Cliente[]);
      setCargando(false);
      return;
    }

    const fallback = await supabase.from("clientes").select("*");
    if (!fallback.error) {
      setClientes((fallback.data ?? []) as Cliente[]);
    } else {
      setErrorCarga(fallback.error.message);
      setClientes([]);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarClientes();
  }, [cargarClientes]);

  useEffect(() => {
    if (!fichaCliente && !modalAbierto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFichaCliente(null);
        setModalAbierto(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fichaCliente, modalAbierto]);

  const metricas = useMemo(() => {
    const total = clientes.length;
    const activos = clientes.filter((c) => estaActivo(c)).length;
    const conCif = clientes.filter((c) => Boolean(obtenerCif(c))).length;
    const completos = clientes.filter((c) => tieneDatosCompletos(c)).length;
    return { total, activos, conCif, completos };
  }, [clientes]);

  const hayFiltrosActivos =
    Boolean(busqueda.trim()) ||
    filtroEstado !== "TODOS" ||
    filtroCif !== "TODOS" ||
    filtroCuenta !== "TODOS" ||
    filtroCompletitud !== "TODOS";

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroEstado("TODOS");
    setFiltroCif("TODOS");
    setFiltroCuenta("TODOS");
    setFiltroCompletitud("TODOS");
  }

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clientes
      .filter((c) => {
        const activo = estaActivo(c);
        if (filtroEstado === "ACTIVOS" && !activo) return false;
        if (filtroEstado === "INACTIVOS" && activo) return false;

        const tieneCif = Boolean(obtenerCif(c));
        if (filtroCif === "CON_CIF" && !tieneCif) return false;
        if (filtroCif === "SIN_CIF" && tieneCif) return false;

        const tieneCuenta = Boolean((c.cuenta_contable_cliente || "").trim());
        if (filtroCuenta === "CON_CUENTA" && !tieneCuenta) return false;
        if (filtroCuenta === "SIN_CUENTA" && tieneCuenta) return false;

        const completo = tieneDatosCompletos(c);
        if (filtroCompletitud === "COMPLETOS" && !completo) return false;
        if (filtroCompletitud === "INCOMPLETOS" && completo) return false;

        if (!q) return true;
        return [
          c.codigo,
          c.nombre_corto,
          c.razon_social,
          c.empresa,
          c.nombre,
          obtenerCif(c),
          c.cuenta_contable_cliente,
          c.contacto,
          obtenerTelefono(c),
          c.email,
          c.poblacion,
          c.provincia,
        ]
          .filter(Boolean)
          .some((campo) => String(campo).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        const valA =
          ordenCampo === "razon_social"
            ? obtenerNombre(a).toLowerCase()
            : ordenCampo === "cuenta"
            ? String(a.cuenta_contable_cliente || "").toLowerCase()
            : String(a[ordenCampo] || "").toLowerCase();
        const valB =
          ordenCampo === "razon_social"
            ? obtenerNombre(b).toLowerCase()
            : ordenCampo === "cuenta"
            ? String(b.cuenta_contable_cliente || "").toLowerCase()
            : String(b[ordenCampo] || "").toLowerCase();
        const cmp = valA.localeCompare(valB, "es", { numeric: true });
        return ordenAsc ? cmp : -cmp;
      });
  }, [
    clientes,
    busqueda,
    filtroEstado,
    filtroCif,
    filtroCuenta,
    filtroCompletitud,
    ordenCampo,
    ordenAsc,
  ]);

  const todosVisiblesMarcados =
    clientesFiltrados.length > 0 &&
    clientesFiltrados.every((c) => seleccionados.includes(c.id));

  function toggleSeleccionarTodo() {
    if (todosVisiblesMarcados) {
      const visibles = new Set(clientesFiltrados.map((c) => c.id));
      setSeleccionados((prev) => prev.filter((id) => !visibles.has(id)));
    } else {
      const union = new Set([
        ...seleccionados,
        ...clientesFiltrados.map((c) => c.id),
      ]);
      setSeleccionados(Array.from(union));
    }
  }

  function toggleFila(id: string) {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function abrirFicha(
    c: Cliente,
    tab: "empresa" | "ventas" | "gastos" = "empresa"
  ) {
    setTabFicha(tab);
    setFichaCliente(c);
  }

  function abrirNuevo() {
    setEditandoId(null);
    setForm({
      ...FORM_VACIO,
      codigo: sugerirSiguienteCodigo(clientes),
      cuenta_contable_cliente: sugerirSiguienteCuenta(clientes),
    });
    setModalAbierto(true);
  }

  function abrirEditar(c: Cliente) {
    setEditandoId(c.id);
    setForm({
      codigo: c.codigo || "",
      nombre_corto: c.nombre_corto || obtenerNombre(c),
      razon_social: obtenerNombre(c),
      cif: obtenerCif(c),
      cuenta_contable_cliente: c.cuenta_contable_cliente || "",
      telefono: obtenerTelefono(c),
      email: c.email || "",
      direccion: c.direccion || "",
      codigo_postal: c.codigo_postal || "",
      poblacion: c.poblacion || "",
      provincia: c.provincia || "",
      pais: c.pais || "España",
      web: c.web || "",
      observaciones: c.observaciones || "",
      activo: estaActivo(c),
    });
    setModalAbierto(true);
  }

  async function guardarCliente(e: React.FormEvent) {
    e.preventDefault();
    if (!form.razon_social.trim() || guardando) return;
    setGuardando(true);
    setAviso(null);

    if (!supabase) {
      setAviso("No hay conexión configurada con Supabase.");
      setGuardando(false);
      return;
    }

    const payload = {
      codigo: form.codigo.trim() || null,
      nombre_corto: form.nombre_corto.trim() || form.razon_social.trim(),
      razon_social: form.razon_social.trim(),
      cif: form.cif.trim() || null,
      cuenta_contable_cliente: form.cuenta_contable_cliente.trim() || null,
      telefono: form.telefono.trim() || null,
      email: form.email.trim() || null,
      direccion: form.direccion.trim() || null,
      codigo_postal: form.codigo_postal.trim() || null,
      poblacion: form.poblacion.trim() || null,
      provincia: form.provincia.trim() || null,
      pais: form.pais.trim() || "España",
      web: form.web.trim() || null,
      observaciones: form.observaciones.trim() || null,
      activo: form.activo,
      updated_at: new Date().toISOString(),
    };

    if (editandoId) {
      const { error } = await supabase
        .from("clientes")
        .update(payload)
        .eq("id", editandoId);
      if (error) {
        setAviso(`Error al editar: ${error.message}`);
      } else {
        setAviso("Cliente actualizado correctamente.");
        setModalAbierto(false);
        await cargarClientes();
        if (fichaCliente?.id === editandoId) {
          setFichaCliente({ ...fichaCliente, ...payload });
        }
      }
    } else {
      const { error } = await supabase.from("clientes").insert(payload);
      if (error) {
        setAviso(`Error al crear: ${error.message}`);
      } else {
        setAviso("Cliente creado correctamente.");
        setModalAbierto(false);
        await cargarClientes();
      }
    }
    setGuardando(false);
  }

  async function borrarCliente(id: string) {
    if (!supabase) return;
    if (!window.confirm("¿Seguro que quieres eliminar este cliente?")) return;
    const { error } = await supabase.from("clientes").delete().eq("id", id);
    if (error) {
      setAviso(`Error al borrar: ${error.message}`);
    } else {
      setSeleccionados((prev) => prev.filter((item) => item !== id));
      if (fichaCliente?.id === id) setFichaCliente(null);
      setAviso("Cliente eliminado.");
      await cargarClientes();
    }
  }

  async function borrarSeleccionados() {
    if (!supabase || seleccionados.length === 0) return;
    if (
      !window.confirm(
        `¿Seguro que quieres eliminar los ${seleccionados.length} clientes seleccionados?`
      )
    ) {
      return;
    }
    const { error } = await supabase
      .from("clientes")
      .delete()
      .in("id", seleccionados);
    if (error) {
      setAviso(`Error al borrar seleccionados: ${error.message}`);
    } else {
      if (fichaCliente && seleccionados.includes(fichaCliente.id)) {
        setFichaCliente(null);
      }
      setAviso(`${seleccionados.length} clientes eliminados.`);
      setSeleccionados([]);
      await cargarClientes();
    }
  }

  async function cambiarEstadoSeleccionados(nuevoActivo: boolean) {
    if (!supabase || seleccionados.length === 0) return;
    const { error } = await supabase
      .from("clientes")
      .update({ activo: nuevoActivo, updated_at: new Date().toISOString() })
      .in("id", seleccionados);
    if (error) {
      setAviso(`Error al actualizar estado: ${error.message}`);
    } else {
      setAviso(
        `${seleccionados.length} cliente(s) marcados como ${
          nuevoActivo ? "Activos" : "Inactivos"
        }.`
      );
      await cargarClientes();
    }
  }

  function exportarCsv() {
    const cabeceras = [
      "codigo",
      "razon_social",
      "cif",
      "cuenta_contable_cliente",
      "telefono",
      "email",
      "poblacion",
      "provincia",
      "activo",
    ];
    const filas = clientesFiltrados.map((c) =>
      [
        c.codigo || "",
        obtenerNombre(c),
        obtenerCif(c),
        c.cuenta_contable_cliente || "",
        obtenerTelefono(c),
        c.email || "",
        c.poblacion || "",
        c.provincia || "",
        estaActivo(c) ? "Sí" : "No",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(";")
    );
    const csv = [cabeceras.join(";"), ...filas].join("\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "clientes_llabres_pocovi.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importarJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!supabase) {
      setAviso("No hay conexión configurada con Supabase.");
      e.target.value = "";
      return;
    }
    try {
      const texto = await file.text();
      const datos = JSON.parse(texto);
      if (!Array.isArray(datos) || datos.length === 0) {
        setAviso("El JSON no contiene registros válidos.");
        return;
      }
      const { error } = await supabase
        .from("clientes")
        .upsert(datos, { onConflict: "codigo" });
      if (error) {
        setAviso(`Error al importar JSON: ${error.message}`);
      } else {
        setAviso(`Se importaron/actualizaron ${datos.length} clientes.`);
        await cargarClientes();
      }
    } catch {
      setAviso("No se pudo leer el archivo JSON.");
    } finally {
      e.target.value = "";
    }
  }

  const pctActivos =
    metricas.total > 0
      ? Math.round((metricas.activos / metricas.total) * 100)
      : 0;
  const pctCif =
    metricas.total > 0
      ? Math.round((metricas.conCif / metricas.total) * 100)
      : 0;
  const pctCompletos =
    metricas.total > 0
      ? Math.round((metricas.completos / metricas.total) * 100)
      : 0;

  return (
    <ModuloShell
      titulo="Contactos"
      descripcion="Clientes, constructoras, promotoras y datos de contacto."
      soloOperarioPermitido={false}
    >
      <div
        className={`${plusJakarta.className} font-normal space-y-5 overflow-x-hidden`}
      >
        <div
          style={{ boxShadow: SOMBRA_PANEL }}
          className="bg-white rounded-[36px] p-5 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar empresa, código, CIF, cuenta o ciudad..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs font-normal pl-10 pr-9 py-2.5 rounded-full bg-slate-50/80 text-slate-800 placeholder:text-slate-400 hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  className="w-6 h-6 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-slate-100/80 p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setVista("tarjetas")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
                    vista === "tarjetas"
                      ? "bg-white text-indigo-700 font-medium shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Tarjetas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVista("listado")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
                    vista === "listado"
                      ? "bg-white text-indigo-700 font-medium shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Listado</span>
                </button>
              </div>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 hover:bg-sky-100 hover:-translate-y-0.5 transition-all cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Importar</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={(e) => {
                    void importarJson(e);
                  }}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={exportarCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={abrirNuevo}
                style={{
                  boxShadow: "0 8px 20px -8px rgba(225, 29, 72, 0.30)",
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuevo cliente</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-1">
            <div>
              <span className="block text-[11px] font-medium text-indigo-700 mb-0.5">
                Clientes
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-normal text-slate-800 tabular-nums">
                  {metricas.total}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {clientesFiltrados.length} visibles
                </span>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-emerald-700 mb-0.5">
                Activos
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-normal text-slate-800 tabular-nums">
                  {metricas.activos}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {pctActivos}%
                </span>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-rose-700 mb-0.5">
                Con CIF / NIF
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-normal text-slate-800 tabular-nums">
                  {metricas.conCif}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {pctCif}%
                </span>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-amber-800 mb-0.5">
                Fichas completas
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-normal text-slate-800 tabular-nums">
                  {metricas.completos}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {pctCompletos}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    value: filtroCif,
                    onChange: (v: string) =>
                      setFiltroCif(v as "TODOS" | "CON_CIF" | "SIN_CIF"),
                    options: [
                      ["TODOS", "CIF: Todos"],
                      ["CON_CIF", "Con CIF / NIF"],
                      ["SIN_CIF", "Sin CIF / NIF"],
                    ],
                  },
                  {
                    value: filtroCuenta,
                    onChange: (v: string) =>
                      setFiltroCuenta(
                        v as "TODOS" | "CON_CUENTA" | "SIN_CUENTA"
                      ),
                    options: [
                      ["TODOS", "Cuenta: Todas"],
                      ["CON_CUENTA", "Con cuenta contable"],
                      ["SIN_CUENTA", "Sin cuenta contable"],
                    ],
                  },
                  {
                    value: filtroEstado,
                    onChange: (v: string) =>
                      setFiltroEstado(v as "TODOS" | "ACTIVOS" | "INACTIVOS"),
                    options: [
                      ["TODOS", "Estado: Todos"],
                      ["ACTIVOS", "Activos"],
                      ["INACTIVOS", "Inactivos"],
                    ],
                  },
                  {
                    value: filtroCompletitud,
                    onChange: (v: string) =>
                      setFiltroCompletitud(
                        v as "TODOS" | "COMPLETOS" | "INCOMPLETOS"
                      ),
                    options: [
                      ["TODOS", "Datos: Todos"],
                      ["COMPLETOS", "Fichas completas"],
                      ["INCOMPLETOS", "Con datos pendientes"],
                    ],
                  },
                ] as const
              ).map((sel, idx) => (
                <select
                  key={idx}
                  value={sel.value}
                  onChange={(e) => sel.onChange(e.target.value)}
                  className="text-xs font-normal px-3.5 py-1.5 rounded-full bg-slate-50/80 text-slate-700 hover:bg-slate-100/80 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all cursor-pointer"
                >
                  {sel.options.map(([val, lbl]) => (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  ))}
                </select>
              ))}

              {hayFiltrosActivos && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium transition-all cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 bg-slate-50/80 p-1 rounded-full text-[11px]">
              {(
                [
                  ["codigo", "Código"],
                  ["razon_social", "Nombre"],
                  ["cuenta", "Cuenta"],
                ] as const
              ).map(([campo, etiqueta]) => (
                <button
                  key={campo}
                  type="button"
                  onClick={() => {
                    if (ordenCampo === campo) setOrdenAsc(!ordenAsc);
                    else {
                      setOrdenCampo(campo);
                      setOrdenAsc(true);
                    }
                  }}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    ordenCampo === campo
                      ? "bg-white text-indigo-700 font-medium shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {etiqueta}{" "}
                  {ordenCampo === campo ? (ordenAsc ? "↑" : "↓") : ""}
                </button>
              ))}
            </div>
          </div>
        </div>

        {aviso && (
          <div
            style={{ boxShadow: SOMBRA_PANEL }}
            className="px-5 py-3 rounded-[28px] bg-white text-xs text-emerald-800 flex items-center justify-between gap-2"
          >
            <span>{aviso}</span>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="w-6 h-6 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {seleccionados.length > 0 && (
          <div
            style={{ boxShadow: SOMBRA_PANEL_HOVER }}
            className="px-5 py-3 rounded-[28px] bg-white text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-slate-700 font-medium tabular-nums">
              {seleccionados.length} contacto(s) seleccionado(s)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void cambiarEstadoSeleccionados(true);
                }}
                className="px-3.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium transition-all cursor-pointer"
              >
                Activar
              </button>
              <button
                type="button"
                onClick={() => {
                  void cambiarEstadoSeleccionados(false);
                }}
                className="px-3.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium transition-all cursor-pointer"
              >
                Desactivar
              </button>
              <button
                type="button"
                onClick={() => {
                  void borrarSeleccionados();
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Borrar</span>
              </button>
            </div>
          </div>
        )}

        <div className="px-2 flex items-center justify-between text-xs text-slate-500">
          <button
            type="button"
            onClick={toggleSeleccionarTodo}
            className="inline-flex items-center gap-2 text-slate-600 hover:text-indigo-700 transition-colors cursor-pointer"
          >
            {todosVisiblesMarcados ? (
              <CheckSquare className="w-4 h-4 text-indigo-600" />
            ) : (
              <Square className="w-4 h-4 text-slate-300" />
            )}
            <span className="tabular-nums">
              Seleccionar todo ({clientesFiltrados.length})
            </span>
          </button>
        </div>

        {cargando ? (
          <div
            style={{ boxShadow: SOMBRA_PANEL }}
            className="bg-white rounded-[36px] p-8 text-center text-sm text-slate-400"
          >
            Cargando contactos...
          </div>
        ) : errorCarga ? (
          <div
            style={{ boxShadow: SOMBRA_PANEL }}
            className="bg-white rounded-[36px] p-8 text-center text-sm text-rose-600"
          >
            No se pudieron cargar los clientes: {errorCarga}
          </div>
        ) : clientesFiltrados.length === 0 ? (
          <div
            style={{ boxShadow: SOMBRA_PANEL }}
            className="bg-white rounded-[36px] p-8 text-center space-y-1"
          >
            <p className="text-sm font-medium text-slate-800">
              No hay clientes que coincidan
            </p>
            <p className="text-xs text-slate-400">
              Ajusta los filtros o crea un contacto nuevo.
            </p>
          </div>
        ) : vista === "tarjetas" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {clientesFiltrados.map((c) => (
              <TarjetaCliente
                key={c.id}
                cliente={c}
                marcado={seleccionados.includes(c.id)}
                onToggle={() => toggleFila(c.id)}
                onAbrirFicha={(tab) => abrirFicha(c, tab)}
                onAbrirEditar={() => abrirEditar(c)}
                onBorrar={() => {
                  void borrarCliente(c.id);
                }}
                onCopiar={copiarDato}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <table className="w-full text-left border-separate border-spacing-y-2 text-[13px] font-normal">
              <thead>
                <tr className="text-[11px] text-slate-400">
                  <th className="py-1.5 pl-5 pr-2 w-9">
                    <button
                      type="button"
                      onClick={toggleSeleccionarTodo}
                      className="inline-flex items-center cursor-pointer"
                    >
                      {todosVisiblesMarcados ? (
                        <CheckSquare className="w-4 h-4 text-indigo-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300" />
                      )}
                    </button>
                  </th>
                  <th className="py-1.5 px-3 font-normal">Código</th>
                  <th className="py-1.5 px-3 font-normal">Empresa</th>
                  <th className="py-1.5 px-3 font-normal">CIF / NIF</th>
                  <th className="py-1.5 px-3 font-normal">Cuenta</th>
                  <th className="py-1.5 px-3 font-normal">Estado</th>
                  <th className="py-1.5 pl-2 pr-5 text-right font-normal">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.map((c) => (
                  <FilaCliente
                    key={c.id}
                    cliente={c}
                    marcado={seleccionados.includes(c.id)}
                    onToggle={() => toggleFila(c.id)}
                    onAbrirFicha={(tab) => abrirFicha(c, tab)}
                    onAbrirEditar={() => abrirEditar(c)}
                    onBorrar={() => {
                      void borrarCliente(c.id);
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ventana 1: Ficha del cliente */}
      {fichaCliente && (
        <div
          className={`${plusJakarta.className} font-normal fixed inset-0 z-[9999] bg-slate-900/35 flex items-center justify-center p-3 sm:p-5`}
        >
          <div
            style={{
              width: "96vw",
              height: "90vh",
              boxShadow: SOMBRA_PANEL_HOVER,
            }}
            className="bg-white rounded-[36px] overflow-hidden flex flex-col"
          >
            <div className="px-7 py-6 bg-white flex items-start justify-between gap-4 shrink-0 border-b border-slate-100">
              <div className="flex items-start gap-4 min-w-0">
                <span
                  className={`w-11 h-11 rounded-full text-base font-medium flex items-center justify-center shrink-0 ${
                    obtenerTema(fichaCliente.id).avatar
                  }`}
                >
                  {obtenerInicial(obtenerNombre(fichaCliente))}
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {fichaCliente.codigo && (
                      <span className="text-xs px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium tabular-nums shrink-0">
                        {fichaCliente.codigo}
                      </span>
                    )}
                    <h3 className="text-base font-medium text-slate-800 break-words">
                      {obtenerNombre(fichaCliente)}
                    </h3>
                    <span
                      className={`px-3 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                        estaActivo(fichaCliente)
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {estaActivo(fichaCliente) ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 break-words">
                    {[
                      fichaCliente.direccion,
                      fichaCliente.codigo_postal,
                      fichaCliente.poblacion,
                      fichaCliente.provincia,
                      fichaCliente.pais,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Sin dirección registrada"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const actual = fichaCliente;
                    setFichaCliente(null);
                    abrirEditar(actual);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFichaCliente(null)}
                  className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200/80 transition-all cursor-pointer flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 flex-1 overflow-y-auto p-6 gap-6 bg-white">
              <div className="p-2 rounded-[28px] bg-slate-50/80 flex md:flex-col gap-1.5 text-xs h-fit">
                <button
                  type="button"
                  onClick={() => setTabFicha("empresa")}
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-left whitespace-nowrap transition-all cursor-pointer ${
                    tabFicha === "empresa"
                      ? "bg-white text-indigo-700 font-medium shadow-sm"
                      : "text-slate-600 hover:bg-white/70"
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>Empresa</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTabFicha("ventas")}
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-left whitespace-nowrap transition-all cursor-pointer ${
                    tabFicha === "ventas"
                      ? "bg-white text-emerald-700 font-medium shadow-sm"
                      : "text-slate-600 hover:bg-white/70"
                  }`}
                >
                  <Receipt className="w-4 h-4 shrink-0" />
                  <span>Ventas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTabFicha("gastos")}
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-left whitespace-nowrap transition-all cursor-pointer ${
                    tabFicha === "gastos"
                      ? "bg-white text-rose-700 font-medium shadow-sm"
                      : "text-slate-600 hover:bg-white/70"
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>Gastos</span>
                </button>
              </div>

              <div className="md:col-span-3 text-sm space-y-4">
                {tabFicha === "empresa" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <span className="block text-xs font-medium text-indigo-700 mb-1">
                        CIF / NIF
                      </span>
                      <p className="text-slate-800 tabular-nums">
                        {obtenerCif(fichaCliente) || "No indicado"}
                      </p>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-sky-700 mb-1">
                        Cuenta contable
                      </span>
                      <p className="text-slate-800 tabular-nums">
                        {fichaCliente.cuenta_contable_cliente
                          ? `Cta. ${fichaCliente.cuenta_contable_cliente}`
                          : "No indicada"}
                      </p>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-emerald-700 mb-1">
                        Teléfono
                      </span>
                      <p className="text-slate-800 tabular-nums">
                        {obtenerTelefono(fichaCliente) || "—"}
                      </p>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-rose-700 mb-1">
                        Email
                      </span>
                      <p className="text-slate-800 break-all">
                        {fichaCliente.email || "—"}
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <span className="block text-xs font-medium text-amber-800 mb-1">
                        Observaciones
                      </span>
                      <p className="text-slate-600 leading-relaxed text-xs">
                        {fichaCliente.observaciones || "Sin observaciones."}
                      </p>
                    </div>
                  </div>
                )}

                {tabFicha === "ventas" && (
                  <div className="p-8 rounded-[28px] bg-slate-50/70 text-center space-y-1.5">
                    <p className="font-medium text-slate-800">
                      Historial de ventas del cliente
                    </p>
                    <p className="text-xs text-slate-500">
                      Aquí podremos conectar las facturas, presupuestos o
                      albaranes vinculados a {obtenerNombre(fichaCliente)}.
                    </p>
                  </div>
                )}

                {tabFicha === "gastos" && (
                  <div className="p-8 rounded-[28px] bg-slate-50/70 text-center space-y-1.5">
                    <p className="font-medium text-slate-800">
                      Historial de gastos vinculados
                    </p>
                    <p className="text-xs text-slate-500">
                      Aquí podremos mostrar los gastos o movimientos asociados a{" "}
                      {obtenerNombre(fichaCliente)}.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ventana 2: Crear / Editar cliente */}
      {modalAbierto && (
        <div
          className={`${plusJakarta.className} font-normal fixed inset-0 z-[9999] bg-slate-900/35 flex items-center justify-center p-3 sm:p-5`}
        >
          <div
            style={{
              width: "96vw",
              height: "90vh",
              boxShadow: SOMBRA_PANEL_HOVER,
            }}
            className="bg-white rounded-[36px] overflow-hidden flex flex-col"
          >
            <div className="px-7 py-6 bg-white flex items-center justify-between gap-4 shrink-0 border-b border-slate-100">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-medium text-slate-800">
                    {editandoId ? "Editar cliente" : "Nuevo cliente"}
                  </h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span>
                      Código y cuenta sugeridos automáticamente a partir de tu
                      base.
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200/80 transition-all cursor-pointer shrink-0 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                void guardarCliente(e);
              }}
              className="p-7 space-y-5 text-xs overflow-y-auto bg-white flex-1"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label className="block font-medium text-indigo-700 mb-1.5">
                    Código
                  </label>
                  <input
                    type="text"
                    value={form.codigo}
                    onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                    className={INPUT_LIMPIO}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1.5">
                    Razón social *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nombre completo o razón social de la empresa"
                    value={form.razon_social}
                    onChange={(e) =>
                      setForm({ ...form, razon_social: e.target.value })
                    }
                    className={INPUT_LIMPIO}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label className="block font-medium text-rose-700 mb-1.5">
                    CIF / NIF
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. B12345678"
                    value={form.cif}
                    onChange={(e) => setForm({ ...form, cif: e.target.value })}
                    className={INPUT_LIMPIO}
                  />
                </div>
                <div>
                  <label className="block font-medium text-amber-800 mb-1.5">
                    Cta. contable
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 4300001"
                    value={form.cuenta_contable_cliente}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cuenta_contable_cliente: e.target.value,
                      })
                    }
                    className={INPUT_LIMPIO}
                  />
                </div>
                <div>
                  <label className="block font-medium text-emerald-700 mb-1.5">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 971 000 000"
                    value={form.telefono}
                    onChange={(e) =>
                      setForm({ ...form, telefono: e.target.value })
                    }
                    className={INPUT_LIMPIO}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block font-medium text-indigo-700 mb-1.5">
                    Email
                  </label>
                  <input
                    type="text"
                    placeholder="correo@empresa.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={INPUT_LIMPIO}
                  />
                </div>
                <div>
                  <label className="block font-medium text-amber-800 mb-1.5">
                    Población
                  </label>
                  <input
                    type="text"
                    placeholder="Ciudad o municipio"
                    value={form.poblacion}
                    onChange={(e) =>
                      setForm({ ...form, poblacion: e.target.value })
                    }
                    className={INPUT_LIMPIO}
                  />
                </div>
              </div>

              <div
                onClick={() => setForm({ ...form, activo: !form.activo })}
                className="p-4 rounded-2xl bg-slate-50/70 hover:bg-slate-50 flex items-center justify-between gap-3 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      form.activo ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  <div>
                    <p
                      className={`font-medium ${
                        form.activo ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {form.activo ? "Cliente activo" : "Cliente inactivo"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {form.activo
                        ? "Disponible y visible en la operativa diaria."
                        : "Marcado como inactivo o dado de baja."}
                    </p>
                  </div>
                </div>

                <input
                  id="activo_chk"
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm({ ...form, activo: e.target.checked })}
                  onClick={(e) => e.stopPropagation()}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-medium transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  style={{
                    boxShadow: "0 10px 22px -8px rgba(79, 70, 229, 0.30)",
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-full disabled:opacity-60 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 hover:-translate-y-0.5 text-indigo-700 transition-all cursor-pointer"
                >
                  {guardando ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModuloShell>
  );
}