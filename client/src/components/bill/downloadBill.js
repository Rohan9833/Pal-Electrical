// Direct PDF download of the bill (no print dialog). Libraries load only
// when customer taps Download, so normal pages stay light.
export async function downloadBillPdf(element, invoiceNo) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf')
  ]);
  const canvas = await html2canvas(element, { scale: 2, backgroundColor: '#ffffff' });
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageW = 210;
  const pageH = 297;
  const imgH = (canvas.height * pageW) / canvas.width;
  const img = canvas.toDataURL('image/jpeg', 0.95);
  if (imgH <= pageH) {
    pdf.addImage(img, 'JPEG', 0, 0, pageW, imgH);
  } else {
    let y = 0;
    while (y < imgH) {
      if (y > 0) pdf.addPage();
      pdf.addImage(img, 'JPEG', 0, -y, pageW, imgH);
      y += pageH;
    }
  }
  pdf.save(`${invoiceNo || 'Pal-Electrical-Bill'}.pdf`);
}
