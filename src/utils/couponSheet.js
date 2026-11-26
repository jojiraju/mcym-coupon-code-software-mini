// Millimetres
const MARGIN = 5;
const GAP = 2;
const COUPON_RATIO = 1050 / 420;

// Wider rows go on landscape A4 so the coupons stay readable
const LAYOUTS = {
  10: { cols: 2, rows: 5, orientation: 'portrait' },
  15: { cols: 3, rows: 5, orientation: 'landscape' },
  20: { cols: 4, rows: 5, orientation: 'landscape' }
};

// The coupon artwork has transparent notches, which would turn black in a JPEG
const toJpeg = (dataUrl) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    resolve(canvas.toDataURL('image/jpeg', 0.92));
  };
  img.onerror = () => reject(new Error('Could not read coupon image'));
  img.src = dataUrl;
});

export async function downloadCouponSheets(coupons, perPage, renderCoupon) {
  const { jsPDF } = await import('jspdf');
  const { cols, rows, orientation } = LAYOUTS[perPage];
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  // Largest coupon that fits one grid cell without distortion
  const cellW = (pageW - MARGIN * 2 - GAP * (cols - 1)) / cols;
  const cellH = (pageH - MARGIN * 2 - GAP * (rows - 1)) / rows;
  const w = Math.min(cellW, cellH * COUPON_RATIO);
  const h = w / COUPON_RATIO;

  // Centre the whole grid on the page
  const left = (pageW - w * cols - GAP * (cols - 1)) / 2;
  const top = (pageH - h * rows - GAP * (rows - 1)) / 2;

  for (let i = 0; i < coupons.length; i++) {
    const slot = i % perPage;
    if (i > 0 && slot === 0) pdf.addPage();

    const x = left + (slot % cols) * (w + GAP);
    const y = top + Math.floor(slot / cols) * (h + GAP);
    pdf.addImage(await toJpeg(await renderCoupon(coupons[i])), 'JPEG', x, y, w, h);

    // Cut line
    pdf.setDrawColor(170);
    pdf.setLineWidth(0.1);
    pdf.setLineDashPattern([1.5, 1], 0);
    pdf.rect(x, y, w, h);

    // Let the browser breathe on large batches
    if (i % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }

  pdf.save(`MCYM_Coupons_A4_${perPage}-per-page.pdf`);
}
