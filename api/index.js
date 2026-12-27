// Vercel entry: reuse the same Express app without opening a port
const app = require('../server-app');
module.exports = app;
