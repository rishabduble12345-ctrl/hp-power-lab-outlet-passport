import { ready, dbKind } from '../src/db';
ready().then(() => { console.log(`seeded (${dbKind()})`); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
