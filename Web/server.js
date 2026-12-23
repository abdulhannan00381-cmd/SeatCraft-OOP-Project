// SeatCraft web server. Settings come from the environment:
//   DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD   MySQL (without them: a local SQLite file)
//   SETUP_CODE                                        needed once, to choose the organizer password
//   PORT                                              default 3000
import { fileURLToPath } from 'node:url';
import { openDb } from './server/db.js';
import { BoxOffice } from './server/boxoffice.js';
import { httpServer } from './server/http.js';

// No top-level await here: Hostinger's launcher loads this file with require().
const office = new BoxOffice(() => openDb(process.env), process.env.SETUP_CODE || '');
const port = process.env.PORT || 3000;
httpServer(office, fileURLToPath(new URL('./public', import.meta.url))).listen(port, () => console.log(`SeatCraft is running on port ${port}`));
