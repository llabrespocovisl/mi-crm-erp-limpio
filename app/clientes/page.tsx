"use client";

import React, { useEffect, useMemo, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  Users,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckSquare,
  Square,
  Upload,
  Download,
  X,
  Phone,
  Mail,
  MapPin,
  Building2,
  Receipt,
  FileSpreadsheet,
} from "lucide-react";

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

function obtenerNombre(c: Cliente) {
  return (
    c.razon_social ||
    c.nombre_corto ||
    c.empresa ||
    c.nombre ||
    `Cliente #${c.id}`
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

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroProvincia, setFiltroProvincia] = useState("TODAS");
  const [filtroEstado, setFiltroEstado] = useState<
    "TODOS" | "ACTIVOS" | "INACTIVOS"
  >("TODOS");
  const [filtroCif, setFiltroCif] = useState<"TODOS" | "CON_CIF" | "SIN_CIF">(
    "TODOS"
  );
  const [ordenCampo, setOrdenCampo] = useState<
    "codigo" | "razon_social" | "provincia"
  >("codigo");
  const [ordenAsc, setOrdenAsc] = useState(true);

  const [seleccionados, setSeleccionados] = useState<string[]>([]);

  // Ficha detallada del cliente
  const [fichaCliente, setFichaCliente] = useState<Cliente | null>(null);
  const [tabFicha, setTabFicha] = useState<"empresa" | "ventas" | "gastos">(
    "empresa"
  );

  // Modal crear / editar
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

  const provincias = useMemo(() => {
    const setProv = new Set<string>();
    clientes.forEach((c) => {
      if (c.provincia && c.provincia.trim()) {
        setProv.add(c.provincia.trim());
      }
    });
    return Array.from(setProv).sort((a, b) => a.localeCompare(b, "es"));
  }, [clientes]);

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clientes
      .filter((c) => {
        const activo = estaActivo(c);
        if (filtroEstado === "ACTIVOS" && !activo) return false;
        if (filtroEstado === "INACTIVOS" && activo) return false;

        if (
          filtroProvincia !== "TODAS" &&
          (c.provincia || "").trim() !== filtroProvincia
        ) {
          return false;
        }

        const tieneCif = Boolean(obtenerCif(c));
        if (filtroCif === "CON_CIF" && !tieneCif) return false;
        if (filtroCif === "SIN_CIF" && tieneCif) return false;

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
            : String(a[ordenCampo] || "").toLowerCase();
        const valB =
          ordenCampo === "razon_social"
            ? obtenerNombre(b).toLowerCase()
            : String(b[ordenCampo] || "").toLowerCase();
        const cmp = valA.localeCompare(valB, "es");
        return ordenAsc ? cmp : -cmp;
      });
  }, [
    clientes,
    busqueda,
    filtroProvincia,
    filtroEstado,
    filtroCif,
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
    const siguiente = clientes.length + 1;
    setEditandoId(null);
    setForm({
      ...FORM_VACIO,
      codigo: `CLI.${String(siguiente).padStart(3, "0")}`,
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

  return (
    <ModuloShell
      titulo="Base de datos de clientes"
      descripcion="Gestión de empresas constructoras, promotoras, clientes y datos de contacto."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Users className="w-4 h-4 text-[#8C6D1F]" />
              <span>
                Mostrando <strong>{clientesFiltrados.length}</strong> de{" "}
                <strong>{clientes.length}</strong> clientes en Supabase
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 bg-white hover:bg-[#FFFDF5] text-[#292524] border border-[#E8E4DA] px-3 py-2 rounded-xl text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#8C6D1F]" />
                <span>Importar JSON</span>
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
                className="inline-flex items-center gap-1.5 bg-white hover:bg-[#FFFDF5] text-[#292524] border border-[#E8E4DA] px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#8C6D1F]" />
                <span>Exportar CSV</span>
              </button>

              <button
                type="button"
                onClick={abrirNuevo}
                className="inline-flex items-center justify-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuevo cliente</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por código, empresa, CIF, cuenta, teléfono o población..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
              />
            </div>

            <select
              value={filtroProvincia}
              onChange={(e) => setFiltroProvincia(e.target.value)}
              className="text-xs px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524]"
            >
              <option value="TODAS">Todas las provincias</option>
              {provincias.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>

            <select
              value={filtroCif}
              onChange={(e) =>
                setFiltroCif(e.target.value as "TODOS" | "CON_CIF" | "SIN_CIF")
              }
              className="text-xs px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524]"
            >
              <option value="TODOS">CIF: Todos</option>
              <option value="CON_CIF">Con CIF / NIF</option>
              <option value="SIN_CIF">Sin CIF / NIF</option>
            </select>

            <select
              value={filtroEstado}
              onChange={(e) =>
                setFiltroEstado(
                  e.target.value as "TODOS" | "ACTIVOS" | "INACTIVOS"
                )
              }
              className="text-xs px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524]"
            >
              <option value="TODOS">Estado: Todos</option>
              <option value="ACTIVOS">Solo activos</option>
              <option value="INACTIVOS">Solo inactivos</option>
            </select>
          </div>
        </div>

        {aviso && (
          <div className="px-4 py-3 rounded-xl bg-[#FCF8E8] border border-[#F1DC93] text-xs text-[#292524] flex items-center justify-between">
            <span>{aviso}</span>
            <button
              type="button"
              onClick={() => setAviso(null)}
              className="text-[#786E54] hover:text-[#292524] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {seleccionados.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs">
            <span className="font-semibold text-[#292524]">
              {seleccionados.length} cliente(s) seleccionado(s)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => cambiarEstadoSeleccionados(true)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#E8E4DA] hover:bg-[#FFFDF5] font-medium cursor-pointer"
              >
                Marcar activos
              </button>
              <button
                type="button"
                onClick={() => cambiarEstadoSeleccionados(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#E8E4DA] hover:bg-[#FFFDF5] font-medium cursor-pointer"
              >
                Marcar inactivos
              </button>
              <button
                type="button"
                onClick={borrarSeleccionados}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Borrar seleccionados</span>
              </button>
            </div>
          </div>
        )}

        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          <div className="px-4 py-2.5 bg-[#FFFDF7] border-b border-[#EFE0AC] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6242]">
            <button
              type="button"
              onClick={toggleSeleccionarTodo}
              className="inline-flex items-center gap-2 font-medium text-[#292524] cursor-pointer"
            >
              {todosVisiblesMarcados ? (
                <CheckSquare className="w-4 h-4 text-[#8C6D1F]" />
              ) : (
                <Square className="w-4 h-4 text-[#9A8B5A]" />
              )}
              <span>Seleccionar todo ({clientesFiltrados.length})</span>
            </button>

            <div className="flex items-center gap-2">
              <span>Ordenar por:</span>
              <button
                type="button"
                onClick={() => {
                  if (ordenCampo === "codigo") setOrdenAsc(!ordenAsc);
                  else {
                    setOrdenCampo("codigo");
                    setOrdenAsc(true);
                  }
                }}
                className="px-2 py-1 rounded-lg hover:bg-[#FCF8E8] font-medium cursor-pointer"
              >
                Código {ordenCampo === "codigo" ? (ordenAsc ? "↑" : "↓") : ""}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (ordenCampo === "razon_social") setOrdenAsc(!ordenAsc);
                  else {
                    setOrdenCampo("razon_social");
                    setOrdenAsc(true);
                  }
                }}
                className="px-2 py-1 rounded-lg hover:bg-[#FCF8E8] font-medium cursor-pointer"
              >
                Nombre{" "}
                {ordenCampo === "razon_social" ? (ordenAsc ? "↑" : "↓") : ""}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (ordenCampo === "provincia") setOrdenAsc(!ordenAsc);
                  else {
                    setOrdenCampo("provincia");
                    setOrdenAsc(true);
                  }
                }}
                className="px-2 py-1 rounded-lg hover:bg-[#FCF8E8] font-medium cursor-pointer"
              >
                Provincia{" "}
                {ordenCampo === "provincia" ? (ordenAsc ? "↑" : "↓") : ""}
              </button>
            </div>
          </div>

          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando clientes desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              No se pudieron cargar los clientes: {errorCarga}
            </div>
          ) : clientesFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay clientes que coincidan con los filtros
              </p>
              <p className="text-xs text-[#85795B]">
                Ajusta los filtros, limpia la búsqueda o crea un nuevo cliente.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {clientesFiltrados.map((c) => {
                const nombre = obtenerNombre(c);
                const cif = obtenerCif(c);
                const tel = obtenerTelefono(c);
                const activo = estaActivo(c);
                const marcado = seleccionados.includes(c.id);

                return (
                  <div
                    key={c.id}
                    className={`p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors ${
                      marcado ? "bg-amber-50/40" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleFila(c.id)}
                        className="mt-0.5 inline-flex items-center justify-center cursor-pointer"
                        aria-label={`Seleccionar ${nombre}`}
                      >
                        {marcado ? (
                          <CheckSquare className="w-4 h-4 text-[#8C6D1F]" />
                        ) : (
                          <Square className="w-4 h-4 text-[#9A8B5A]" />
                        )}
                      </button>

                      <div
                        onClick={() => abrirFicha(c)}
                        className="space-y-1 cursor-pointer group"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {c.codigo && (
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-semibold">
                              {c.codigo}
                            </span>
                          )}
                          <span className="font-semibold text-[#292524] group-hover:text-[#8C6D1F] group-hover:underline text-sm">
                            {nombre}
                          </span>
                          {cif && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#FCF8E8] border border-[#F1DC93] text-[#4A3B12] font-semibold text-xs">
                              {cif}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              activo
                                ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                                : "bg-rose-50/90 text-rose-800 border-rose-200/80"
                            }`}
                          >
                            {activo ? "Activo" : "Inactivo"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                          {c.cuenta_contable_cliente && (
                            <span>Cta: {c.cuenta_contable_cliente}</span>
                          )}
                          {tel && (
                            <span className="inline-flex items-center gap-1 text-[#786E54]">
                              <Phone className="w-3.5 h-3.5 text-[#8C6D1F]" />
                              {tel}
                            </span>
                          )}
                          {c.email && (
                            <span className="inline-flex items-center gap-1 text-[#786E54]">
                              <Mail className="w-3.5 h-3.5 text-[#8C6D1F]" />
                              {c.email}
                            </span>
                          )}
                          {(c.poblacion || c.provincia) && (
                            <span className="inline-flex items-center gap-1 text-[#786E54]">
                              <MapPin className="w-3.5 h-3.5 text-[#8C6D1F]" />
                              {[c.poblacion, c.provincia]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => abrirEditar(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FCF8E8] text-[#292524] border border-[#E8E4DA] font-medium cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#8C6D1F]" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => borrarCliente(c.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Borrar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Ficha detallada del cliente */}
      {fichaCliente && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl border border-[#E8E4DA] overflow-hidden shadow-2xl">
            {/* Cabecera de la ficha */}
            <div className="px-6 py-4 bg-[#FFFDF7] border-b border-[#EFE0AC] flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {fichaCliente.codigo && (
                    <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 font-semibold">
                      {fichaCliente.codigo}
                    </span>
                  )}
                  <h3 className="text-base font-bold text-[#292524]">
                    {obtenerNombre(fichaCliente)}
                  </h3>
                  {obtenerCif(fichaCliente) && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#FCF8E8] border border-[#F1DC93] text-[#4A3B12] font-semibold text-xs">
                      {obtenerCif(fichaCliente)}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-[#F1DC93] text-[#8C6D1F] font-semibold text-xs">
                    Cta: {fichaCliente.cuenta_contable_cliente || "—"}
                  </span>
                </div>
                <p className="text-xs text-[#6E6242]">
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

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const actual = fichaCliente;
                    setFichaCliente(null);
                    abrirEditar(actual);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] text-xs font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFichaCliente(null)}
                  className="p-1.5 rounded-lg text-[#786E54] hover:text-[#292524] hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cuerpo con pestañas laterales */}
            <div className="grid grid-cols-1 md:grid-cols-4 min-h-[300px]">
              <div className="border-b md:border-b-0 md:border-r border-[#F8F0D4] bg-[#FFFDFB] p-3 flex md:flex-col gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setTabFicha("empresa")}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-left cursor-pointer ${
                    tabFicha === "empresa"
                      ? "bg-[#FCF8E8] text-[#292524] border border-[#F1DC93]"
                      : "text-[#6E6242] hover:bg-[#FCF8E8]/60"
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-[#8C6D1F]" />
                  <span>Empresa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTabFicha("ventas")}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-left cursor-pointer ${
                    tabFicha === "ventas"
                      ? "bg-[#FCF8E8] text-[#292524] border border-[#F1DC93]"
                      : "text-[#6E6242] hover:bg-[#FCF8E8]/60"
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5 text-[#8C6D1F]" />
                  <span>Ventas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTabFicha("gastos")}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl font-medium text-left cursor-pointer ${
                    tabFicha === "gastos"
                      ? "bg-[#FCF8E8] text-[#292524] border border-[#F1DC93]"
                      : "text-[#6E6242] hover:bg-[#FCF8E8]/60"
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#8C6D1F]" />
                  <span>Gastos</span>
                </button>
              </div>

              <div className="md:col-span-3 p-5 text-xs space-y-4">
                {tabFicha === "empresa" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] space-y-1">
                      <span className="text-[11px] text-[#786E54]">
                        CIF / NIF
                      </span>
                      <p className="font-semibold text-sm text-[#292524]">
                        {obtenerCif(fichaCliente) || "No indicado"}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] space-y-1">
                      <span className="text-[11px] text-[#786E54]">
                        Cuenta contable
                      </span>
                      <p className="font-semibold text-sm text-[#292524]">
                        {fichaCliente.cuenta_contable_cliente
                          ? `Cta: ${fichaCliente.cuenta_contable_cliente}`
                          : "No indicada"}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] space-y-1">
                      <span className="text-[11px] text-[#786E54]">
                        Teléfono
                      </span>
                      <p className="font-medium text-[#292524]">
                        {obtenerTelefono(fichaCliente) || "—"}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] space-y-1">
                      <span className="text-[11px] text-[#786E54]">Email</span>
                      <p className="font-medium text-[#292524]">
                        {fichaCliente.email || "—"}
                      </p>
                    </div>
                    <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] space-y-1">
                      <span className="text-[11px] text-[#786E54]">
                        Observaciones
                      </span>
                      <p className="text-[#292524]">
                        {fichaCliente.observaciones || "Sin observaciones."}
                      </p>
                    </div>
                  </div>
                )}

                {tabFicha === "ventas" && (
                  <div className="p-6 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-center space-y-1">
                    <p className="font-semibold text-[#292524]">
                      Historial de ventas del cliente
                    </p>
                    <p className="text-[#786E54]">
                      Aquí podremos conectar las facturas, presupuestos o
                      albaranes vinculados a {obtenerNombre(fichaCliente)}.
                    </p>
                  </div>
                )}

                {tabFicha === "gastos" && (
                  <div className="p-6 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-center space-y-1">
                    <p className="font-semibold text-[#292524]">
                      Historial de gastos vinculados
                    </p>
                    <p className="text-[#786E54]">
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

      {/* Modal Crear / Editar */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-[#E8E4DA] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#292524]">
                {editandoId ? "Editar cliente" : "Nuevo cliente"}
              </h3>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="text-[#786E54] hover:text-[#292524] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={guardarCliente} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Código</label>
                  <input
                    type="text"
                    value={form.codigo}
                    onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">
                    Razón social *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.razon_social}
                    onChange={(e) =>
                      setForm({ ...form, razon_social: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">CIF / NIF</label>
                  <input
                    type="text"
                    value={form.cif}
                    onChange={(e) => setForm({ ...form, cif: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Cta. contable</label>
                  <input
                    type="text"
                    value={form.cuenta_contable_cliente}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cuenta_contable_cliente: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Teléfono</label>
                  <input
                    type="text"
                    value={form.telefono}
                    onChange={(e) =>
                      setForm({ ...form, telefono: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Email</label>
                  <input
                    type="text"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Población</label>
                  <input
                    type="text"
                    value={form.poblacion}
                    onChange={(e) =>
                      setForm({ ...form, poblacion: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Provincia</label>
                  <input
                    type="text"
                    value={form.provincia}
                    onChange={(e) =>
                      setForm({ ...form, provincia: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  id="activo_chk"
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm({ ...form, activo: e.target.checked })}
                />
                <label htmlFor="activo_chk" className="font-medium">
                  Cliente activo
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F8F0D4]">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2 rounded-xl border border-[#E8E4DA] text-[#292524] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-4 py-2 rounded-xl bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] font-semibold cursor-pointer"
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