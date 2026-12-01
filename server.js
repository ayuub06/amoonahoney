'use strict';
/* Starts AmoonaHoney.   npm install   (first time)   then   npm start */
const config = require('./src/config');
const app = require('./src/app');
const admins = require('./src/repositories/admins');

app.listen(config.PORT, () => {
  console.log('AmoonaHoney is running.');
  console.log('  Shop:   http://localhost:' + config.PORT);
  console.log('  Admin:  http://localhost:' + config.PORT + '/admin' + (admins.count() ? '' : '   (first visit: create your admin account)'));
});
