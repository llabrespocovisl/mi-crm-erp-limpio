"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ShieldCheck, Lock, Mail, LogIn, KeyRound } from "lucide-react";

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
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [modoInvitacion, setModoInvitacion] = useState(false);
  const [emailInvitado, setEmailInvitado] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  async function redirigirSegunRol(userId: string, metadataRol?: string) {
    if (!supabase) return;
    const { data: profile } = await supabase
      .from("profiles")
      .select("rol")
      .eq("id", userId)
      .single();

    const rol = normalizarRol(profile?.rol || metadataRol);

    if (rol === "operario") {
      router.push("/portal-empleado");
    } else {
      router.push("/");
    }
    router.refresh();
  }

  useEffect(() => {
    setEmail("");
    setPassword("");

    if (!supabase || typeof window === "undefined") return;

    const hash = window.location.hash || "";
    if (hash.includes("type=invite") || hash.includes("type=recovery")) {
      setModoInvitacion(true);
    }
    if (hash.includes("error_description=")) {
      setErrorMsg(
        "El enlace de invitación ha caducado o ya se ha utilizado. Pide uno nuevo."
      );
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user?.email) {
        setEmailInvitado(data.session.user.email);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user?.email) {
        setEmailInvitado(session.user.email);
      }
      const currentHash = window.location.hash || "";
      if (
        event === "PASSWORD_RECOVERY" ||
        currentHash.includes("type=invite") ||
        currentHash.includes("type=recovery")
      ) {
        setModoInvitacion(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;

    setErrorMsg(null);
    setOkMsg(null);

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

      setEmail("");
      setPassword("");

      await redirigirSegunRol(
        data.user.id,
        data.user.user_metadata?.rol as string | undefined
      );
    } catch {
      setErrorMsg("Error inesperado al conectar con Supabase.");
      setEnviando(false);
    }
  }

  async function handleGuardarPasswordInvitacion(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    if (enviando) return;

    setErrorMsg(null);
    setOkMsg(null);

    if (!supabase) {
      setErrorMsg("Faltan las variables de entorno de Supabase.");
      return;
    }

    if (nuevaPassword.length < 6) {
      setErrorMsg("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (nuevaPassword !== confirmarPassword) {
      setErrorMsg("Las contraseñas no coinciden.");
      return;
    }

    setEnviando(true);

    try {
      const { data, error } = await supabase.auth.updateUser({
        password: nuevaPassword,
      });

      if (error || !data.user) {
        setErrorMsg(
          error?.message ||
            "No se pudo activar la contraseña. El enlace puede haber caducado."
        );
        setEnviando(false);
        return;
      }

      setOkMsg("Contraseña guardada. Redirigiendo a tu panel...");
      setNuevaPassword("");
      setConfirmarPassword("");

      await redirigirSegunRol(
        data.user.id,
        data.user.user_metadata?.rol as string | undefined
      );
    } catch {
      setErrorMsg("Error inesperado al guardar la contraseña.");
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#27272A] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-xl p-6 sm:p-8 shadow-[0_4px_20px_-6px_rgba(39,39,42,0.08)] space-y-6">
        <div className="flex flex-col items-center text-center space-y-1.5">
          <img
            src="/LOGO.png"
            alt={NOMBRE_EMPRESA}
            className="w-12 h-12 rounded-xl object-contain bg-[#FCF9EE] border border-stone-200 p-1 mb-1"
          />
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-[#27272A]">
            {NOMBRE_EMPRESA}
          </h1>
          <p className="text-xs text-[#686870] pt-0.5">
            {modoInvitacion
              ? "Activación de cuenta · Crea tu contraseña de acceso"
              : "Acceso con cuenta de operario, jefe o administrador"}
          </p>
        </div>

        {modoInvitacion ? (
          <form
            onSubmit={handleGuardarPasswordInvitacion}
            className="space-y-4"
            autoComplete="off"
          >
            {emailInvitado && (
              <div className="px-3.5 py-2 rounded-xl text-xs bg-[#FCF9EE] border border-stone-200 text-[#27272A]">
                Cuenta: <strong>{emailInvitado}</strong>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="nueva_password"
                className="block text-xs font-medium text-[#27272A]"
              >
                Nueva contraseña
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="nueva_password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={nuevaPassword}
                  onChange={(e) => setNuevaPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#F8F7F4] border border-stone-200 text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirmar_password"
                className="block text-xs font-medium text-[#27272A]"
              >
                Repetir contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="confirmar_password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  placeholder="Repite tu contraseña"
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#F8F7F4] border border-stone-200 text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-xl text-xs text-rose-800 bg-rose-50/90 border border-rose-200/80">
                {errorMsg}
              </div>
            )}

            {okMsg && (
              <div className="px-3.5 py-2.5 rounded-xl text-xs text-emerald-800 bg-emerald-50/90 border border-emerald-200/80">
                {okMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#27272A] hover:bg-zinc-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {enviando ? "Guardando..." : "Guardar contraseña y entrar"}
              </span>
            </button>
          </form>
        ) : (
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
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#F8F7F4] border border-stone-200 text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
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
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-[#F8F7F4] border border-stone-200 text-[#27272A] placeholder:text-[#8A8A93] focus:outline-none focus:ring-2 focus:ring-[#E5D6A3]"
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
        )}

        <div className="pt-3 border-t border-[#EFECE4] flex items-center justify-center gap-1.5 text-[11px] text-[#7A7A82]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#7D6A2A]" />
          <span>{NOMBRE_EMPRESA} · Control de acceso</span>
        </div>
      </div>
    </div>
  );
}

