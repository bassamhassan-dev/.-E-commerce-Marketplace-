import mongoose from 'mongoose';

export class DatabaseSetupError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DatabaseSetupError';
  }
}

const REPLICA_SET_HELP = `
  MongoDB is not running as a replica set, so transactions are not available.
  Every checkout will run without them and can oversell the last unit silently.

  Fix it in one of these ways:
    1. Local:  mongod --dbpath ./data --replSet rs0
               mongosh --eval "rs.initiate()"
               then set MONGODB_URI=mongodb://127.0.0.1:27017/marketplace?replicaSet=rs0
    2. Atlas:  any Atlas cluster (even the free M0) is a replica set already.

  العربية: قاعدة البيانات شغالة standalone، والـ transactions مش هتشتغل.
  شغّل mongod بالـ --replSet rs0 واعمل rs.initiate() مرة واحدة، أو استخدم Atlas.

  If you really know what you are doing and want to run without transactions,
  set MONGODB_ALLOW_STANDALONE=true. Do not do that for anything real.
`;

export async function connectDatabase(config, logger) {
  mongoose.set('strictQuery', true);
  // In production indexes are built by the deploy step, not on every boot.
  mongoose.set('autoIndex', !config.isProduction);

  await mongoose.connect(config.db.uri, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: !config.isProduction,
  });

  const { connection } = mongoose;
  const hello = await connection.db.admin().command({ hello: 1 });
  const replicaSet = hello.setName ?? null;
  const supportsTransactions = Boolean(replicaSet);

  logger.info(
    {
      host: connection.host,
      database: connection.name,
      replicaSet,
      supportsTransactions,
    },
    'MongoDB connected',
  );

  if (!supportsTransactions && !config.db.allowStandalone) {
    throw new DatabaseSetupError(REPLICA_SET_HELP);
  }

  if (!supportsTransactions) {
    logger.warn(
      'Running on a standalone MongoDB: transactions are disabled (MONGODB_ALLOW_STANDALONE=true)',
    );
  }

  return { connection, replicaSet, supportsTransactions };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
