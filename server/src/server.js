import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/servicemap0';

async function start() {
  await connectDatabase(MONGODB_URI);
  console.log('Connected to MongoDB');

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`ServiceMap0 API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start ServiceMap0 server:', err);
  process.exit(1);
});
