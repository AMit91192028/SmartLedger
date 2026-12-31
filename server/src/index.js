import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    await connectDatabase(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    app.listen(PORT, () => {
      console.log(`SmartLedger server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start SmartLedger server:', err.message);
    process.exit(1);
  }
}

startServer();
