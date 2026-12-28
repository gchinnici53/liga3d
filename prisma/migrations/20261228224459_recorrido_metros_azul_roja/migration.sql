/*
  Warnings:

  - You are about to drop the column `metros` on the `RecorridoEstacion` table. All the data in the column will be lost.
  - Added the required column `metrosAzul` to the `RecorridoEstacion` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RecorridoEstacion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "recorridoId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "dianaId" INTEGER NOT NULL,
    "zonaVital" INTEGER NOT NULL,
    "cantidadUsada" INTEGER NOT NULL DEFAULT 1,
    "metrosAzul" REAL NOT NULL,
    "metrosRoja" REAL,
    CONSTRAINT "RecorridoEstacion_recorridoId_fkey" FOREIGN KEY ("recorridoId") REFERENCES "Recorrido" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RecorridoEstacion_dianaId_fkey" FOREIGN KEY ("dianaId") REFERENCES "Diana" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_RecorridoEstacion" ("cantidadUsada", "dianaId", "id", "numero", "recorridoId", "zonaVital", "metrosAzul") SELECT "cantidadUsada", "dianaId", "id", "numero", "recorridoId", "zonaVital", "metros" FROM "RecorridoEstacion";
DROP TABLE "RecorridoEstacion";
ALTER TABLE "new_RecorridoEstacion" RENAME TO "RecorridoEstacion";
CREATE UNIQUE INDEX "RecorridoEstacion_recorridoId_numero_key" ON "RecorridoEstacion"("recorridoId", "numero");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
