process.env.NODE_ENV = 'test';
process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/marketplace-test';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-0123456789-abcdefghijkl';
process.env.BCRYPT_ROUNDS ??= '4';
process.env.LOG_LEVEL ??= 'silent';
process.env.CLIENT_URL ??= 'http://localhost:5173';
process.env.RATE_LIMIT_ENABLED ??= 'false';
process.env.PAYOUT_ENCRYPTION_KEY ??=
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
