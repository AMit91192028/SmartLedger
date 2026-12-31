import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas using MONGODB_URI.
 */
export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return mongoose.connection;
}
