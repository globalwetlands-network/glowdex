/**
 * A stand-in for jsPDF and jspdf-autotable that records what a summary
 * renderer draws, so tests can assert on (and snapshot) every string in the
 * PDF without a canvas. Use with:
 *
 *   vi.mock('jspdf', async () => (await import('./__fixtures__/pdfRecorder')).jspdfModule);
 *   vi.mock('jspdf-autotable', async () => (await import('./__fixtures__/pdfRecorder')).autoTableModule);
 *
 * and read `pdfRecording` (reset it in `beforeEach` with `resetPdfRecording`).
 */

export type PdfEntry =
  | { kind: 'text'; text: string; font: string }
  | { kind: 'table'; head: string[][]; body: string[][] }
  | { kind: 'page' }
  | { kind: 'save'; filename: string };

export const pdfRecording: { entries: PdfEntry[] } = { entries: [] };

export function resetPdfRecording(): void {
  pdfRecording.entries = [];
}

/** Every string a user can read in the recorded PDF, in drawing order. */
export function recordedStrings(): string[] {
  return pdfRecording.entries.flatMap((e) => {
    if (e.kind === 'text') return [e.text];
    if (e.kind === 'table') return [...e.head.flat(), ...e.body.flat()];
    return [];
  });
}

class FakeJsPDF {
  internal = {
    pageSize: { getWidth: () => 595, getHeight: () => 842 },
  };
  lastAutoTable?: { finalY: number };
  private font = 'helvetica/normal';

  setFont(family: string, style = 'normal') {
    this.font = `${family}/${style}`;
  }
  setFontSize() {}
  setTextColor() {}
  addPage() {
    pdfRecording.entries.push({ kind: 'page' });
  }
  // One line per string keeps recordings readable and stable.
  splitTextToSize(text: string) {
    return [text];
  }
  getTextWidth(text: string) {
    return text.length * 5;
  }
  text(text: string | string[]) {
    for (const t of Array.isArray(text) ? text : [text]) {
      pdfRecording.entries.push({ kind: 'text', text: t, font: this.font });
    }
  }
  save(filename: string) {
    pdfRecording.entries.push({ kind: 'save', filename });
  }
}

export const jspdfModule = { jsPDF: FakeJsPDF };

export const autoTableModule = {
  default: (
    doc: FakeJsPDF,
    opts: { startY?: number; head: string[][]; body: string[][] },
  ) => {
    pdfRecording.entries.push({
      kind: 'table',
      head: opts.head,
      body: opts.body,
    });
    doc.lastAutoTable = { finalY: (opts.startY ?? 0) + 20 * opts.body.length };
  },
};
