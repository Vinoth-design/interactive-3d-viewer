/**
 * Branded Specification & Quote PDF Generator
 * Uses jsPDF + jspdf-autotable to create a print-ready Everdale quote document
 * with embedded live 3D viewport snapshot, itemized SKU BOM, dimensions, and share URL.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BRAND_CONFIG } from '../config/productConfig.js';
import { calculateQuote, normalizeConfig } from '../config/pricingEngine.js';

const BRAND_GREEN = [23, 50, 37];
const BRAND_ACCENT = [176, 139, 79];
const TEXT_DARK = [24, 29, 26];
const TEXT_MUTED = [95, 105, 99];
const BORDER_LIGHT = [220, 224, 221];
const PANEL_BG = [247, 246, 243];

/**
 * Replace Unicode characters outside PDF WinAnsiEncoding (e.g. double prime ″)
 * so Helvetica renders crisp text without glyph artifacts.
 */
export function sanitizePdfText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u2033/g, '"')
    .replace(/\u2032/g, "'")
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/[^\x20-\xFF]/g, '');
}

function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return `${BRAND_CONFIG.currencySymbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(dateObj) {
  return dateObj.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function detectImageFormat(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'JPEG';
  }
  if (dataUrl.startsWith('data:image/png')) {
    return 'PNG';
  }
  if (dataUrl.startsWith('data:image/webp')) {
    return 'WEBP';
  }
  return null;
}

/**
 * Generate a branded Everdale Bath Studio Specification & Quote PDF.
 *
 * @param {object} params
 * @param {string} [params.quoteId]
 * @param {string|Date} [params.createdAt]
 * @param {object} [params.config]
 * @param {object} [params.quote] - Optional precomputed output of calculateQuote(config)
 * @param {string|null} [params.snapshotDataUrl] - Base64 image data URL from captureSnapshot()
 * @param {string} [params.shareUrl]
 * @param {object} [params.customer] - Optional { name, email, projectName, notes }
 * @param {boolean} [params.autoSave=true] - Trigger browser download via doc.save()
 */
export function generateQuotePdf({
  quoteId = 'EVD-2026-DRAFT',
  createdAt = new Date().toISOString(),
  config = {},
  quote = null,
  snapshotDataUrl = null,
  shareUrl = '',
  customer = {},
  autoSave = true,
} = {}) {
  const normalizedConfig = normalizeConfig(config);
  const resolvedQuote = quote || calculateQuote(normalizedConfig);

  const issueDate = createdAt instanceof Date ? createdAt : new Date(createdAt);
  const validBase = Number.isNaN(issueDate.getTime()) ? new Date() : issueDate;
  const expiryDate = new Date(validBase.getTime() + 30 * 24 * 60 * 60 * 1000);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;

  // 1. Header Banner
  doc.setFillColor(...BRAND_GREEN);
  doc.rect(0, 0, pageWidth, 86, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(
    sanitizePdfText((resolvedQuote.brandName || BRAND_CONFIG.brandName).toUpperCase()),
    margin,
    36
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(214, 224, 218);
  doc.text(
    sanitizePdfText(
      resolvedQuote.isSeries
        ? `${resolvedQuote.productName} - Cabinet Specification & Quote`
        : 'Architectural Vanity Specification & Official Quote'
    ),
    margin,
    54
  );

  // Right-aligned Quote ID & Dates
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(sanitizePdfText(`Quote #${quoteId}`), pageWidth - margin, 34, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(214, 224, 218);
  doc.text(`Issued: ${formatDate(validBase)}`, pageWidth - margin, 50, { align: 'right' });
  doc.text(`Valid Until: ${formatDate(expiryDate)} (30 Days)`, pageWidth - margin, 64, {
    align: 'right',
  });

  // Gold accent bar
  doc.setFillColor(...BRAND_ACCENT);
  doc.rect(0, 86, pageWidth, 3, 'F');

  let cursorY = 108;

  // 2. Customer / Project & Fulfillment Strip
  doc.setFillColor(...PANEL_BG);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(margin, cursorY, contentWidth, 54, 4, 4, 'FD');

  const leftColX = margin + 12;
  const rightColX = margin + contentWidth * 0.54;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text('PREPARED FOR', leftColX, cursorY + 16);
  doc.text('FULFILLMENT & LEAD TIME', rightColX, cursorY + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...TEXT_DARK);
  const customerLine = [customer?.name, customer?.projectName]
    .filter(Boolean)
    .join(' - ');
  doc.text(
    sanitizePdfText(customerLine || 'Showroom Client Specification'),
    leftColX,
    cursorY + 31
  );
  if (customer?.email) {
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(sanitizePdfText(customer.email), leftColX, cursorY + 44);
  } else {
    doc.setFontSize(8.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(sanitizePdfText(`Config SKU: ${resolvedQuote.skuSummary}`), leftColX, cursorY + 44);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BRAND_GREEN);
  doc.text(
    sanitizePdfText(resolvedQuote.channel?.label || 'In stock'),
    rightColX,
    cursorY + 31
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(sanitizePdfText(resolvedQuote.leadTime), rightColX, cursorY + 44, {
    maxWidth: contentWidth * 0.44,
  });

  cursorY += 70;

  // 3. Two-column Hero: Live 3D Snapshot (Left) + Dimensions & Specs (Right)
  const heroHeight = 166;
  const snapshotWidth = 228;
  const specsX = margin + snapshotWidth + 16;
  const specsWidth = contentWidth - snapshotWidth - 16;

  // Snapshot Box
  doc.setFillColor(242, 241, 237);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(margin, cursorY, snapshotWidth, heroHeight, 4, 4, 'FD');

  const imgFormat = detectImageFormat(snapshotDataUrl);
  let imageEmbedded = false;
  if (imgFormat) {
    try {
      doc.addImage(
        snapshotDataUrl,
        imgFormat,
        margin + 4,
        cursorY + 4,
        snapshotWidth - 8,
        heroHeight - 24,
        undefined,
        'FAST'
      );
      imageEmbedded = true;
    } catch {
      imageEmbedded = false;
    }
  }

  if (!imageEmbedded) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('3D Showroom Preview', margin + snapshotWidth / 2, cursorY + heroHeight / 2 - 6, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      sanitizePdfText(resolvedQuote.selections.finish),
      margin + snapshotWidth / 2,
      cursorY + heroHeight / 2 + 10,
      { align: 'center' }
    );
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(
    sanitizePdfText(`Live 3D Render Snapshot · ${resolvedQuote.selections.width} Configuration`),
    margin + snapshotWidth / 2,
    cursorY + heroHeight - 7,
    { align: 'center' }
  );

  // Specifications & Dimensions Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(specsX, cursorY, specsWidth, heroHeight, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BRAND_GREEN);
  doc.text('DIMENSIONS & SPECIFICATION SUMMARY', specsX + 12, cursorY + 18);

  const dims = resolvedQuote.dimensions;
  const specRows = resolvedQuote.isSeries
    ? [
        ['Product Series', `${resolvedQuote.productName} (Cabinet Only)`],
        ['Cabinet Size (US)', dims.formattedImperial],
        ['Cabinet Size (mm)', dims.formattedMetric],
        ['Compatible Top', dims.compatibleTopLabel || '22" D vanity top'],
        ['Storage', `${dims.doorCount} Soft-Close Door(s) | ${dims.drawerCount} Maple Drawer(s)`],
        ['Cabinet Finish', resolvedQuote.selections.finish],
        ['Hardware', resolvedQuote.selections.hardware],
        ['Preview Styling', `${resolvedQuote.selections.countertop} | ${resolvedQuote.selections.mirror}`],
      ]
    : [
        ['Dimensions (US)', dims.formattedImperial],
        ['Dimensions (Metric)', dims.formattedMetric],
        ['Basins', dims.basinCount === 2 ? 'Double Basin (61" Top)' : 'Single Integrated Basin'],
        ['Cabinet Finish', resolvedQuote.selections.finish],
        ['Hardware Pulls', resolvedQuote.selections.hardware],
        ['Countertop', resolvedQuote.selections.countertop],
        ['Backsplash', resolvedQuote.selections.backsplash],
        ['Faucet Trim', resolvedQuote.selections.faucet],
        ['Mirror', resolvedQuote.selections.mirror],
      ];

  let specY = cursorY + 34;
  specRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(sanitizePdfText(label), specsX + 12, specY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...TEXT_DARK);
    doc.text(sanitizePdfText(val), specsX + 102, specY, { maxWidth: specsWidth - 112 });
    specY += 14.5;
  });

  cursorY += heroHeight + 18;

  // 4. Itemized BOM Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...BRAND_GREEN);
  doc.text('ITEMIZED BILL OF MATERIALS (BOM)', margin, cursorY);

  const tableRows = resolvedQuote.lineItems.map((item) => [
    sanitizePdfText(item.sku),
    sanitizePdfText(`${item.name}\n${item.description}`),
    String(item.qty),
    item.previewOnly ? 'Preview Only' : item.included ? 'Included' : formatCurrency(item.unitPrice),
    item.previewOnly ? '$0.00' : item.included ? '$0.00' : formatCurrency(item.total),
  ]);

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: margin, right: margin },
    head: [['SKU', 'Item & Specification', 'Qty', 'Unit Price', 'Total']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: BRAND_GREEN,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 6,
    },
    bodyStyles: {
      fontSize: 8.2,
      textColor: TEXT_DARK,
      cellPadding: 6,
      lineColor: BORDER_LIGHT,
      lineWidth: 0.5,
    },
    alternateRowStyles: {
      fillColor: [250, 249, 246],
    },
    columnStyles: {
      0: { cellWidth: 82, fontStyle: 'bold' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 32, halign: 'center' },
      3: { cellWidth: 72, halign: 'right' },
      4: { cellWidth: 72, halign: 'right', fontStyle: 'bold' },
    },
  });

  const afterTableY = (doc.lastAutoTable?.finalY || cursorY + 140) + 16;

  // Ensure space for totals + footer
  let summaryY = afterTableY;
  if (summaryY + 150 > pageHeight - 40) {
    doc.addPage();
    summaryY = 48;
  }

  // 5. Financial Summary Box (Right) & Notes / Share Link (Left)
  const totalsWidth = 230;
  const totalsX = pageWidth - margin - totalsWidth;
  const notesWidth = contentWidth - totalsWidth - 18;

  // Left: Shareable 3D Link + Notes
  doc.setFillColor(...PANEL_BG);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(margin, summaryY, notesWidth, 118, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...BRAND_GREEN);
  doc.text('INTERACTIVE 3D CONFIGURATION LINK', margin + 12, summaryY + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...TEXT_MUTED);
  if (shareUrl) {
    const wrappedUrl = doc.splitTextToSize(sanitizePdfText(shareUrl), notesWidth - 24);
    doc.text(wrappedUrl.slice(0, 4), margin + 12, summaryY + 33);
    try {
      doc.link(margin + 12, summaryY + 24, notesWidth - 24, 34, { url: shareUrl });
    } catch {
      // Ignore link annotation errors in non-standard URLs
    }
  } else {
    doc.text('Open Everdale Configurator to view live 3D model.', margin + 12, summaryY + 33);
  }

  if (customer?.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_DARK);
    doc.text('Project Notes:', margin + 12, summaryY + 84);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(sanitizePdfText(customer.notes), margin + 12, summaryY + 96, {
      maxWidth: notesWidth - 24,
    });
  }

  // Right: Totals Table
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(totalsX, summaryY, totalsWidth, 134, 4, 4, 'FD');

  const summaryRows = [
    ['Merchandise Subtotal', formatCurrency(resolvedQuote.subtotal), false],
    [
      `Promotional Savings (${Math.round(BRAND_CONFIG.rebateRate * 100)}%)`,
      `-${formatCurrency(resolvedQuote.rebateAmount)}`,
      false,
    ],
    ['Net After Savings', formatCurrency(resolvedQuote.afterRebate), true],
    [
      'Estimated Freight Shipping',
      resolvedQuote.estimatedShipping === 0
        ? 'FREE'
        : formatCurrency(resolvedQuote.estimatedShipping),
      false,
    ],
    ['Estimated Tax (8.25%)', formatCurrency(resolvedQuote.estimatedTax), false],
  ];

  let rowY = summaryY + 18;
  summaryRows.forEach(([label, val, bold]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...(bold ? TEXT_DARK : TEXT_MUTED));
    doc.text(sanitizePdfText(label), totalsX + 12, rowY);
    doc.setTextColor(...TEXT_DARK);
    doc.text(sanitizePdfText(val), totalsX + totalsWidth - 12, rowY, { align: 'right' });
    rowY += 15;
  });

  // Grand Total Divider
  doc.setDrawColor(...BORDER_LIGHT);
  doc.line(totalsX + 12, rowY - 4, totalsX + totalsWidth - 12, rowY - 4);
  rowY += 9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...BRAND_GREEN);
  doc.text('GRAND TOTAL', totalsX + 12, rowY);
  doc.text(formatCurrency(resolvedQuote.grandTotal), totalsX + totalsWidth - 12, rowY, {
    align: 'right',
  });
  rowY += 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...TEXT_DARK);
  doc.text('Deposit Due Today', totalsX + 12, rowY);
  doc.text(formatCurrency(resolvedQuote.depositToday), totalsX + totalsWidth - 12, rowY, {
    align: 'right',
  });

  if (resolvedQuote.balanceDue > 0) {
    rowY += 13;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text('Balance Due at Delivery', totalsX + 12, rowY);
    doc.text(formatCurrency(resolvedQuote.balanceDue), totalsX + totalsWidth - 12, rowY, {
      align: 'right',
    });
  }

  // 6. Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(
    sanitizePdfText(
      `Quote valid for 30 days from ${formatDate(validBase)}. ${BRAND_CONFIG.rebateFootnote}`
    ),
    margin,
    pageHeight - 24,
    { maxWidth: contentWidth - 50 }
  );
  doc.text('Page 1 of 1', pageWidth - margin, pageHeight - 24, { align: 'right' });

  const filename = `${resolvedQuote.isRoslin ? 'Roslin' : 'Everdale'}-Quote-${sanitizePdfText(quoteId)}.pdf`;
  if (autoSave) {
    doc.save(filename);
  }

  return {
    doc,
    filename,
    quote: resolvedQuote,
    arrayBuffer: doc.output('arraybuffer'),
  };
}
