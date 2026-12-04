const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Koneksi ke Supabase (Diisi otomatis dari Environment Variable Railway)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

io.on('connection', (socket) => {
    socket.on('join', (userId) => socket.join(userId));

    socket.on('generate-qr', async (userId) => {
        try {
            const code = Math.random().toString(36).substring(2, 8).toUpperCase();
            // Simpan / Update kode QR ke database
            await pool.query(`
                INSERT INTO users (id, pair_code) VALUES ($1, $2)
                ON CONFLICT (id) DO UPDATE SET pair_code = $2, updated_at = NOW()
            `, [userId, code]);
            socket.emit('qr-generated', code);
        } catch (err) {
            console.error(err);
        }
    });

    socket.on('scan-qr', async (data) => {
        try {
            // Cari siapa pemilik kode QR ini
            const res = await pool.query('SELECT id FROM users WHERE pair_code = $1', [data.partnerCode]);
            if (res.rows.length > 0) {
                const partnerId = res.rows[0].id;
                // Saling hubungin
                await pool.query('UPDATE users SET partner_id = $1 WHERE id = $2', [partnerId, data.myId]);
                await pool.query('UPDATE users SET partner_id = $1 WHERE id = $2', [data.myId, partnerId]);
                
                io.to(data.myId).emit('pair-success', { partnerId });
                io.to(partnerId).emit('pair-success', { partnerId: data.myId });
            } else {
                socket.emit('pair-failed', 'Kode QR tidak valid atau kadaluarsa.');
            }
        } catch (err) {
            console.error(err);
        }
    });

    socket.on('send-location', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-location', data); });
    socket.on('send-battery', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-battery', data); });
    socket.on('send-message', (data) => { if (data.receiverId) socket.to(data.receiverId).emit('receive-message', data); });
    socket.on('send-ping', (data) => { if (data.receiverId) socket.to(data.receiverId).emit('receive-ping', data); });
    socket.on('send-sos', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-sos', data); });
    socket.on('send-crash', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-crash', data); });
    socket.on('send-geofence', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-geofence', data); });
    socket.on('send-mood', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-mood', data); });
    socket.on('send-note', (data) => { if (data.partnerId) socket.to(data.partnerId).emit('receive-note', data); });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server jalan di port ${PORT}`);
});
