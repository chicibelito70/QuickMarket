import type { jsPDF } from 'jspdf';

/** jspdf-autotable guarda en el documento la posición final de la última tabla. */
type DocWithLastTable = jsPDF & { lastAutoTable?: { finalY?: number } };

/** Devuelve la coordenada Y donde terminó la última tabla, o `fallback` si no hay. */
export const getLastTableY = (doc: jsPDF, fallback: number): number =>
  (doc as DocWithLastTable).lastAutoTable?.finalY ?? fallback;
