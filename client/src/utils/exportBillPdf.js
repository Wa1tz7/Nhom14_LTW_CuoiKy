import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatVnd = (amount = 0) =>
  `${Number(amount || 0).toLocaleString('vi-VN')} VND`;

const formatStatus = (status) => {
  if (status === 'paid') return 'Da thanh toan (paid)';
  return 'Chua thanh toan (unpaid)';
};

const toAsciiVi = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

export const exportBillPdf = (bill) => {
  if (!bill) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const roomName =
    bill.room?.name || bill.agreement?.room?.name || String(bill.room || '');
  const propertyName =
    bill.room?.property?.name || bill.agreement?.room?.property?.name || '';
  const tenantName =
    bill.agreement?.tenant?.name || bill.tenant?.name || '';
  const monthText = bill.month || 'N/A';

  // Tiêu đề hóa đơn
  doc.setFontSize(16);
  doc.text('HOA DON TIEN PHONG & DIEN NUOC', 14, 18);

  doc.setFontSize(10);
  doc.text(toAsciiVi(`Ky hoa don: ${monthText}`), 14, 26);
  doc.text(toAsciiVi(`Trang thai: ${formatStatus(bill.status)}`), 14, 32);

  let infoY = 38;
  if (propertyName) {
    doc.text(toAsciiVi(`Nha tro: ${propertyName}`), 14, infoY);
    infoY += 6;
  }
  if (roomName) {
    doc.text(toAsciiVi(`Phong: ${roomName}`), 14, infoY);
    infoY += 6;
  }
  if (tenantName) {
    doc.text(toAsciiVi(`Nguoi thue: ${tenantName}`), 14, infoY);
    infoY += 6;
  }
  if (bill.status === 'paid' && bill.paidAt) {
    doc.text(
      toAsciiVi(`Ngay thanh toan: ${new Date(bill.paidAt).toLocaleDateString('vi-VN')}`),
      14,
      infoY
    );
    infoY += 6;
  }

  const elec = bill.electricity || {};
  const water = bill.water || {};

  const rows = [
    [
      'Tien phong',
      '-',
      '-',
      '-',
      toAsciiVi(formatVnd(bill.rentAmount))
    ],
    [
      'Dien (kWh)',
      `${elec.old ?? 0} -> ${elec.new ?? 0}`,
      `${elec.usage ?? 0}`,
      toAsciiVi(formatVnd(elec.rate)),
      toAsciiVi(formatVnd(elec.amount))
    ],
    [
      'Nuoc (m3)',
      `${water.old ?? 0} -> ${water.new ?? 0}`,
      `${water.usage ?? 0}`,
      toAsciiVi(formatVnd(water.rate)),
      toAsciiVi(formatVnd(water.amount))
    ],
    [
      'Phi dich vu',
      '-',
      '-',
      '-',
      toAsciiVi(formatVnd(bill.serviceAmount))
    ]
  ];

  autoTable(doc, {
    startY: infoY + 4,
    head: [['Khoan muc', 'Chi so cu -> moi', 'Tieu thu', 'Don gia', 'Thanh tien']],
    body: rows,
    foot: [
      [
        'TONG CONG',
        '',
        '',
        '',
        toAsciiVi(formatVnd(bill.totalAmount))
      ]
    ],
    styles: { fontSize: 9.5, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 41, 59] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' }
  });

  const safeMonth = String(monthText).replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeRoom = String(roomName || bill._id || 'bill').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`hoa-don-${safeRoom}-${safeMonth}.pdf`);
};