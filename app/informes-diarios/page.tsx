"use client";

import ModuloShell from "../components/ModuloShell";

export default function PaginaSeccion() {
  return (
    <ModuloShell
      titulo="Informes diarios"
      descripcion="Registro y consulta de informes diarios de trabajo."
      soloOperarioPermitido={true}
    />
  );
}
