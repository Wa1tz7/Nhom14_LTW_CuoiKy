import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatVnd = (amount = 0) =>
  `${Number(amount || 0).toLocaleString('vi-VN')} VND`;

const formatStatus = (status, hasVietnameseFont) => {
  if (hasVietnameseFont) {
    return status === 'paid' ? 'Đã thanh toán (paid)' : 'Chưa thanh toán (unpaid)';
  }
  return status === 'paid' ? 'Da thanh toan (paid)' : 'Chua thanh toan (unpaid)';
};

const toAsciiVi = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

const registerVietnameseFont = (doc, fontBase64) => {
  if (!fontBase64) return false;
  const fontFileName = 'VietnameseFont.ttf';
  const fontFamily = 'VietnameseFont';
  doc.addFileToVFS(fontFileName, fontBase64);
  doc.addFont(fontFileName, fontFamily, 'normal');
  doc.setFont(fontFamily, 'normal');
  return true;
};

export const exportBillPdf = (bill, options = {}) => {
  if (!bill) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const hasVietnameseFont = registerVietnameseFont(doc, options.fontBase64);
  const formatText = (text) => (hasVietnameseFont ? String(text) : toAsciiVi(text));

  const roomName =
    bill.room?.name || bill.agreement?.room?.name || String(bill.room || '');
  const propertyName =
    bill.room?.property?.name || bill.agreement?.room?.property?.name || '';
  const tenantName =
    bill.agreement?.tenant?.name || bill.tenant?.name || '';
  const monthText = bill.month || 'N/A';

  doc.setFontSize(16);
  doc.text(formatText('HÓA ĐƠN TIỀN PHÒNG & ĐIỆN NƯỚC'), 14, 18);

  doc.setFontSize(10);
  doc.text(formatText(`Kỳ hóa đơn: ${monthText}`), 14, 26);
  doc.text(
    formatText(`Trạng thái: ${formatStatus(bill.status, hasVietnameseFont)}`),
    14,
    32
  );

  let infoY = 38;
  if (propertyName) {
    doc.text(formatText(`Nhà trọ: ${propertyName}`), 14, infoY);
    infoY += 6;
  }
  if (roomName) {
    doc.text(formatText(`Phòng: ${roomName}`), 14, infoY);
    infoY += 6;
  }
  if (tenantName) {
    doc.text(formatText(`Người thuê: ${tenantName}`), 14, infoY);
    infoY += 6;
  }
  if (bill.status === 'paid' && bill.paidAt) {
    doc.text(
      formatText(
        `Ngày thanh toán: ${new Date(bill.paidAt).toLocaleDateString('vi-VN')}`
      ),
      14,
      infoY
    );
    infoY += 6;
  }

  const elec = bill.electricity || {};
  const water = bill.water || {};

  const rows = [
    [
      formatText('Tiền phòng'),
      '-',
      '-',
      '-',
      formatText(formatVnd(bill.rentAmount))
    ],
    [
      formatText('Điện (kWh)'),
      `${elec.old ?? 0} -> ${elec.new ?? 0}`,
      `${elec.usage ?? 0}`,
      formatText(formatVnd(elec.rate)),
      formatText(formatVnd(elec.amount))
    ],
    [
      formatText('Nước (m³)'),
      `${water.old ?? 0} -> ${water.new ?? 0}`,
      `${water.usage ?? 0}`,
      formatText(formatVnd(water.rate)),
      formatText(formatVnd(water.amount))
    ],
    [
      formatText('Phí dịch vụ'),
      '-',
      '-',
      '-',
      formatText(formatVnd(bill.serviceAmount))
    ]
  ];

  autoTable(doc, {
    startY: infoY + 4,
    head: [
      [
        formatText('Khoản mục'),
        formatText('Chỉ số cũ -> mới'),
        formatText('Tiêu thụ'),
        formatText('Đơn giá'),
        formatText('Thành tiền')
      ]
    ],
    body: rows,
    foot: [
      [
        formatText('TỔNG CỘNG'),
        '',
        '',
        '',
        formatText(formatVnd(bill.totalAmount))
      ]
    ],
    styles: {
      font: hasVietnameseFont ? 'VietnameseFont' : 'helvetica',
      fontSize: 9.5,
      cellPadding: 2.5
    },
    headStyles: { fillColor: [30, 41, 59] },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold'
    }
  });

  const safeMonth = String(monthText).replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeRoom = String(roomName || bill._id || 'bill').replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  doc.save(`hoa-don-${safeRoom}-${safeMonth}.pdf`);
};