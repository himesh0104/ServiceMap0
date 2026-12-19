import mongoose from 'mongoose';

/**
 * Connect to MongoDB using the provided connection string.
 * @param {string} uri - MongoDB connection URI
 */
export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}
