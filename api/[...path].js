'use strict';

// Vercel function entry. Files under api/ become routes at /api/*, and a
// catch-all segment means this single function serves every API path. It hands
// the request to the Express app so the routes are identical locally and in
// production, and req.url keeps its full path (/api/bookings/mine) for routing.
module.exports = require('../server');
