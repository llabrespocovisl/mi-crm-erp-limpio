"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Gastos"
      descripcion="Control de gastos y proveedores."
      soloOperarioPermitido={false}
    />
  );
}
