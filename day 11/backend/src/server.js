require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const connectDB = require('./config/db');
const configureSockets = require('./sockets/socket');
const logger = require('./utils/logger');

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }
});
app.set('io', io);
configureSockets(io);

connectDB()
  .then(() => {
    const port = process.env.PORT || 5000;
    server.listen(port, () => logger.info(`PulseWorks backend listening on ${port}`));
  })
  .catch(error => {
    logger.error('Database connection failed', { message: error.message });
    process.exit(1);
  });
