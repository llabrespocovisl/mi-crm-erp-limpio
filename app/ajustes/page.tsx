"use client";

import React, { useEffect, useState } from "react";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import { Settings, Save, CheckCircle2, AlertCircle } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface AjustesEmpresa {
  id?: string;
  razon_social: string;
  nif: string;
  direccion: string;
  telefono: string;
  email: string;
}

export default function AjustesPage() {
  const [registroId, setRegistroId] = useState<string | null>(null);
  const [razonSocial, setRazonSocial] = useState("");
  const [nif, setNif] = useState("");
  const [direccion, setDireccion] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarAjustes() {
      setCargando(true);
      setMensajeEstado(null);

      const { data, error } = await supabase
        .from("ajustes_empresa")
        .select("*")
        .limit(1);

      if (!activo) return;

      if (error) {
        setMensajeEstado({
          tipo: "error",
          texto: `No se pudo cargar la configuración desde Supabase: ${error.message}`,
        });
        setCargando(false);
        return;
      }

      const fila = (data?.[0] ?? null) as AjustesEmpresa | null;
      if (fila) {
        setRegistroId(fila.id ?? null);
        setRazonSocial(fila.razon_social ?? "");
        setNif(fila.nif ?? "");
        setDireccion(fila.direccion ?? "");
        setTelefono(fila.telefono ?? "");
        setEmail(fila.email ?? "");
      }

      setCargando(false);
    }

    cargarAjustes();

    return () => {
      activo = false;
    };
  }, []);

  async function guardarCambios(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensajeEstado(null);

    const payload: AjustesEmpresa = {
      razon_social: razonSocial.trim(),
      nif: nif.trim(),
      direccion: direccion.trim(),
      telefono: telefono.trim(),
      email: email.trim(),
    };

    if (registroId) {
      const { error } = await supabase
        .from("ajustes_empresa")
        .update(payload)
        .eq("id", registroId);

      if (error) {
        setMensajeEstado({
          tipo: "error",
          texto: `Error al guardar los cambios: ${error.message}`,
        });
      } else {
        setMensajeEstado({
          tipo: "exito",
          texto: "Configuración guardada correctamente en Supabase.",
        });
      }
    } else {
      const { data, error } = await supabase
        .from("ajustes_empresa")
        .insert(payload)
        .select("id")
        .single();

      if (error) {
        setMensajeEstado({
          tipo: "error",
          texto: `Error al crear la configuración: ${error.message}`,
        });
      } else {
        if (data?.id) setRegistroId(String(data.id));
        setMensajeEstado({
          tipo: "exito",
          texto: "Configuración creada y guardada correctamente en Supabase.",
        });
      }
    }

    setGuardando(false);
  }

  return (
    <ModuloShell
      titulo="Configuración de empresa"
      descripcion="Datos fiscales, contacto y parámetros generales de la organización en NexusERP."
      soloOperarioPermitido={false}
    >
      <div className="max-w-4xl space-y-5">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)] flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3CC] border border-[#F1DC93] flex items-center justify-center text-[#6E5612] shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#292524]">
              Datos fiscales y generales
            </h3>
            <p className="text-xs text-[#6E6242] mt-0.5">
              Información corporativa sincronizada directamente con Supabase.
            </p>
          </div>
        </div>

        <form
          onSubmit={guardarCambios}
          className="bg-white border border-[#E8E4DA] rounded-2xl p-6 shadow-[0_2px_12px_-4px_rgba(180,145,40,0.08)] space-y-4"
        >
          {cargando ? (
            <div className="py-8 text-center text-xs text-[#786E54]">
              Cargando configuración desde Supabase...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3A2C] mb-1.5">
                    Razón social
                  </label>
                  <input
                    type="text"
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    placeholder="Introduce la razón social"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3A2C] mb-1.5">
                    NIF / CIF
                  </label>
                  <input
                    type="text"
                    value={nif}
                    onChange={(e) => setNif(e.target.value)}
                    placeholder="Introduce el NIF o CIF"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3A2C] mb-1.5">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="Introduce el teléfono de contacto"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3A2C] mb-1.5">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Introduce el correo corporativo"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3F3A2C] mb-1.5">
                  Dirección fiscal
                </label>
                <input
                  type="text"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Introduce la dirección fiscal"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-[#EFE0AC] bg-[#FFFDF7] text-[#292524] placeholder:text-[#A89B72] focus:outline-none focus:ring-2 focus:ring-[#F2D26B] focus:border-[#DEC97B]"
                />
              </div>

              {mensajeEstado && (
                <div
                  className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-medium border ${
                    mensajeEstado.tipo === "exito"
                      ? "bg-emerald-50/90 text-emerald-800 border-emerald-200/80"
                      : "bg-rose-50/90 text-rose-800 border-rose-200/80"
                  }`}
                >
                  {mensajeEstado.tipo === "exito" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{mensajeEstado.texto}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 bg-[#F5E7B2] hover:bg-[#EFE09E] disabled:opacity-60 text-[#292524] border border-[#DEC97B] px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{guardando ? "Guardando..." : "Guardar cambios"}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </ModuloShell>
  );
}
