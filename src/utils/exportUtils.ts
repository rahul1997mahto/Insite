import { jsPDF } from 'jspdf';
import {
  EstimateVersion,
  GanttActivity,
  INSITE_COMPANY,
  PaymentMilestone,
  Project,
} from '../types/portal';
import { diffDays, formatDisplayDate, formatINR, getActivityDelayInfo } from './construction';

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(INSITE_COMPANY.logoPath);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawLetterhead(doc: jsPDF, logoDataUrl: string | null, documentTitle: string) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Top header black bar + centered logo
  doc.setFillColor(0, 0, 0);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(255, 0, 0);
  doc.rect(0, 28, pageWidth, 1.5, 'F');

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', pageWidth / 2 - 9, 3, 18, 18);
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(INSITE_COMPANY.fullName, pageWidth / 2, 25, { align: 'center' });

  // Document title
  doc.setTextColor(15, 15, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(documentTitle, 14, 40);

  // Bottom-right contact block on letterhead
  doc.setDrawColor(225, 225, 225);
  doc.line(14, pageHeight - 24, pageWidth - 14, pageHeight - 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 20, 20);
  doc.text(INSITE_COMPANY.fullName, pageWidth - 14, pageHeight - 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text(
    `${INSITE_COMPANY.proprietor}  |  Ph: ${INSITE_COMPANY.phone}  |  ${INSITE_COMPANY.email}`,
    pageWidth - 14,
    pageHeight - 13,
    { align: 'right' }
  );
  doc.text(INSITE_COMPANY.address, pageWidth - 14, pageHeight - 8, { align: 'right' });
}

export async function exportEstimatePdf(project: Project, estimate: EstimateVersion): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logo = await loadLogoDataUrl();
  drawLetterhead(doc, logo, `BOQ ESTIMATE — VERSION v${estimate.version}`);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(50, 50, 50);
  doc.text(`Project: ${project.title}`, 14, 48);
  doc.text(`Client: ${project.clientName} (${project.clientPhone})`, 14, 54);
  doc.text(`Site Address: ${project.address.slice(0, 75)}`, 14, 60);
  doc.text(`Status: ${estimate.status}   |   Date: ${formatDisplayDate(estimate.updatedAt)}`, 14, 66);

  // Table header
  let y = 76;
  doc.setFillColor(20, 20, 20);
  doc.rect(14, y, 182, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Item & Description', 16, y + 5.5);
  doc.text('Qty', 112, y + 5.5, { align: 'right' });
  doc.text('Unit', 124, y + 5.5);
  doc.text('Rate', 146, y + 5.5, { align: 'right' });
  doc.text('GST', 166, y + 5.5, { align: 'right' });
  doc.text('Total', 194, y + 5.5, { align: 'right' });

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(25, 25, 25);

  for (const item of estimate.items) {
    if (y > 250) {
      doc.addPage();
      drawLetterhead(doc, logo, `BOQ ESTIMATE — v${estimate.version} (Cont.)`);
      y = 44;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(item.item.slice(0, 48), 16, y + 3);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 90);
    doc.text(item.description.slice(0, 62), 16, y + 7.5);

    doc.setTextColor(20, 20, 20);
    doc.setFontSize(8.5);
    doc.text(String(item.qty), 112, y + 4, { align: 'right' });
    doc.text(item.unit, 124, y + 4);
    doc.text(formatINR(item.rate), 146, y + 4, { align: 'right' });
    doc.text(`${item.gstPercent}%`, 166, y + 4, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatINR(item.total), 194, y + 4, { align: 'right' });

    doc.setDrawColor(235, 235, 235);
    doc.line(14, y + 10.5, 196, y + 10.5);
    y += 13;
  }

  // Totals box
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Subtotal:', 150, y, { align: 'right' });
  doc.text(formatINR(estimate.subtotal), 194, y, { align: 'right' });
  y += 6;
  doc.text('GST Total:', 150, y, { align: 'right' });
  doc.text(formatINR(estimate.gstTotal), 194, y, { align: 'right' });
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 0, 0);
  doc.text('Grand Total:', 150, y, { align: 'right' });
  doc.text(formatINR(estimate.grandTotal), 194, y, { align: 'right' });

  doc.save(`InSiteBuild_Estimate_v${estimate.version}_${project.id}.pdf`);
}

