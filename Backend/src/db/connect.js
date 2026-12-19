import dns from 'node:dns';
import mongoose from 'mongoose';
import { config } from '../config.js';

const FALLBACK_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

/**
 * Connects to MongoDB using MONGO_URI. Never logs connection credentials.
 * Includes an automatic public-DNS fallback for Windows/ISP resolvers that refuse SRV lookups
 * (common with MongoDB Atlas `mongodb+srv://` URIs returning `querySrv ECONNREFUSED`).
 */
export async function connectDatabase(uri = config.mongoUri) {
  if (!uri) {
    return false;
  }
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  mongoose.set('strictQuery', true);
  dns.setDefaultResultOrder?.('ipv4first');

  const options = { serverSelectionTimeoutMS: 10_000 };

  try {
    await mongoose.connect(uri, options);
    return true;
  } catch (err) {
    const isSrvLookupIssue =
      uri.startsWith('mongodb+srv://') &&
      /querySrv|ECONNREFUSED|EREFUSED|ESERVFAIL/i.test(String(err?.message || err?.code || ''));

    if (!isSrvLookupIssue) {
      throw err;
    }

    // Retry SRV resolution using public DNS resolvers (Google / Cloudflare)
    const previousServers = dns.getServers();
    try {
      dns.setServers(FALLBACK_DNS_SERVERS);
      await mongoose.connect(uri, options);
      return true;
    } catch (retryErr) {
      try {
        dns.setServers(previousServers);
      } catch {
        // ignore restore error
      }
      throw retryErr;
    }
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
