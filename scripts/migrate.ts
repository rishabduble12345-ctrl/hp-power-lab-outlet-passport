import { migrateDb, dbKind } from '../src/db';
migrateDb().then(() => { console.log(`migrated (${dbKind()})`); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