export async function exportReceiptPdf(project: Project, payment: PaymentMilestone): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logo = await loadLogoDataUrl();
  drawLetterhead(doc, logo, 'PAYMENT RECEIPT');

  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  doc.text(`Receipt No: ${payment.receiptNumber || payment.id.toUpperCase()}`, 14, 50);
  doc.text(`Date: ${formatDisplayDate(payment.paidAt || payment.dueDate)}`, 14, 57);
  doc.text(`Received From: ${project.clientName} (${project.clientPhone})`, 14, 64);
  doc.text(`Project: ${project.title}`, 14, 71);
  doc.text(`Site: ${project.address.slice(0, 75)}`, 14, 78);

  doc.setFillColor(245, 245, 245);
  doc.rect(14, 90, 182, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Milestone: ${payment.title} (${payment.stage})`, 20, 100);
  doc.setTextColor(255, 0, 0);
  doc.setFontSize(14);
  doc.text(`Amount Paid: ${formatINR(payment.amount)}`, 20, 111);

  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Authorized Signatory: Rahul Mahto, Civil Engineer (InSite Build)', 14, 136);

  doc.save(`InSiteBuild_Receipt_${payment.receiptNumber || payment.id}.pdf`);
}

function renderGanttCanvas(
  project: Project,
  activities: GanttActivity[],
  todayISO: string,
  logoImg: HTMLImageElement | null
): HTMLCanvasElement {
  const width = 1280;
  const rowHeight = 46;
  const headerHeight = 140;
  const footerHeight = 78;
  const height = headerHeight + Math.max(1, activities.length) * rowHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // White canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Letterhead top black bar
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, 74);
  ctx.fillStyle = '#FF0000';
  ctx.fillRect(0, 74, width, 4);

  if (logoImg) {
    ctx.drawImage(logoImg, width / 2 - 22, 8, 44, 44);
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(INSITE_COMPANY.fullName, width / 2, 66);

  // Project Title row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Construction Bar Chart: ${project.title}`, 32, 106);
  ctx.fillStyle = '#525252';
  ctx.font = '13px sans-serif';
  ctx.fillText(
    `Client: ${project.clientName}  |  Progress: ${project.overallProgress}%  |  As of ${formatDisplayDate(todayISO)}`,
    32,
    126
  );

  const labelColW = 360;
  const chartX = 392;
  const chartW = width - chartX - 32;

  const dates = activities.flatMap((a) => [a.startDate, a.endDate]);
  const minDate = dates.length ? dates.reduce((m, d) => (d < m ? d : m), dates[0]) : todayISO;
  const maxDate = dates.length ? dates.reduce((m, d) => (d > m ? d : m), dates[0]) : todayISO;
  const totalSpan = Math.max(7, diffDays(minDate, maxDate) + 1);

  activities.forEach((act, idx) => {
    const y = headerHeight + idx * rowHeight;
    ctx.fillStyle = idx % 2 === 0 ? '#FAFAFA' : '#FFFFFF';
    ctx.fillRect(24, y, width - 48, rowHeight);
    ctx.strokeStyle = '#E5E5E5';
    ctx.beginPath();
    ctx.moveTo(24, y + rowHeight);
    ctx.lineTo(width - 24, y + rowHeight);
    ctx.stroke();

    const delay = getActivityDelayInfo(act, todayISO);

    ctx.fillStyle = '#171717';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${idx + 1}. ${act.name.slice(0, 38)}`, 32, y + 20);

    ctx.fillStyle = delay.isDelayed ? '#DC2626' : '#737373';
    ctx.font = '11px sans-serif';
    const sub = delay.isDelayed
      ? `${act.assignedCrew} · ${delay.delayedDays} days delayed`
      : `${act.assignedCrew} · ${act.progress}%`;
    ctx.fillText(sub, 32, y + 36);

    const startOffset = Math.max(0, diffDays(minDate, act.startDate));
    const barX = chartX + (startOffset / totalSpan) * chartW;
    const barW = Math.max(18, (act.durationDays / totalSpan) * chartW);

    // Planned grey bar
    ctx.fillStyle = '#D4D4D4';
    ctx.fillRect(barX, y + 13, barW, 20);

    // Actual red progress fill
    ctx.fillStyle = '#FF0000';
    ctx.fillRect(barX, y + 13, (barW * act.progress) / 100, 20);

    ctx.fillStyle = '#111111';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`${act.progress}%`, barX + barW + 6, y + 27);
  });

  // Today line
  const todayOffset = diffDays(minDate, todayISO);
  if (todayOffset >= 0 && todayOffset <= totalSpan) {
    const tx = chartX + (todayOffset / totalSpan) * chartW;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(tx, headerHeight - 8);
    ctx.lineTo(tx, headerHeight + activities.length * rowHeight);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Footer letterhead bottom-right
  const fy = height - footerHeight + 22;
  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(24, fy - 12);
  ctx.lineTo(width - 24, fy - 12);
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(INSITE_COMPANY.fullName, width - 32, fy + 6);
  ctx.fillStyle = '#525252';
  ctx.font = '11px sans-serif';
  ctx.fillText(
    `${INSITE_COMPANY.proprietor} | Ph: ${INSITE_COMPANY.phone} | ${INSITE_COMPANY.email}`,
    width - 32,
    fy + 22
  );
  ctx.fillText(INSITE_COMPANY.address, width - 32, fy + 38);

  void labelColW;
  return canvas;
}

async function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportGanttPng(
  project: Project,
  activities: GanttActivity[],
  todayISO: string
): Promise<void> {
  const logoImg = await loadHtmlImage(INSITE_COMPANY.logoPath);
  const canvas = renderGanttCanvas(project, activities, todayISO, logoImg);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = `InSiteBuild_Gantt_${project.id}.png`;
  link.href = dataUrl;
  link.click();
}

export async function exportGanttPdf(
  project: Project,
  activities: GanttActivity[],
  todayISO: string
): Promise<void> {
  const logoImg = await loadHtmlImage(INSITE_COMPANY.logoPath);
  const canvas = renderGanttCanvas(project, activities, todayISO, logoImg);
  const imgData = canvas.toDataURL('image/png');

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const ratio = Math.min((pw - 16) / canvas.width, (ph - 16) / canvas.height);
  const w = canvas.width * ratio;
  const h = canvas.height * ratio;
  doc.addImage(imgData, 'PNG', (pw - w) / 2, (ph - h) / 2, w, h);
  doc.save(`InSiteBuild_Gantt_${project.id}.pdf`);
}
