const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config();

const authController = require('./controllers/authController');
const aiController = require('./controllers/aiController');
const { protect, restrictTo } = require('./middleware/authMiddleware');
const errorHandler = require('./middleware/errorMiddleware');

const app = express();
const PORT = process.env.PORT || 5000;

// Standard Middlewares
app.use(cors({
  origin: true, // Echo origin to allow credentials
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Serve static developer dashboard files
app.use(express.static(path.join(__dirname, 'public')));

// Authentication Endpoints
app.post('/api/auth/login', authController.login);
app.post('/api/auth/refresh', authController.refresh);
app.post('/api/auth/logout', authController.logout);

// Role-Based AI Endpoints
app.get('/api/ai/free-model', protect, aiController.getFreeModel);
app.post('/api/ai/premium-model', protect, restrictTo('Premium_User', 'Admin'), aiController.runPremiumModel);
app.delete('/api/ai/purge-cache', protect, restrictTo('Admin'), aiController.purgeCache);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, status: 'Healthy' });
});

// Fallback Route to serve index.html (SPA structure support)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Centralized Error Handling Middleware
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`AI-Genius security module listening on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
});
