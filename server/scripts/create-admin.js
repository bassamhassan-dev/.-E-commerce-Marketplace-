import mongoose from 'mongoose';

import { loadConfig } from '../src/infrastructure/config/index.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { User } from '../src/modules/user/user.model.js';
import { hashPassword } from '../src/shared/utils/password.js';
import { ROLES } from '../src/shared/constants/index.js';

/**
 * The only way an admin account is created. The API never registers one.
 *
 *   npm run create-admin -- --email admin@example.com --password "..." [--name "Admin"]
 */
function readArgument(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const email = readArgument('email')?.trim().toLowerCase();
  const password = readArgument('password');
  const name = readArgument('name') ?? 'Admin';

  if (!email || !password) {
    console.error(
      'Usage: npm run create-admin -- --email <email> --password <password> [--name <name>]',
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('The password must be at least 8 characters long.');
    process.exit(1);
  }

  const config = loadConfig();
  const logger = createLogger({ ...config, log: { level: 'silent', pretty: false } });

  await connectDatabase(config, logger);

  const existing = await User.findOne({ email });
  if (existing) {
    console.error(`An account with ${email} already exists (role: ${existing.role}).`);
    await disconnectDatabase();
    process.exit(1);
  }

  const user = await User.create({
    name,
    email,
    role: ROLES.ADMIN,
    passwordHash: await hashPassword(password, config.auth.bcryptRounds),
  });

  console.log(`Admin created: ${user.email} (${user._id})`);
  await disconnectDatabase();
  await mongoose.connection.close();
}

main().catch(async (error) => {
  console.error(error);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
