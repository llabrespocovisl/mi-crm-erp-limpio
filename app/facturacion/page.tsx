"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ModuloShell from "../components/ModuloShell";
import { createClient } from "@supabase/supabase-js";
import {
  FileText,
  FileSpreadsheet,
  ClipboardCheck,
  ArrowUpRight,
  Euro,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function FacturacionHomePage() {
  const [cargando, setCargando] = useState(true);
  const [totalFacturas, setTotalFacturas] = useState<number>(0);
  const [totalPresupuestos, setTotalPresupuestos] = useState<number>(0);
  const [totalAlbaranes, setTotalAlbaranes] = useState<number>(0);
  const [importeFacturado, setImporteFacturado] = useState<number>(0);

  useEffect(() => {
    let activo = true;

    async function cargarResumenFacturacion() {
      setCargando(true);

      const [facRes, presRes, albRes] = await Promise.allSettled([
        supabase.from("facturacion").select("*").limit(200),
        supabase.from("presupuestos").select("*").limit(200),
        supabase.from("albaranes").select("id").limit(200),
      ]);

      if (!activo) return;

      if (facRes.status === "fulfilled" && !facRes.value.error) {
        const rows = (facRes.value.data ?? []) as Record<string, unknown>[];
        setTotalFacturas(rows.length);
        const suma = rows.reduce((acc, item) => {
          const raw = item.total ?? item.importe ?? item.monto ?? 0;
          const num = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
          return acc + (Number.isFinite(num) ? num : 0);
        }, 0);
        setImporteFacturado(suma);
      } else {
        setTotalFacturas(0);
        setImporteFacturado(0);
      }

      if (presRes.status === "fulfilled" && !presRes.value.error) {
        setTotalPresupuestos((presRes.value.data ?? []).length);
      } else {
        setTotalPresupuestos(0);
      }

      if (albRes.status === "fulfilled" && !albRes.value.error) {
        setTotalAlbaranes((albRes.value.data ?? []).length);
      } else {
        setTotalAlbaranes(0);
      }

      setCargando(false);
    }

    cargarResumenFacturacion();

    return () => {
      activo = false;
    };
  }, []);

  const apartados = [
    {
      titulo: "Facturas",
      descripcion: "Emisión, control de cobros, importes y estados de facturas.",
      href: "/facturacion/facturas",
      contador: cargando ? "—" : `${totalFacturas} registros`,
      icono: FileText,
      badgeClass: "bg-amber-100/80 text-amber-900 border-amber-300/80",
    },
    {
      titulo: "Presupuestos",
      descripcion: "Ofertas, valoraciones de obra o transporte y seguimiento comercial.",
      href: "/facturacion/presupuestos",
      contador: cargando ? "—" : `${totalPresupuestos} registros`,
      icono: FileSpreadsheet,
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    },
    {
      titulo: "Albaranes",
      descripcion: "Justificantes de entrega, viajes, materiales y pesajes vinculados.",
      href: "/facturacion/albaranes",
      contador: cargando ? "—" : `${totalAlbaranes} registros`,
      icono: ClipboardCheck,
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
  ];

  return (
    <ModuloShell
      titulo="Facturación"
      descripcion="Gestión centralizada de facturas, presupuestos y albaranes de facturación."
      soloOperarioPermitido={false}
    >
      <div className="space-y-6">
        <div className="bg-white/95 border border-[#E8E4DA] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3CC] border border-[#F1DC93] flex items-center justify-center text-[#6E5612] shrink-0">
              <Euro className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#292524]">
                Volumen facturado registrado
              </h3>
              <p className="text-xs text-[#6E6242] mt-0.5">
                Accede a cada apartado para consultar o gestionar sus documentos.
              </p>
            </div>
          </div>

          <div className="px-4 py-2 rounded-xl bg-[#FCF8E8] border border-[#EBD282] text-right">
            <span className="block text-xs uppercase tracking-wider text-[#786E54] font-semibold">
              Total acumulado
            </span>
            <span className="text-base font-bold text-[#292524]">
              {cargando
                ? "—"
                : `${importeFacturado.toLocaleString("es-ES", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} €`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {apartados.map((item) => {
            const Icono = item.icono;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="bg-white border border-[#E8E4DA] hover:border-[#E3BE49] rounded-2xl p-6 flex flex-col justify-between gap-4 transition shadow-[0_2px_10px_-4px_rgba(180,145,40,0.08)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`p-2.5 rounded-xl border ${item.badgeClass}`}
                    >
                      <Icono className="w-4 h-4" />
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FFFDF7] border border-[#EFE0AC] text-[#5C533D]">
                      {item.contador}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-[#292524]">
                      {item.titulo}
                    </h4>
                    <p className="text-xs text-[#6E6242] mt-1">
                      {item.descripcion}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#F8F0D4] flex items-center justify-between text-xs font-semibold text-[#6E5612]">
                  <span>Abrir apartado</span>
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </ModuloShell>
  );
}
