// Builds the Express app without starting it, so tests can import it directly.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const openapi = require('./docs/openapi');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const walletRoutes = require('./routes/walletRoutes');
const transferRoutes = require('./routes/transferRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const adminRoutes = require('./routes/adminRoutes');
const healthRoutes = require('./routes/healthRoutes');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

// Render (like most hosts) sits a proxy in front of the app. Trusting one proxy hop
// makes req.ip the visitor's address instead of the proxy's.
app.set('trust proxy', 1);

// Middleware runs top to bottom on every request.
app.use(helmet()); // secure HTTP headers
app.use(cors({ origin: env.clientUrl })); // only our frontend may call from a browser
app.use(express.json()); // parse JSON bodies into req.body
if (env.nodeEnv !== 'test') app.use(morgan('dev')); // request logging

// API documentation: the interactive page and the raw spec.
app.get('/api/docs.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'WalletWave API' }));

app.use('/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/admin', adminRoutes);

// These must come last: they handle whatever the routes above did not.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
