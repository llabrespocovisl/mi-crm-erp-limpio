"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Facturación"
      descripcion="Control de facturación, presupuestos y albaranes."
      soloOperarioPermitido={false}
    />
  );
}
