"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Clientes"
      descripcion="Gestión y ficha de clientes."
      soloOperarioPermitido={false}
    />
  );
}
