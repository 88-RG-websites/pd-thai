// Upcoming holiday hours: client.holidayHours minus the days that have already
// passed in the restaurant's timezone. Evaluated at build time, like
// lib/site.js's dated closures.
const client = require('./client');

const today = new Date().toLocaleDateString('en-CA', { timeZone: client.timezone || 'UTC' });

module.exports = (client.holidayHours || []).filter((h) => h.date >= today);
