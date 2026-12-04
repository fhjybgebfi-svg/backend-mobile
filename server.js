const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

io.on('connection', (socket) => {
    socket.on('join', (userId) => {
        socket.join(userId);
    });

    socket.on('send-location', (data) => {
        socket.to(data.partnerId).emit('receive-location', data);
    });

    socket.on('send-battery', (data) => {
        socket.to(data.partnerId).emit('receive-battery', data);
    });

    socket.on('send-message', (data) => {
        socket.to(data.receiverId).emit('receive-message', data);
    });

    socket.on('send-ping', (data) => {
        socket.to(data.receiverId).emit('receive-ping', data);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server jalan di port ${PORT}`);
});
