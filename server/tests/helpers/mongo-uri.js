import os from 'node:os';
import path from 'node:path';

/** The in-memory MongoDB URI is handed from global setup to the workers through this file. */
export const uriFilePath = path.join(os.tmpdir(), 'marketplace-test-mongodb-uri');
