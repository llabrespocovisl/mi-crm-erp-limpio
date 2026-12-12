"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Vacaciones"
      descripcion="Consulta y planificación de vacaciones."
      soloOperarioPermitido={true}
    />
  );
}
