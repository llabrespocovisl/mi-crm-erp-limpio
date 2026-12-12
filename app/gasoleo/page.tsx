"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Fuel, Plus, Search, Calendar, Droplets } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Deposito {
  id: string;
  codigo: string;
  nombre: string;
  tipo_gasoleo: string;
  capacidad_litros: number;
  saldo_litros: number;
  precio_litro_actual: number;
}

interface Equipo {
  id: string;
  codigo_o_matricula: string;
  nombre: string;
  categoria: string;
  tipo_gasoleo: string;
}

interface Repostaje {
  id: string;
  deposito_id: string;
  fecha: string;
  matricula_o_equipo: string;
  operario_nombre: string | null;
  obra_nombre: string | null;
  litros: number;
  precio_litro: number;
  importe_total: number;
  notas: string | null;
}

function formatearFecha(raw: string | null | undefined): string {
  if (!raw) return "";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("es-ES");
  }
  return String(raw);
}

function formatearLitros(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} L`;
}

function formatearCoste(valor: number | null | undefined): string {
  const num = Number(valor ?? 0);
  return `${num.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function estiloTipoGasoleo(tipo: string | null | undefined) {
  const texto = (tipo || "").toLowerCase();
  if (texto.includes("b") || texto.includes("bonificado")) {
    return "bg-sky-50/90 text-sky-800 border-sky-200/80";
  }
  return "bg-amber-100/80 text-amber-900 border-amber-300/80";
}

export default function GasoleoPage() {
  const [depositos, setDepositos] = useState<Deposito[]>([]);
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [repostajes, setRepostajes] = useState<Repostaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [panelActivo, setPanelActivo] = useState<"ninguno" | "repostaje" | "carga">("ninguno");

  // Formulario repostaje
  const [repDepositoId, setRepDepositoId] = useState("");
  const [repFecha, setRepFecha] = useState("");
  const [repMatricula, setRepMatricula] = useState("");
  const [repOperario, setRepOperario] = useState("");
  const [repObra, setRepObra] = useState("");
  const [repLitros, setRepLitros] = useState("");
  const [repPrecioLitro, setRepPrecioLitro] = useState("1.53300");
  const [repNotas, setRepNotas] = useState("");

  // Formulario carga depósito
  const [cargaDepositoId, setCargaDepositoId] = useState("");
  const [cargaFecha, setCargaFecha] = useState("");
  const [cargaLitros, setCargaLitros] = useState("4000");
  const [cargaPrecioLitro, setCargaPrecioLitro] = useState("1.53300");
  const [cargaNotas, setCargaNotas] = useState("");

  async function cargarDatos() {
    setCargando(true);
    setErrorCarga(null);

    try {
      const [{ data: deps, error: errDeps }, { data: eqs }, { data: reps, error: errReps }] =
        await Promise.all([
          supabase.from("depositos_gasoil").select("*").order("codigo"),
          supabase.from("equipos").select("*").eq("activo", true).order("codigo_o_matricula"),
          supabase
            .from("repostajes_gasoil")
            .select("*")
            .order("fecha", { ascending: false })
            .order("creado_en", { ascending: false })
            .limit(100),
        ]);

      if (errDeps) throw errDeps;
      if (errReps) throw errReps;

      const listaDeps = (deps ?? []) as Deposito[];
      setDepositos(listaDeps);
      setEquipos((eqs ?? []) as Equipo[]);
      setRepostajes((reps ?? []) as Repostaje[]);

      if (listaDeps.length > 0) {
        const depA = listaDeps.find((d) => d.codigo === "GASOLEO_A") || listaDeps[0];
        setCargaDepositoId((prev) => prev || depA.id);
        setRepDepositoId((prev) => {
          const elegido = prev || depA.id;
          const actual = listaDeps.find((d) => d.id === elegido);
          if (actual) {
            setRepPrecioLitro(String(actual.precio_litro_actual || "1.53300"));
          }
          return elegido;
        });
      }
    } catch (err: any) {
      setErrorCarga(err?.message || "Error cargando datos de gasóleo");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, "0");
    const dd = String(hoy.getDate()).padStart(2, "0");
    const fechaHoy = `${yyyy}-${mm}-${dd}`;
    setRepFecha((prev) => prev || fechaHoy);
    setCargaFecha((prev) => prev || fechaHoy);

    cargarDatos();
  }, []);

  function onCambiarDepositoRep(nuevoId: string) {
    setRepDepositoId(nuevoId);
    const dep = depositos.find((d) => d.id === nuevoId);
    if (dep) {
      setRepPrecioLitro(String(dep.precio_litro_actual || 0));
    }
  }

  async function guardarRepostaje(e: React.FormEvent) {
    e.preventDefault();
    const litrosNum = Number(repLitros);
    const precioNum = Number(repPrecioLitro);
    if (!repDepositoId || !repMatricula.trim() || litrosNum <= 0) return;

    const eqMatch = equipos.find(
      (eq) => eq.codigo_o_matricula.toUpperCase() === repMatricula.trim().toUpperCase()
    );

    setGuardando(true);
    setAviso(null);
    try {
      const { error } = await supabase.from("repostajes_gasoil").insert({
        deposito_id: repDepositoId,
        fecha: repFecha,
        equipo_id: eqMatch ? eqMatch.id : null,
        matricula_o_equipo: repMatricula.trim().toUpperCase(),
        operario_nombre: repOperario.trim() || null,
        obra_nombre: repObra.trim() || null,
        litros: litrosNum,
        precio_litro: Number.isFinite(precioNum) ? precioNum : 0,
        notas: repNotas.trim() || null,
      });
      if (error) throw error;

      setRepLitros("");
      setRepObra("");
      setRepNotas("");
      setPanelActivo("ninguno");
      setAviso("Repostaje guardado y descontado del depósito.");
      await cargarDatos();
    } catch (err: any) {
      setErrorCarga(err?.message || "No se pudo guardar el repostaje.");
    } finally {
      setGuardando(false);
    }
  }

  async function guardarCarga(e: React.FormEvent) {
    e.preventDefault();
    const litrosNum = Number(cargaLitros);
    const precioNum = Number(cargaPrecioLitro);
    if (!cargaDepositoId || litrosNum <= 0 || precioNum < 0) return;

    setGuardando(true);
    setAviso(null);
    try {
      const { error } = await supabase.from("cargas_gasoil").insert({
        deposito_id: cargaDepositoId,
        fecha: cargaFecha,
        litros: litrosNum,
        precio_litro: precioNum,
        notas: cargaNotas.trim() || null,
      });
      if (error) throw error;

      setCargaNotas("");
      setPanelActivo("ninguno");
      setAviso("Carga registrada y saldo del depósito actualizado.");
      await cargarDatos();
    } catch (err: any) {
      setErrorCarga(err?.message || "No se pudo registrar la carga.");
    } finally {
      setGuardando(false);
    }
  }

  const repostajesFiltrados = repostajes.filter((rep) => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return true;
    const mat = (rep.matricula_o_equipo || "").toLowerCase();
    const op = (rep.operario_nombre || "").toLowerCase();
    const obra = (rep.obra_nombre || "").toLowerCase();
    return mat.includes(texto) || op.includes(texto) || obra.includes(texto);
  });

  const mapaDepositos = new Map<string, Deposito>();
  depositos.forEach((d) => mapaDepositos.set(d.id, d));

  return (
    <ModuloShell
      titulo="Gasóleo y consumos"
      descripcion="Control de depósitos A y B, cargas, repostajes por matrícula y prorrateo por horas."
      soloOperarioPermitido={false}
    >
      <div className="space-y-5">
        {aviso && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-900">
            {aviso}
          </div>
        )}

        {/* Depósitos Gasóleo A y B */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {depositos.map((dep) => {
            const pct =
              dep.capacidad_litros > 0
                ? Math.max(0, Math.min(100, (Number(dep.saldo_litros) / Number(dep.capacidad_litros)) * 100))
                : 0;
            return (
              <div
                key={dep.id}
                className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-[#8C6D1F]" />
                    <span className="text-sm font-bold text-[#292524]">{dep.nombre}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${estiloTipoGasoleo(
                      dep.tipo_gasoleo
                    )}`}
                  >
                    Gasóleo {dep.tipo_gasoleo} · {Number(dep.precio_litro_actual).toFixed(5)} €/L
                  </span>
                </div>

                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-base font-bold text-[#292524]">
                    {formatearLitros(dep.saldo_litros)}
                  </span>
                  <span className="text-[#6E6242]">
                    Capacidad: {formatearLitros(dep.capacidad_litros)} ({pct.toFixed(1)}%)
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5EED8]">
                  <div
                    className="h-full rounded-full bg-[#D4AF37] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Barra de acciones y búsqueda */}
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#6E6242]">
              <Fuel className="w-4 h-4 text-[#8C6D1F]" />
              <span>Control de depósitos, cargas y repostajes de vehículos y maquinaria</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPanelActivo(panelActivo === "carga" ? "ninguno" : "carga")}
                className="inline-flex items-center justify-center gap-1.5 bg-[#FFFDF7] hover:bg-[#FCF6DF] text-[#292524] border border-[#DEC97B] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <Droplets className="w-3.5 h-3.5 text-[#8C6D1F]" />
                Cargar depósito
              </button>

              <button
                type="button"
                onClick={() => setPanelActivo(panelActivo === "repostaje" ? "ninguno" : "repostaje")}
                className="inline-flex items-center justify-center gap-1.5 bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Registrar repostaje
              </button>
            </div>
          </div>

          {panelActivo === "carga" && (
            <form
              onSubmit={guardarCarga}
              className="border-t border-[#F1E8CA] pt-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
            >
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Depósito</label>
                <select
                  value={cargaDepositoId}
                  onChange={(e) => setCargaDepositoId(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                >
                  {depositos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Fecha</label>
                <input
                  type="date"
                  value={cargaFecha}
                  onChange={(e) => setCargaFecha(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Litros</label>
                <input
                  type="number"
                  step="0.01"
                  value={cargaLitros}
                  onChange={(e) => setCargaLitros(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Precio / Litro (€)</label>
                <input
                  type="number"
                  step="0.00001"
                  value={cargaPrecioLitro}
                  onChange={(e) => setCargaPrecioLitro(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={guardando}
                className="w-full rounded-xl bg-[#292524] hover:bg-[#3F3A2C] text-white font-semibold px-4 py-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {guardando ? "Guardando..." : "Guardar carga"}
              </button>
            </form>
          )}

          {panelActivo === "repostaje" && (
            <form
              onSubmit={guardarRepostaje}
              className="border-t border-[#F1E8CA] pt-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end text-xs"
            >
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Depósito</label>
                <select
                  value={repDepositoId}
                  onChange={(e) => onCambiarDepositoRep(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                >
                  {depositos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Fecha</label>
                <input
                  type="date"
                  value={repFecha}
                  onChange={(e) => setRepFecha(e.target.value)}
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Matrícula / Equipo</label>
                <input
                  list="equipos-gasoil"
                  type="text"
                  value={repMatricula}
                  onChange={(e) => setRepMatricula(e.target.value)}
                  placeholder="3955MVC / 9789JMP"
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524] uppercase"
                  required
                />
                <datalist id="equipos-gasoil">
                  {equipos.map((eq) => (
                    <option key={eq.id} value={eq.codigo_o_matricula}>
                      {eq.nombre}
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Litros</label>
                <input
                  type="number"
                  step="0.01"
                  value={repLitros}
                  onChange={(e) => setRepLitros(e.target.value)}
                  placeholder="148"
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3F3A2C] mb-1">Obra (opcional)</label>
                <input
                  type="text"
                  value={repObra}
                  onChange={(e) => setRepObra(e.target.value)}
                  placeholder="Vacío = prorratea"
                  className="w-full rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] px-3 py-2 text-[#292524]"
                />
              </div>
              <button
                type="submit"
                disabled={guardando}
                className="w-full rounded-xl bg-[#F5E7B2] hover:bg-[#EFE09E] text-[#292524] border border-[#DEC97B] font-semibold px-4 py-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {guardando ? "Guardando..." : "Guardar repostaje"}
              </button>
            </form>
          )}

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#9A8B5A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por matrícula, operario u obra..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#EFE0AC] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
            />
          </div>
        </div>

        {/* Listado de repostajes */}
        <div className="bg-white border border-[#E8E4DA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)]">
          {cargando ? (
            <div className="p-10 text-center text-xs text-[#786E54]">
              Cargando repostajes desde Supabase...
            </div>
          ) : errorCarga ? (
            <div className="p-10 text-center text-xs text-rose-700 bg-rose-50/40">
              {errorCarga}
            </div>
          ) : repostajesFiltrados.length === 0 ? (
            <div className="p-12 text-center space-y-1">
              <p className="text-xs font-semibold text-[#3F3A2C]">
                No hay repostajes registrados o que coincidan con la búsqueda
              </p>
              <p className="text-xs text-[#85795B]">
                Pulsa «Registrar repostaje» para añadir el primero.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F8F0D4]">
              {repostajesFiltrados.map((rep) => {
                const depInfo = mapaDepositos.get(rep.deposito_id);
                const tipoLabel = depInfo ? `Gasóleo ${depInfo.tipo_gasoleo}` : "Gasóleo";
                const fechaTexto = formatearFecha(rep.fecha);

                return (
                  <div
                    key={rep.id}
                    className="p-4 md:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs hover:bg-[#FFFDF5] transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#292524] text-sm">
                        {rep.matricula_o_equipo}
                        {rep.operario_nombre ? ` · ${rep.operario_nombre}` : ""}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6242]">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium ${estiloTipoGasoleo(
                            depInfo?.tipo_gasoleo
                          )}`}
                        >
                          <Fuel className="w-3 h-3" />
                          {tipoLabel}
                        </span>

                        {fechaTexto && (
                          <span className="inline-flex items-center gap-1 text-[#786E54]">
                            <Calendar className="w-3 h-3 text-[#9A8B5A]" />
                            {fechaTexto}
                          </span>
                        )}

                        <span className="text-[#6E6242]">
                          {rep.obra_nombre ? `Obra: ${rep.obra_nombre}` : "Prorrateo por horas del día"}
                        </span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#FCF8E8] border border-[#F1DC93] font-semibold text-[#292524] text-xs">
                        {formatearLitros(rep.litros)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50/90 text-emerald-800 border border-emerald-200/80 font-semibold text-xs">
                        {formatearCoste(rep.importe_total)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ModuloShell>
  );
}