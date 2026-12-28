"use client";

import { useState } from "react";

export type FilaRecorridoPDF = {
  numero: number;
  dianaNombre: string;
  zonaNombre: string;
  metrosAzul: string;
  metrosRoja: string;
};

type TorneoInfo = {
  nombre: string;
  fecha: string;
  lugar: string | null;
  temporada: string;
};

type Props = {
  filas: FilaRecorridoPDF[];
  torneo: TorneoInfo;
};

async function cargarImagenBase64(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export default function ExportarRecorridoPDFButton({ filas, torneo }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  async function exportar() {
    setLoading(true);
    setError(null);
    try {
      const { jsPDF }              = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "portrait", format: "a4" });
      const W   = doc.internal.pageSize.getWidth();

      const logoData = await cargarImagenBase64("/img/Liga3dLOGOALTA.png");
      if (logoData) {
        doc.addImage(logoData, "PNG", 14, 8, 20, 20);
      }

      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text("Recorrido", W / 2, 16, { align: "center" });

      doc.setFontSize(12);
      doc.text(torneo.nombre, W / 2, 24, { align: "center" });

      const fecha = new Date(torneo.fecha).toLocaleDateString("es-AR", {
        day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
      });
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 100, 100);
      doc.text(fecha + (torneo.lugar ? ` — ${torneo.lugar}` : ""), W / 2, 30, { align: "center" });
      doc.text(torneo.temporada, W / 2, 35, { align: "center" });
      doc.setTextColor(0, 0, 0);

      autoTable(doc, {
        head: [["Puesto", "Diana", "Zona vital", "Distancia azul (m)", "Distancia roja (m)"]],
        body: filas.map((f) => [f.numero, f.dianaNombre, f.zonaNombre, f.metrosAzul, f.metrosRoja]),
        startY: 42,
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: {
          fillColor: [31, 78, 160],
          textColor: 255,
          fontStyle: "bold",
          halign: "center",
        },
        columnStyles: {
          0: { cellWidth: 20, halign: "center" },
          1: { cellWidth: 45 },
          2: { cellWidth: 45 },
          3: { cellWidth: 35, halign: "center", textColor: [40, 100, 190], fontStyle: "bold" },
          4: { cellWidth: 35, halign: "center", textColor: [200, 60, 60], fontStyle: "bold" },
        },
        margin: { left: 14, right: 14 },
      });

      const filename = `recorrido-${torneo.nombre.replace(/[^a-zA-Z0-9]/g, "-")}.pdf`;
      doc.save(filename);
    } catch (err) {
      console.error("Error generando PDF:", err);
      setError("No se pudo generar el PDF.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={exportar}
        disabled={loading || filas.length === 0}
        className="shrink-0 bg-slate-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-700 disabled:opacity-50 transition-colors"
      >
        {loading ? "Generando PDF..." : "⬇ Exportar PDF"}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
