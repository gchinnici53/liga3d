import { prisma } from "@/lib/prisma";
import AgregarBloqueadoForm from "./AgregarBloqueadoForm";
import EliminarBloqueadoButton from "./EliminarBloqueadoButton";

export default async function BloqueadosPage() {
  const bloqueados = await prisma.arqueroBloqueado.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="text-2xl font-bold text-slate-800 mb-1">Arqueros bloqueados</h1>
      <p className="text-slate-500 text-sm mb-6">
        Personas que no pueden completar la inscripción pública a un torneo (se valida por DNI o email).
        No afecta la carga manual de inscriptos desde el admin.
      </p>

      <AgregarBloqueadoForm />

      {bloqueados.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 text-sm">
          No hay nadie bloqueado.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">DNI</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Email</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Motivo</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bloqueados.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-700 font-mono text-xs">{b.dni ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-700">{b.email ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{b.motivo ?? "—"}</td>
                  <td className="px-2 py-3 text-center">
                    <EliminarBloqueadoButton id={b.id} etiqueta={b.dni ?? b.email ?? "esta persona"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
