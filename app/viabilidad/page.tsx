"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Viabilidad"
      descripcion="Estudios y viabilidad de proyectos y obras."
      soloOperarioPermitido={false}
    />
  );
}
