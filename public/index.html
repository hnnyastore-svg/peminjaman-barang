import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

async function sendWhatsAppMessage(phone, message) {
  const cleanPhone = String(phone || '').replace(/[^0-9]/g, '').replace(/^0/, '62');
  if (!cleanPhone) return { ok: false, error: 'Nomor WA kosong' };

  if (process.env.FONNTE_TOKEN) {
    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: process.env.FONNTE_TOKEN,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ target: cleanPhone, message })
    });
    return { ok: res.ok, provider: 'fonnte' };
  }

  if (process.env.WABLAS_TOKEN && process.env.WABLAS_DOMAIN) {
    const domain = process.env.WABLAS_DOMAIN.replace(/\/$/, '');
    const res = await fetch(`${domain}/api/send-message`, {
      method: 'POST',
      headers: {
        Authorization: process.env.WABLAS_TOKEN,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ phone: cleanPhone, message })
    });
    return { ok: res.ok, provider: 'wablas' };
  }

  return { ok: false, error: 'Token WA Gateway belum diatur di Vercel' };
}

app.post('/api/wa/remind', async (req, res) => {
  const { phone, studentName, nim, itemTitle, itemType, dueDate } = req.body || {};
  const msg = `Halo ${studentName} (NPM ${nim}), pengingat H-1 dari *DIGITAL EQUIPMENT BORROWING — Laboratorium Tata Busana*: peminjaman ${itemType} "${itemTitle}" akan berakhir besok (${dueDate}). Mohon dikembalikan ke laboratorium tepat waktu ya.`;
  const result = await sendWhatsAppMessage(phone, msg);
  return res.status(result.ok ? 200 : 400).json(result);
});

app.get('/api/cron/reminder-h1', async (req, res) => {
  try {
    const dbUrl = process.env.FIREBASE_DATABASE_URL;
    if (!dbUrl) {
      return res.status(200).json({ status: 'skipped', reason: 'FIREBASE_DATABASE_URL belum diatur' });
    }

    const cleanUrl = dbUrl.replace(/\/$/, '');
    const fbRes = await fetch(`${cleanUrl}/peminjaman_busana.json`);
    const dbData = fbRes.ok ? await fbRes.json() : null;
    const loans = Array.isArray(dbData?.loans) ? dbData.loans : (Array.isArray(dbData) ? dbData : null);

    if (!loans || !Array.isArray(loans)) {
      return res.status(200).json({ status: 'ok', sent: 0 });
    }

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    let sentCount = 0;

    for (let i = 0; i < loans.length; i++) {
      const loan = loans[i];
      if (loan && loan.status === 'Dipinjam' && loan.dueDate === tomorrow && !loan.h1Sent) {
        const msg = `Halo ${loan.studentName} (NPM ${loan.nim}), pengingat otomatis H-1 dari *DIGITAL EQUIPMENT BORROWING — Laboratorium Tata Busana*: peminjaman ${loan.itemKind || loan.itemType || 'item'} "${loan.itemTitle}" jatuh tempo besok (${loan.dueDate}). Mohon dikembalikan ke laboratorium tepat waktu ya.`;
        const sent = await sendWhatsAppMessage(loan.wa, msg);
        if (sent.ok) {
          loans[i].h1Sent = true;
          sentCount++;
        }
      }
    }

    if (sentCount > 0) {
      await fetch(`${cleanUrl}/peminjaman_busana/loans.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loans)
      });
    }

    return res.status(200).json({ status: 'ok', sent: sentCount });
  } catch (err) {
    return res.status(500).json({ error: 'Cron reminder error' });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
}

export default app;
