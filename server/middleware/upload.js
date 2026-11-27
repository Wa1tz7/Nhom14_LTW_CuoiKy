const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// [NOTE: Map đuôi file (.jpg/.jpeg/.png) với đúng MIME type bắt buộc]
const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png'
};

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png'
};

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const unlinkSafe = (filePath) => {
  if (!filePath) return;
  fs.unlink(filePath, () => {});
};

const cleanupFiles = (files) => {
  if (!Array.isArray(files)) return;
  for (const file of files) {
    unlinkSafe(file?.path);
  }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || '.jpg';
    const randomName = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
    cb(null, randomName);
  }
});

// [NOTE: Kiểm tra bắt buộc đuôi file phải khớp chính xác MIME tương ứng (.jpg/.jpeg -> image/jpeg, .png -> image/png)]
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const expectedMime = EXT_TO_MIME[ext];

  if (!expectedMime || file.mimetype !== expectedMime) {
    const err = new Error('Đuôi file không khớp với định dạng ảnh JPEG/PNG');
    err.statusCode = 400;
    return cb(err, false);
  }

  return cb(null, true);
};

const multerUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES
  }
}).array('images', MAX_FILES);

const hasValidImageSignature = (filePath, mimetype) => {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, header, 0, 8, 0);

    if (mimetype === 'image/jpeg') {
      return (
        bytesRead >= 3 &&
        header[0] === 0xff &&
        header[1] === 0xd8 &&
        header[2] === 0xff
      );
    }

    if (mimetype === 'image/png') {
      return (
        bytesRead >= 8 &&
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4e &&
        header[3] === 0x47 &&
        header[4] === 0x0d &&
        header[5] === 0x0a &&
        header[6] === 0x1a &&
        header[7] === 0x0a
      );
    }

    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
};

const uploadMaintenanceImages = (req, res, next) => {
  multerUpload(req, res, (err) => {
    const files = Array.isArray(req.files) ? req.files : [];
    let cleaned = false;

    const runCleanupOnce = () => {
      if (cleaned) return;
      cleaned = true;
      cleanupFiles(files);
    };

    // [NOTE: Bổ sung cleanup khi client ngắt kết nối giữa chừng trước khi response kết thúc]
    const handleAbortOrClose = () => {
      if (!res.writableFinished) {
        runCleanupOnce();
      }
    };
    req.on('aborted', handleAbortOrClose);
    res.on('close', handleAbortOrClose);

    if (err) {
      runCleanupOnce();

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'Mỗi ảnh không được vượt quá 5MB' });
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
          return res
            .status(400)
            .json({ error: `Chỉ được tải lên tối đa ${MAX_FILES} ảnh` });
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res
            .status(400)
            .json({ error: 'Trường upload không hợp lệ hoặc vượt quá số lượng cho phép' });
        }
        return res.status(400).json({ error: `Lỗi tải file: ${err.message}` });
      }

      const status = err.statusCode || 400;
      return res
        .status(status)
        .json({ error: err.message || 'File ảnh không hợp lệ' });
    }

    for (const file of files) {
      if (!hasValidImageSignature(file.path, file.mimetype)) {
        runCleanupOnce();
        return res.status(400).json({
          error: `File "${file.originalname}" không phải ảnh JPEG/PNG hợp lệ`
        });
      }
    }

    req.imagePaths = files.map((file) => `/uploads/${file.filename}`);

    res.on('finish', () => {
      if (res.statusCode >= 400) {
        runCleanupOnce();
      }
    });

    return next();
  });
};

// [NOTE: Export thêm cleanupFiles để route maintenance xóa ảnh khi lưu DB thất bại]
module.exports = {
  uploadMaintenanceImages,
  cleanupFiles
};