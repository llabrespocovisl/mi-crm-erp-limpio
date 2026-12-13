"use client";

import React, { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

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

const TEMAS_VOLUMEN = [
  {
    avatar: "bg-indigo-100 text-indigo-700",
    brillo: "from-indigo-50/90 via-white to-white",
    reposo:
      "0 24px 48px -12px rgba(79, 70, 229, 0.28), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 34px 64px -10px rgba(79, 70, 229, 0.42), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
  },
  {
    avatar: "bg-sky-100 text-sky-700",
    brillo: "from-sky-50/90 via-white to-white",
    reposo:
      "0 24px 48px -12px rgba(2, 132, 199, 0.28), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 34px 64px -10px rgba(2, 132, 199, 0.42), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
  },
  {
    avatar: "bg-rose-100 text-rose-700",
    brillo: "from-rose-50/90 via-white to-white",
    reposo:
      "0 24px 48px -12px rgba(225, 29, 72, 0.26), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 34px 64px -10px rgba(225, 29, 72, 0.40), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
  },
  {
    avatar: "bg-emerald-100 text-emerald-700",
    brillo: "from-emerald-50/90 via-white to-white",
    reposo:
      "0 24px 48px -12px rgba(5, 150, 105, 0.26), 0 10px 22px -6px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 1)",
    hover:
      "0 34px 64px -10px rgba(5, 150, 105, 0.40), 0 18px 32px -6px rgba(15, 23, 42, 0.15), inset 0 1px 0 rgba(255, 255, 255, 1)",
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
  return TEMAS_VOLUMEN[indiceColor(id) % TEMAS_VOLUMEN.length];
}

function TarjetaClienteRedondeada({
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
  onAbrirFicha: () => void;
  onAbrirEditar: () => void;
  onBorrar: () => void;
}) {
  const [flotando, setFlotando] = useState(false);
  const nombre = obtenerNombre(cliente);
  const tema = obtenerTema(cliente.id);
  const elevado = flotando || marcado;

  return (
    <div
      onMouseEnter={() => setFlotando(true)}
      onMouseLeave={() => setFlotando(false)}
      style={{
        boxShadow: elevado ? tema.hover : tema.reposo,
      }}
      className={`p-5 rounded-[36px] bg-gradient-to-br ${tema.brillo} transition-all duration-200 flex flex-col justify-between gap-4 group ${
        elevado ? "-translate-y-1.5 scale-[1.015]" : "translate-y-0 scale-100"
      } ${marcado ? "ring-2 ring-indigo-300" : ""}`}
    >
      <div className="flex items-start gap-3 min-w-0">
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
          className={`w-10 h-10 rounded-full text-sm font-medium flex items-center justify-center shrink-0 transition-transform duration-200 ${
            flotando ? "scale-110" : "scale-100"
          } ${tema.avatar}`}
        >
          {obtenerInicial(nombre)}
        </span>

        <button
          type="button"
          onClick={onAbrirFicha}
          className="min-w-0 text-left cursor-pointer flex-1"
        >
          <span className="block font-normal text-[13.5px] text-slate-800 tracking-[-0.01em] group-hover:text-indigo-700 transition-colors leading-snug">
            {nombre}
          </span>
        </button>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onAbrirFicha}
          style={{
            boxShadow:
              "0 8px 18px -6px rgba(99, 102, 241, 0.36), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="px-4 py-1.5 rounded-full text-[11px] font-medium bg-indigo-100 text-indigo-700 hover:bg-indigo-200/80 hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
        >
          Ficha
        </button>
        <button
          type="button"
          onClick={onAbrirEditar}
          style={{
            boxShadow:
              "0 8px 18px -6px rgba(217, 119, 6, 0.34), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 hover:bg-amber-200/80 hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
        >
          <Pencil className="w-3 h-3" />
          <span>Editar</span>
        </button>
        <button
          type="button"
          onClick={onBorrar}
          style={{
            boxShadow:
              "0 8px 18px -6px rgba(244, 63, 94, 0.34), inset 0 1px 0 rgba(255,255,255,0.85)",
          }}
          className="w-7 h-7 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200/80 hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer flex items-center justify-center shrink-0"
          title="Borrar"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function FilaClienteFlotante({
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
  onAbrirFicha: () => void;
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
        boxShadow: elevado ? tema.hover : tema.reposo,
      }}
      className={`bg-gradient-to-r ${tema.brillo} transition-all duration-200 group ${
        elevado ? "-translate-y-1 scale-[1.005]" : "translate-y-0 scale-100"
      } ${marcado ? "ring-2 ring-indigo-300" : ""}`}
    >
      <td className="py-3.5 pl-4 pr-2 rounded-l-full w-9">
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
        onClick={onAbrirFicha}
        className="py-3.5 px-3 text-slate-800 tracking-[-0.01em] group-hover:text-indigo-700 cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`w-8 h-8 rounded-full text-xs font-medium flex items-center justify-center shrink-0 transition-transform duration-200 ${
              flotando ? "scale-110" : "scale-100"
            } ${tema.avatar}`}
          >
            {obtenerInicial(nombre)}
          </span>
          <span>{nombre}</span>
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
          className={`px-3 py-1 rounded-full text-[11px] font-medium ${
            activo
              ? "bg-emerald-100 text-emerald-700"
              : "bg-rose-100 text-rose-700"
          }`}
        >
          {activo ? "Activo" : "Inactivo"}
        </span>
      </td>

      <td className="py-3.5 pl-2 pr-4 rounded-r-full text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAbrirFicha}
            style={{
              boxShadow:
                "0 6px 14px -6px rgba(99, 102, 241, 0.32), inset 0 1px 0 rgba(255,255,255,0.85)",
            }}
            className="px-3.5 py-1 rounded-full text-[11px] font-medium bg-indigo-100 text-indigo-700 hover:bg-indigo-200/80 hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Ficha
          </button>
          <button
            type="button"
            onClick={onAbrirEditar}
            style={{
              boxShadow:
                "0 6px 14px -6px rgba(217, 119, 6, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
            }}
            className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200/80 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
            title="Editar"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onBorrar}
            style={{
              boxShadow:
                "0 6px 14px -6px rgba(244, 63, 94, 0.30), inset 0 1px 0 rgba(255,255,255,0.85)",
            }}
            className="w-7 h-7 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200/80 hover:-translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center"
            title="Borrar"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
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

const INPUT_REDONDEADO =
  "w-full text-[13.5px] font-normal px-5 py-3.5 rounded-full bg-slate-50 hover:bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_5px_rgba(15,23,42,0.06),0_12px_24px_-12px_rgba(79,70,229,0.24)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all";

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

  async function cargarClientes() {
    setCargando(true);
    setErrorCarga(null);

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
  }

  useEffect(() => {
    cargarClientes();
  }, []);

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

  function abrirFicha(c: Cliente) {
    setTabFicha("empresa");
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
    if (!form.razon_social.trim()) return;
    setGuardando(true);
    setAviso(null);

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
    if (seleccionados.length === 0) return;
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
    if (seleccionados.length === 0) return;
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
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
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
        {/* Barra superior redondeada con volumen y contraste */}
        <div
          style={{
            boxShadow:
              "0 24px 48px -14px rgba(79, 70, 229, 0.22), 0 8px 20px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className="bg-gradient-to-br from-indigo-50/85 via-white to-sky-50/75 rounded-[36px] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
        >
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar empresa, código, CIF, cuenta o ciudad..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-[13px] font-normal pl-9 pr-8 py-2.5 rounded-full bg-white focus:bg-white text-slate-800 placeholder:text-slate-400 shadow-[inset_0_2px_4px_rgba(15,23,42,0.05)] focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all"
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
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-full">
              <button
                type="button"
                onClick={() => setVista("tarjetas")}
                style={
                  vista === "tarjetas"
                    ? {
                        boxShadow:
                          "0 8px 18px -6px rgba(79, 70, 229, 0.34), inset 0 1px 0 rgba(255,255,255,0.95)",
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                  vista === "tarjetas"
                    ? "bg-white text-indigo-700 font-medium"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Tarjetas</span>
              </button>

              <button
                type="button"
                onClick={() => setVista("listado")}
                style={
                  vista === "listado"
                    ? {
                        boxShadow:
                          "0 8px 18px -6px rgba(79, 70, 229, 0.34), inset 0 1px 0 rgba(255,255,255,0.95)",
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                  vista === "listado"
                    ? "bg-white text-indigo-700 font-medium"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Listado</span>
              </button>
            </div>

            <label
              style={{
                boxShadow:
                  "0 10px 22px -8px rgba(2, 132, 199, 0.36), inset 0 1px 0 rgba(255,255,255,0.85)",
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-sky-100 text-sky-700 hover:bg-sky-200/80 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar</span>
              <input
                type="file"
                accept="application/json"
                onChange={importarJson}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={exportarCsv}
              style={{
                boxShadow:
                  "0 10px 22px -8px rgba(5, 150, 105, 0.36), inset 0 1px 0 rgba(255,255,255,0.85)",
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 hover:bg-emerald-200/80 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={abrirNuevo}
              style={{
                boxShadow:
                  "0 12px 26px -8px rgba(225, 29, 72, 0.40), inset 0 1px 0 rgba(255,255,255,0.85)",
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-rose-100 text-rose-700 hover:bg-rose-200/80 hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo cliente</span>
            </button>
          </div>
        </div>

        {/* Métricas redondeadas con volumen y contraste */}
        <div
          style={{
            boxShadow:
              "0 24px 48px -14px rgba(2, 132, 199, 0.20), 0 8px 20px -6px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 1)",
          }}
          className="bg-gradient-to-br from-white via-white to-indigo-50/60 rounded-[36px] p-5 grid grid-cols-2 lg:grid-cols-4 gap-5"
        >
          <div className="space-y-1.5">
            <span className="text-xs text-slate-500">Clientes</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-medium text-slate-800 tracking-[-0.02em] tabular-nums">
                {metricas.total}
              </span>
              <span className="text-[11px] text-indigo-700 font-medium tabular-nums">
                {clientesFiltrados.length} visibles
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-indigo-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-500/80 transition-all"
                style={{
                  width: `${
                    metricas.total > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (clientesFiltrados.length / metricas.total) * 100
                          )
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-slate-500">Activos</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-medium text-slate-800 tracking-[-0.02em] tabular-nums">
                {metricas.activos}
              </span>
              <span className="text-[11px] text-emerald-700 font-medium tabular-nums">
                {pctActivos}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-emerald-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500/80 transition-all"
                style={{ width: `${pctActivos}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-slate-500">Con CIF / NIF</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-medium text-slate-800 tracking-[-0.02em] tabular-nums">
                {metricas.conCif}
              </span>
              <span className="text-[11px] text-sky-700 font-medium tabular-nums">
                {pctCif}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-sky-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500/80 transition-all"
                style={{ width: `${pctCif}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-slate-500">Fichas completas</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-medium text-slate-800 tracking-[-0.02em] tabular-nums">
                {metricas.completos}
              </span>
              <span className="text-[11px] text-rose-700 font-medium tabular-nums">
                {pctCompletos}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-rose-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-rose-500/80 transition-all"
                style={{ width: `${pctCompletos}%` }}
              />
            </div>
          </div>
        </div>

        {/* Filtros y ordenación */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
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
                style={{
                  boxShadow:
                    "0 12px 26px -10px rgba(79, 70, 229, 0.22), inset 0 1px 0 rgba(255,255,255,0.95)",
                }}
                className="text-xs font-normal px-4 py-2 rounded-full bg-white text-slate-700 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 transition-all cursor-pointer"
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
                style={{
                  boxShadow:
                    "0 8px 18px -6px rgba(225, 29, 72, 0.32), inset 0 1px 0 rgba(255,255,255,0.85)",
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-rose-100 hover:bg-rose-200/80 text-rose-700 font-medium transition-all cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Limpiar</span>
              </button>
            )}
          </div>

          <div
            style={{
              boxShadow:
                "0 12px 26px -10px rgba(79, 70, 229, 0.22), inset 0 1px 0 rgba(255,255,255,0.95)",
            }}
            className="flex items-center gap-1 bg-white p-1 rounded-full text-[11px]"
          >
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
                className={`px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                  ordenCampo === campo
                    ? "bg-indigo-100 text-indigo-700 font-medium"
                    : "text-slate-500 hover:bg-slate-50"
                }`}
              >
                {etiqueta}{" "}
                {ordenCampo === campo ? (ordenAsc ? "↑" : "↓") : ""}
              </button>
            ))}
          </div>
        </div>

        {/* Aviso */}
        {aviso && (
          <div
            style={{
              boxShadow: "0 14px 28px -10px rgba(5, 150, 105, 0.28)",
            }}
            className="px-4 py-3 rounded-full bg-emerald-50 text-xs text-emerald-900 flex items-center justify-between gap-2"
          >
            <span className="pl-1">{aviso}</span>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="w-6 h-6 rounded-full text-emerald-700 hover:bg-emerald-100 cursor-pointer flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Acciones en lote */}
        {seleccionados.length > 0 && (
          <div
            style={{
              boxShadow: "0 14px 28px -10px rgba(79, 70, 229, 0.30)",
            }}
            className="px-4 py-3 rounded-full bg-indigo-50 text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <span className="pl-1 text-indigo-950 tabular-nums">
              {seleccionados.length} contacto(s) seleccionado(s)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => cambiarEstadoSeleccionados(true)}
                className="px-3.5 py-1.5 rounded-full bg-emerald-100 hover:bg-emerald-200/80 text-emerald-800 font-medium transition-all cursor-pointer"
              >
                Activar
              </button>
              <button
                type="button"
                onClick={() => cambiarEstadoSeleccionados(false)}
                className="px-3.5 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200/80 text-amber-800 font-medium transition-all cursor-pointer"
              >
                Desactivar
              </button>
              <button
                type="button"
                onClick={borrarSeleccionados}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-rose-100 hover:bg-rose-200/80 text-rose-800 font-medium transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Borrar</span>
              </button>
            </div>
          </div>
        )}

        {/* Seleccionar todo */}
        <div className="px-1 flex items-center justify-between text-xs text-slate-500">
          <button
            type="button"
            onClick={toggleSeleccionarTodo}
            className="inline-flex items-center gap-2 text-slate-600 hover:text-indigo-600 cursor-pointer"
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

        {/* Tarjetas redondeadas con volumen/movimiento o listado */}
        {cargando ? (
          <div
            style={{
              boxShadow: "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
            }}
            className="bg-white rounded-[36px] p-10 text-center text-[13px] text-slate-400"
          >
            Cargando contactos...
          </div>
        ) : errorCarga ? (
          <div
            style={{
              boxShadow: "0 24px 46px -14px rgba(225, 29, 72, 0.22)",
            }}
            className="bg-white rounded-[36px] p-10 text-center text-[13px] text-rose-600"
          >
            No se pudieron cargar los clientes: {errorCarga}
          </div>
        ) : clientesFiltrados.length === 0 ? (
          <div
            style={{
              boxShadow: "0 24px 46px -14px rgba(79, 70, 229, 0.22)",
            }}
            className="bg-white rounded-[36px] p-10 text-center space-y-1"
          >
            <p className="text-sm text-slate-800">
              No hay clientes que coincidan
            </p>
            <p className="text-xs text-slate-400">
              Ajusta los filtros o crea un contacto nuevo.
            </p>
          </div>
        ) : vista === "tarjetas" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {clientesFiltrados.map((c) => (
              <TarjetaClienteRedondeada
                key={c.id}
                cliente={c}
                marcado={seleccionados.includes(c.id)}
                onToggle={() => toggleFila(c.id)}
                onAbrirFicha={() => abrirFicha(c)}
                onAbrirEditar={() => abrirEditar(c)}
                onBorrar={() => borrarCliente(c.id)}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto px-1 pb-2">
            <table className="w-full text-left border-separate border-spacing-y-2.5 text-[13px] font-normal">
              <thead>
                <tr className="text-[11px] text-slate-500">
                  <th className="py-2 pl-4 pr-2 w-9">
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
                  <th className="py-2 px-3 font-normal">Código</th>
                  <th className="py-2 px-3 font-normal">Empresa</th>
                  <th className="py-2 px-3 font-normal">CIF / NIF</th>
                  <th className="py-2 px-3 font-normal">Cuenta</th>
                  <th className="py-2 px-3 font-normal">Estado</th>
                  <th className="py-2 pl-2 pr-4 text-right font-normal">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.map((c) => (
                  <FilaClienteFlotante
                    key={c.id}
                    cliente={c}
                    marcado={seleccionados.includes(c.id)}
                    onToggle={() => toggleFila(c.id)}
                    onAbrirFicha={() => abrirFicha(c)}
                    onAbrirEditar={() => abrirEditar(c)}
                    onBorrar={() => borrarCliente(c.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ventana 1: Ficha del cliente casi a pantalla completa */}
      {fichaCliente && (
        <div
          className={`${plusJakarta.className} font-normal fixed inset-0 z-[9999] bg-slate-900/45 flex items-center justify-center p-3 sm:p-5`}
        >
          <div
            style={{
              width: "96vw",
              height: "90vh",
              boxShadow:
                "0 40px 90px -16px rgba(79, 70, 229, 0.38), 0 18px 36px -8px rgba(15, 23, 42, 0.22)",
            }}
            className="bg-white rounded-[36px] overflow-hidden flex flex-col"
          >
            <div className="px-7 py-6 bg-gradient-to-r from-indigo-50 via-white to-sky-50 flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-start gap-4 min-w-0">
                <span
                  className={`w-12 h-12 rounded-full text-base font-medium flex items-center justify-center shrink-0 ${
                    obtenerTema(fichaCliente.id).avatar
                  }`}
                >
                  {obtenerInicial(obtenerNombre(fichaCliente))}
                </span>
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {fichaCliente.codigo && (
                      <span className="text-xs px-3 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-medium tabular-nums shrink-0">
                        {fichaCliente.codigo}
                      </span>
                    )}
                    <h3 className="text-base font-medium text-slate-800 tracking-[-0.015em] break-words">
                      {obtenerNombre(fichaCliente)}
                    </h3>
                    <span
                      className={`px-3 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                        estaActivo(fichaCliente)
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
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
                  style={{
                    boxShadow:
                      "0 8px 18px -6px rgba(217, 119, 6, 0.34), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-amber-100 hover:bg-amber-200/80 text-amber-800 hover:-translate-y-0.5 transition-all cursor-pointer"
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
              <div
                style={{
                  boxShadow:
                    "0 14px 30px -12px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255,255,255,1)",
                }}
                className="p-3 rounded-[36px] bg-slate-50 flex md:flex-col gap-2 text-xs h-fit"
              >
                <button
                  type="button"
                  onClick={() => setTabFicha("empresa")}
                  style={
                    tabFicha === "empresa"
                      ? {
                          boxShadow:
                            "0 10px 20px -6px rgba(99, 102, 241, 0.34)",
                        }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-full text-left whitespace-nowrap hover:-translate-y-0.5 transition-all cursor-pointer ${
                    tabFicha === "empresa"
                      ? "bg-indigo-100 text-indigo-700 font-medium"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>Empresa</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTabFicha("ventas")}
                  style={
                    tabFicha === "ventas"
                      ? {
                          boxShadow:
                            "0 10px 20px -6px rgba(16, 185, 129, 0.34)",
                        }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-full text-left whitespace-nowrap hover:-translate-y-0.5 transition-all cursor-pointer ${
                    tabFicha === "ventas"
                      ? "bg-emerald-100 text-emerald-700 font-medium"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  <Receipt className="w-4 h-4 shrink-0" />
                  <span>Ventas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTabFicha("gastos")}
                  style={
                    tabFicha === "gastos"
                      ? {
                          boxShadow:
                            "0 10px 20px -6px rgba(244, 63, 94, 0.34)",
                        }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-full text-left whitespace-nowrap hover:-translate-y-0.5 transition-all cursor-pointer ${
                    tabFicha === "gastos"
                      ? "bg-rose-100 text-rose-700 font-medium"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>Gastos</span>
                </button>
              </div>

              <div className="md:col-span-3 text-[13.5px] space-y-4">
                {tabFicha === "empresa" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div
                      style={{
                        boxShadow:
                          "0 18px 36px -12px rgba(99, 102, 241, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                      }}
                      className="p-6 rounded-[36px] bg-gradient-to-br from-indigo-50 to-white hover:-translate-y-1 transition-all space-y-1.5"
                    >
                      <span className="block text-xs text-indigo-700 font-medium">
                        CIF / NIF
                      </span>
                      <p className="font-normal text-sm text-slate-800 tabular-nums">
                        {obtenerCif(fichaCliente) || "No indicado"}
                      </p>
                    </div>

                    <div
                      style={{
                        boxShadow:
                          "0 18px 36px -12px rgba(14, 165, 233, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                      }}
                      className="p-6 rounded-[36px] bg-gradient-to-br from-sky-50 to-white hover:-translate-y-1 transition-all space-y-1.5"
                    >
                      <span className="block text-xs text-sky-700 font-medium">
                        Cuenta contable
                      </span>
                      <p className="font-normal text-sm text-slate-800 tabular-nums">
                        {fichaCliente.cuenta_contable_cliente
                          ? `Cta. ${fichaCliente.cuenta_contable_cliente}`
                          : "No indicada"}
                      </p>
                    </div>

                    <div
                      style={{
                        boxShadow:
                          "0 18px 36px -12px rgba(16, 185, 129, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                      }}
                      className="p-6 rounded-[36px] bg-gradient-to-br from-emerald-50 to-white hover:-translate-y-1 transition-all space-y-1.5"
                    >
                      <span className="block text-xs text-emerald-700 font-medium">
                        Teléfono
                      </span>
                      <p className="font-normal text-sm text-slate-800 tabular-nums">
                        {obtenerTelefono(fichaCliente) || "—"}
                      </p>
                    </div>

                    <div
                      style={{
                        boxShadow:
                          "0 18px 36px -12px rgba(244, 63, 94, 0.22), inset 0 1px 0 rgba(255,255,255,1)",
                      }}
                      className="p-6 rounded-[36px] bg-gradient-to-br from-rose-50 to-white hover:-translate-y-1 transition-all space-y-1.5"
                    >
                      <span className="block text-xs text-rose-700 font-medium">
                        Email
                      </span>
                      <p className="font-normal text-sm text-slate-800 break-all">
                        {fichaCliente.email || "—"}
                      </p>
                    </div>

                    <div
                      style={{
                        boxShadow:
                          "0 18px 36px -12px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255,255,255,1)",
                      }}
                      className="sm:col-span-2 p-6 rounded-[36px] bg-slate-50 hover:-translate-y-0.5 transition-all space-y-1.5"
                    >
                      <span className="block text-xs text-slate-400">
                        Observaciones
                      </span>
                      <p className="text-slate-600 leading-relaxed text-xs">
                        {fichaCliente.observaciones || "Sin observaciones."}
                      </p>
                    </div>
                  </div>
                )}

                {tabFicha === "ventas" && (
                  <div
                    style={{
                      boxShadow:
                        "0 18px 36px -12px rgba(16, 185, 129, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                    }}
                    className="p-8 rounded-[36px] bg-gradient-to-br from-emerald-50 to-white hover:-translate-y-0.5 transition-all text-center space-y-1.5"
                  >
                    <p className="font-normal text-slate-800">
                      Historial de ventas del cliente
                    </p>
                    <p className="text-xs text-slate-500">
                      Aquí podremos conectar las facturas, presupuestos o
                      albaranes vinculados a {obtenerNombre(fichaCliente)}.
                    </p>
                  </div>
                )}

                {tabFicha === "gastos" && (
                  <div
                    style={{
                      boxShadow:
                        "0 18px 36px -12px rgba(244, 63, 94, 0.24), inset 0 1px 0 rgba(255,255,255,1)",
                    }}
                    className="p-8 rounded-[36px] bg-gradient-to-br from-rose-50 to-white hover:-translate-y-0.5 transition-all text-center space-y-1.5"
                  >
                    <p className="font-normal text-slate-800">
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

      {/* Ventana 2: Crear / Editar cliente casi a pantalla completa */}
      {modalAbierto && (
        <div
          className={`${plusJakarta.className} font-normal fixed inset-0 z-[9999] bg-slate-900/45 flex items-center justify-center p-3 sm:p-5`}
        >
          <div
            style={{
              width: "96vw",
              height: "90vh",
              boxShadow:
                "0 40px 90px -16px rgba(79, 70, 229, 0.38), 0 18px 36px -8px rgba(15, 23, 42, 0.22)",
            }}
            className="bg-white rounded-[36px] overflow-hidden flex flex-col"
          >
            <div className="px-7 py-6 bg-gradient-to-r from-indigo-50 via-white to-sky-50 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  style={{
                    boxShadow: "0 8px 18px -6px rgba(99, 102, 241, 0.30)",
                  }}
                  className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0"
                >
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-medium text-slate-800 tracking-[-0.01em]">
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
              onSubmit={guardarCliente}
              className="p-7 space-y-5 text-xs overflow-y-auto bg-white flex-1"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium text-indigo-700 mb-1.5 pl-3">
                    Código
                  </label>
                  <input
                    type="text"
                    value={form.codigo}
                    onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1.5 pl-3">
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
                    className={INPUT_REDONDEADO}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium text-rose-700 mb-1.5 pl-3">
                    CIF / NIF
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. B12345678"
                    value={form.cif}
                    onChange={(e) => setForm({ ...form, cif: e.target.value })}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div>
                  <label className="block font-medium text-sky-700 mb-1.5 pl-3">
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
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div>
                  <label className="block font-medium text-emerald-700 mb-1.5 pl-3">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 971 000 000"
                    value={form.telefono}
                    onChange={(e) =>
                      setForm({ ...form, telefono: e.target.value })
                    }
                    className={INPUT_REDONDEADO}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-indigo-700 mb-1.5 pl-3">
                    Email
                  </label>
                  <input
                    type="text"
                    placeholder="correo@empresa.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={INPUT_REDONDEADO}
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5 pl-3">
                    Población
                  </label>
                  <input
                    type="text"
                    placeholder="Ciudad o municipio"
                    value={form.poblacion}
                    onChange={(e) =>
                      setForm({ ...form, poblacion: e.target.value })
                    }
                    className={INPUT_REDONDEADO}
                  />
                </div>
              </div>

              <div
                onClick={() => setForm({ ...form, activo: !form.activo })}
                style={{
                  boxShadow: form.activo
                    ? "0 14px 28px -10px rgba(5, 150, 105, 0.25)"
                    : "0 14px 28px -10px rgba(225, 29, 72, 0.25)",
                }}
                className={`p-4 rounded-[36px] flex items-center justify-between gap-3 hover:-translate-y-0.5 transition-all cursor-pointer ${
                  form.activo ? "bg-emerald-50" : "bg-rose-50"
                }`}
              >
                <div className="flex items-center gap-2.5 pl-1">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      form.activo ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  <div>
                    <p
                      className={`font-medium ${
                        form.activo ? "text-emerald-900" : "text-rose-900"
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
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer mr-1"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  style={{
                    boxShadow: "0 8px 18px -8px rgba(15, 23, 42, 0.16)",
                  }}
                  className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 hover:-translate-y-0.5 text-slate-700 font-medium transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  style={{
                    boxShadow:
                      "0 10px 24px -8px rgba(225, 29, 72, 0.38), inset 0 1px 0 rgba(255,255,255,0.85)",
                  }}
                  className="px-5 py-2.5 rounded-full disabled:opacity-60 text-xs font-medium bg-rose-100 hover:bg-rose-200/80 hover:-translate-y-0.5 text-rose-700 transition-all cursor-pointer"
                >
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ModuloShell>
  );
}