'use strict';
/* Starts AmoonaHoney on your own computer:   npm install   (first time)   then   npm start
   On Vercel this file is not used: Vercel loads src/app.js directly. */
const config = require('./src/config');
const app = require('./src/app');

app.listen(config.PORT, () => {
  console.log('AmoonaHoney is running.');
  console.log('  Shop:   http://localhost:' + config.PORT);
  console.log('  Admin:  http://localhost:' + config.PORT + '/admin');
  console.log('  Database: ' + (config.DATABASE_URL ? 'PostgreSQL' : 'SQLite file in ' + config.DATA_DIR));
});
