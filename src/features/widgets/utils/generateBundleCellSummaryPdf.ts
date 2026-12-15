import type { jsPDF as JsPDF } from 'jspdf';

import type { BundleCellSummary } from './buildBundleCellSummary';
import { sanitizePdfText } from './generateCellSummaryPdf';

// Same look as the legacy summary (`generateCellSummaryPdf.ts`), which stays
// untouched: old and new model never share a rendering path (GLO-249).
const BRAND_GREEN: [number, number, number] = [10, 92, 71]; // glowdex-green
const MUTED: [number, number, number] = [110, 110, 110];
const MARGIN = 48;
const LINE = 14;

/** Shown in a table cell that has no value, units or percentile. */
const EMPTY = '—';

const SUPERSCRIPT: Record<string, string> = {
  '⁻': '-',
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
};

/**
 * `sanitizePdfText`, plus superscripts in units: jsPDF's standard fonts have
 * ¹ ² ³ but no superscript minus or ⁰ ⁴–⁹, so "year⁻¹" would print as a
 * stray glyph. Such a run becomes caret notation ("year^-1"); a run the
 * fonts can draw (e.g. "km²") is kept.
 */
export function sanitizeBundlePdfText(text: string): string {
  return sanitizePdfText(text).replace(/[⁻⁰¹²³⁴-⁹]+/g, (run) =>
    /^[¹²³]+$/.test(run)
      ? run
      : `^${[...run].map((c) => SUPERSCRIPT[c]).join('')}`,
  );
}

/** Height of a group's heading, table header and first row, kept together. */
const GROUP_START_HEIGHT = LINE * 5;

/**
 * Renders a bundle summary to a PDF document without saving it, so tests
 * and scripts can read its contents. jsPDF and jspdf-autotable are imported
 * dynamically, as in the legacy summary, so they stay out of the main bundle.
 */
export async function renderBundleCellSummaryPdf(
  summary: BundleCellSummary,
): Promise<JsPDF> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN * 2;
  let y = MARGIN;

  /** Adds a new page when the next block would overflow. */
  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const heading = (text: string, size = 12) => {
    ensureSpace(LINE * 2);
    y += LINE * 0.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    doc.setTextColor(...BRAND_GREEN);
    doc.text(sanitizeBundlePdfText(text), MARGIN, y);
    y += LINE;
  };

  const paragraph = (
    text: string,
    opts: {
      size?: number;
      color?: [number, number, number];
      italic?: boolean;
      bold?: boolean;
    } = {},
  ) => {
    const {
      size = 10,
      color = [40, 40, 40],
      italic = false,
      bold = false,
    } = opts;
    doc.setFont('helvetica', bold ? 'bold' : italic ? 'italic' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(
      sanitizeBundlePdfText(text),
      contentWidth,
    ) as string[];
    for (const line of lines) {
      ensureSpace(LINE);
      doc.text(line, MARGIN, y);
      y += LINE;
    }
  };

  const labelValue = (rawLabel: string, rawValue: string) => {
    const label = sanitizeBundlePdfText(rawLabel);
    const value = sanitizeBundlePdfText(rawValue);
    ensureSpace(LINE);
    doc.setFontSize(10);
    doc.setTextColor(90, 90, 90);
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}: `, MARGIN, y);
    const labelWidth = doc.getTextWidth(`${label}: `);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(40, 40, 40);
    const valueLines = doc.splitTextToSize(
      value,
      contentWidth - labelWidth,
    ) as string[];
    doc.text(valueLines[0] ?? '', MARGIN + labelWidth, y);
    y += LINE;
    for (let i = 1; i < valueLines.length; i++) {
      ensureSpace(LINE);
      doc.text(valueLines[i], MARGIN + labelWidth, y);
      y += LINE;
    }
  };

  // --- Title ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...BRAND_GREEN);
  doc.text(
    sanitizeBundlePdfText(
      `MBCAM Site Summary — Tile ${summary.location.tileId}`,
    ),
    MARGIN,
    y,
  );
  y += LINE * 1.4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text(`Generated ${summary.generatedDate}`, MARGIN, y);
  y += LINE;

  // --- Location ---
  heading('Location');
  labelValue(
    'Country',
    summary.location.iso3
      ? `${summary.location.country} (${summary.location.iso3})`
      : summary.location.country,
  );
  labelValue('Coordinates', summary.location.coordinates);
  labelValue('Tile ID', String(summary.location.tileId));

  // --- Condition profile, as in the side panel header ---
  heading(summary.profileHeading);
  if (summary.profile) {
    paragraph(summary.profile.name, { bold: true });
    paragraph(summary.profile.confidence);
    if (summary.profile.nextClosest) {
      paragraph(summary.profile.nextClosest, { size: 9, color: MUTED });
    }
    if (summary.profile.description) {
      y += LINE * 0.3;
      paragraph(summary.profile.description);
    }
  } else {
    paragraph('No profile is available for this tile.', {
      italic: true,
      color: MUTED,
    });
  }

  // --- Indicators, as in the statistical detail panel ---
  heading('Indicators');
  if (!summary.hasMangrove) {
    paragraph(
      'No mangrove habitat is recorded for this tile, so statistical ' +
        'indicator comparisons are not available.',
      { italic: true, color: MUTED },
    );
  } else if (summary.groups.length === 0) {
    paragraph('No indicator statistics are available for this tile.', {
      italic: true,
      color: MUTED,
    });
  } else {
    if (summary.footnote) {
      paragraph(summary.footnote, {
        size: 9,
        color: [90, 90, 90],
        italic: true,
      });
    }
    for (const group of summary.groups) {
      // Never leave a group's heading and table header alone at a page end.
      ensureSpace(GROUP_START_HEIGHT);
      heading(group.heading, 10);
      autoTable(doc, {
        startY: y,
        margin: { left: MARGIN, right: MARGIN },
        head: [['Indicator', 'Units', 'Value', 'Percentile', 'Reading']],
        body: group.indicators.map((ind) =>
          [
            ind.label,
            ind.units ?? EMPTY,
            ind.value ?? EMPTY,
            ind.percentile ?? EMPTY,
            ind.reading ?? EMPTY,
          ].map(sanitizeBundlePdfText),
        ),
        styles: { fontSize: 9, cellPadding: 4, textColor: [40, 40, 40] },
        headStyles: { fillColor: BRAND_GREEN, textColor: [255, 255, 255] },
        alternateRowStyles: { fillColor: [244, 248, 246] },
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
      });
      const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } })
        .lastAutoTable?.finalY;
      y = (finalY ?? y) + LINE;
    }
  }

  // --- Species (same as the legacy summary) ---
  heading('Species recorded for the region');
  if (summary.species.length === 0) {
    paragraph('No species records are available for this region.', {
      italic: true,
      color: MUTED,
    });
  } else {
    for (const sp of summary.species) {
      labelValue(
        sp.commonName,
        `${sp.scientificName} — ${sp.conservationStatus} (IUCN)`,
      );
    }
  }

  // --- Source ---
  heading('Source');
  paragraph(summary.source, { size: 8, color: MUTED });

  return doc;
}

/** Renders a bundle summary to a PDF and triggers a browser download. */
export async function generateBundleCellSummaryPdf(
  summary: BundleCellSummary,
): Promise<void> {
  const doc = await renderBundleCellSummaryPdf(summary);
  doc.save(
    `MBCAM-summary-tile-${summary.location.tileId}-${summary.generatedDate}.pdf`,
  );
}
