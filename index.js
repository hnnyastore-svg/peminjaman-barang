import express from 'express';

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

function getDbUrl() {
  const url = process.env.FIREBASE_DATABASE_URL || '';
  return url ? url.replace(/\/$/, '') : '';
}

async function fbGet(path) {
  const dbUrl = getDbUrl();
  if (!dbUrl) return null;
  const res = await fetch(`${dbUrl}/peminjaman_kampus/${path}.json`);
  return res.ok ? await res.json() : null;
}

async function fbPut(path, data) {
  const dbUrl = getDbUrl();
  if (!dbUrl) return false;
  const res = await fetch(`${dbUrl}/peminjaman_kampus/${path}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.ok;
}

async function fbPatch(path, data) {
  const dbUrl = getDbUrl();
  if (!dbUrl) return false;
  const res = await fetch(`${dbUrl}/peminjaman_kampus/${path}.json`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.ok;
}

function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  if (digits.startsWith('8')) digits = '62' + digits;
  return digits;
}

async function sendWhatsAppMessage(targetPhone, message) {
  const phone = normalizePhone(targetPhone);
  const fonnteToken = process.env.FONNTE_TOKEN;
  const wablasToken = process.env.WABLAS_TOKEN;
  const wablasDomain = process.env.WABLAS_DOMAIN || 'https://pati.wablas.com';

  if (fonnteToken) {
    try {
      const res = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: fonnteToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          target: phone,
          message,
          countryCode: '62'
        })
      });
      const data = await res.json();
      return { ok: Boolean(data?.status), provider: 'fonnte', detail: data };
    } catch (e) {
      return { ok: false, provider: 'fonnte', detail: e.message };
    }
  }

  if (wablasToken) {
    try {
      const res = await fetch(`${wablasDomain}/api/send-message`, {
        method: 'POST',
        headers: {
          Authorization: wablasToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ phone, message })
      });
      const data = await res.json();
      return { ok: Boolean(data?.status), provider: 'wablas', detail: data };
    } catch (e) {
      return { ok: false, provider: 'wablas', detail: e.message };
    }
  }

  return {
    ok: false,
    provider: 'none',
    detail: 'FONNTE_TOKEN atau WABLAS_TOKEN belum dipasang di Vercel.'
  };
}

// Endpoint Pengingat Otomatis H-1 (Dipanggil Vercel Cron atau Tombol Uji Pengelola)
app.all('/api/cron/reminder-h1', async (req, res) => {
  try {
    const dbUrl = getDbUrl();
    if (!dbUrl) {
      return res.status(400).json({
        ok: false,
        error: 'FIREBASE_DATABASE_URL belum diatur di Environment Variables Vercel.'
      });
    }

    const loansObj = (await fbGet('loans')) || {};
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const tomorrowWib = new Date(nowWib.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowStr = tomorrowWib.toISOString().slice(0, 10);

    const results = [];
    for (const [loanId, loan] of Object.entries(loansObj)) {
      if (!loan) continue;
      const isDueTomorrow = loan.dueDate === tomorrowStr;
      const isActiveStatus = loan.status === 'Dipinjam' || loan.status === 'Menunggu Konfirmasi Pengembalian';

      if (isDueTomorrow && isActiveStatus && !loan.reminderSent) {
        const msg =
          `Halo *${loan.studentName}* (NIM: ${loan.nim}),\n\n` +
          `Ini adalah pengingat otomatis H-1 untuk peminjaman ${loan.itemType === 'book' ? 'Buku' : 'Alat/Barang'}:\n` +
          `• Item: *${loan.itemName}*\n` +
          `• Tanggal Jatuh Tempo: *${loan.dueDate}* (Besok)\n\n` +
          `Mohon segera dikembalikan tepat waktu dan klik tombol *Ajukan Pengembalian* di halaman Profil website agar dikonfirmasi pengelola. Terima kasih!`;

        const sendRes = await sendWhatsAppMessage(loan.waNumber, msg);
        if (sendRes.ok) {
          await fbPatch(`loans/${loanId}`, {
            reminderSent: true,
            reminderSentAt: new Date().toISOString()
          });
        }
        results.push({
          loanId,
          studentName: loan.studentName,
          waNumber: loan.waNumber,
          itemName: loan.itemName,
          sent: sendRes.ok,
          provider: sendRes.provider,
          detail: sendRes.detail
        });
      }
    }

    return res.json({
      ok: true,
      targetDueDateH1: tomorrowStr,
      checkedCount: Object.keys(loansObj).length,
      triggeredCount: results.length,
      results
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Endpoint Kirim WA Pengingat Manual (Untuk Uji Coba Pengelola)
app.post('/api/admin/send-wa-test', async (req, res) => {
  const { waNumber, studentName, nim, itemName, dueDate } = req.body || {};
  if (!waNumber || !itemName) {
    return res.status(400).json({ ok: false, error: 'Nomor WA dan nama item wajib diisi.' });
  }
  const msg =
    `Halo *${studentName || 'Mahasiswa'}* (NIM: ${nim || '-'}),\n\n` +
    `Pengingat H-1 Peminjaman:\n` +
    `• Item: *${itemName}*\n` +
    `• Batas Kembali: *${dueDate || 'Besok'}*\n\n` +
    `Silakan lakukan pengembalian dan ajukan konfirmasi pengembalian di menu Profil website.`;

  const sendRes = await sendWhatsAppMessage(waNumber, msg);
  return res.status(sendRes.ok ? 200 : 400).json(sendRes);
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
}

export default app;
