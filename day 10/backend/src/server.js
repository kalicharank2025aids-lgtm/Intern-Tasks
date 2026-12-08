require('dotenv').config();
const express = require('express');
const http = require('http');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const taskRoutes = require('./routes/taskRoutes');
const extraRoutes = require('./routes/extraRoutes');
const configureSockets = require('./sockets/socket');
const { notFound, errorHandler } = require('./middleware/error');
const logger = require('./utils/logger');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }
});
app.set('io', io);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  req.io = io;
  next();
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api', extraRoutes);

app.use(notFound);
app.use(errorHandler);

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
