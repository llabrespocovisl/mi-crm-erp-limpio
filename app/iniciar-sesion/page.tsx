"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ShieldCheck, Lock, Mail, LogIn } from "lucide-react";

const NOMBRE_EMPRESA = "Llabrés Pocoví";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

type RolDestino = "admin" | "jefe" | "operario";

function normalizarRol(valorRol: string | null | undefined): RolDestino {
  const limpio = (valorRol || "").trim().toLowerCase();
  if (limpio === "jefe") return "jefe";
  if (limpio === "operario" || limpio === "empleado") return "operario";
  return "admin";
}

export default function IniciarSesionPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setEmail("");
    setPassword("");
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;

    setErrorMsg(null);

    if (!supabase) {
      setErrorMsg("Faltan las variables de entorno de Supabase.");
      return;
    }

    const correoLimpio = email.trim().toLowerCase();
    if (!correoLimpio || !password) {
      setErrorMsg("Introduce tu correo y contraseña.");
      return;
    }

    setEnviando(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: correoLimpio,
        password,
      });

      if (error || !data.user) {
        setErrorMsg(
          error?.message || "No se pudo iniciar sesión. Revisa tus credenciales."
        );
        setEnviando(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("rol")
        .eq("id", data.user.id)
        .single();

      const rol = normalizarRol(
        profile?.rol || (data.user.user_metadata?.rol as string | undefined)
      );

      setEmail("");
      setPassword("");

      if (rol === "operario") {
        router.push("/portal-empleado");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setErrorMsg("Error inesperado al conectar con Supabase.");
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#27272A] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E8E4DA] rounded-2xl p-6 sm:p-8 shadow-[0_4px_20px_-6px_rgba(39,39,42,0.08)] space-y-6">
        <div className="flex flex-col items-center text-center space-y-1.5">
          <img
            src="/LOGO.png"
            alt={NOMBRE_EMPRESA}
            className="w-12 h-12 rounded-xl object-contain bg-[#FCF9EE] border border-[#E8E4DA] p-1 mb-1"
          />
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-[#27272A]">
            {NOMBRE_EMPRESA}
          </h1>
          <p className="text-xs text-[#686870] pt-0.5">
            Acceso con cuenta de operario, jefe o administrador
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-medium text-[#27272A]"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                name="correo_acceso"
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Introduce tu correo electrónico"
                className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#F8F7F4] border border-[#E8E4DA] text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-medium text-[#27272A]"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                name="clave_acceso"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Introduce tu contraseña"
                className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#F8F7F4] border border-[#E8E4DA] text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl text-xs text-rose-800 bg-rose-50/90 border border-rose-200/80">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{enviando ? "Entrando..." : "Iniciar sesión"}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-center gap-1.5 text-[11px] text-[#7A7A82]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#7D6A2A]" />
          <span>{NOMBRE_EMPRESA} · Control de acceso</span>
        </div>
      </div>
    </div>
  );
}