const jwt = require('jsonwebtoken');
const Message = require('../models/Message');

module.exports = function configureSockets(io) {
  io.use((socket, next) => {
    const cookieHeader = socket.handshake.headers?.cookie || '';
    const cookieToken = cookieHeader.split(';').map(v => v.trim()).find(v => v.startsWith('token='));
    const token = socket.handshake.auth?.token || (cookieToken ? decodeURIComponent(cookieToken.split('=')[1]) : null);
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = payload.id;
      socket.join(payload.id);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', socket => {
    io.emit('presence', { userId: socket.userId, online: true });
    socket.on('chat:send', async payload => {
      if (!payload?.recipient || !payload?.text?.trim()) return;
      const message = await Message.create({ sender: socket.userId, recipient: payload.recipient, text: payload.text.trim().slice(0, 2000) });
      await message.populate('sender recipient', 'name email');
      io.to(payload.recipient).emit('chat:message', message);
      socket.emit('chat:message', message);
    });
    socket.on('disconnect', () => io.emit('presence', { userId: socket.userId, online: false }));
  });
};
