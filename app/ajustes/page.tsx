"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Ajustes"
      descripcion="Configuración general y usuarios del sistema."
      soloOperarioPermitido={false}
    />
  );
}
