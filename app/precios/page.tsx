"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Precios"
      descripcion="Tarifas, catálogos y precios."
      soloOperarioPermitido={false}
    />
  );
}

