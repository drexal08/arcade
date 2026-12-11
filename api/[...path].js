'use strict';

// Vercel function entry. The file lives at api/[...path].js, but Vercel Functions
// only match one path segment for that name, so `vercel.json` rewrites every
// /api/* request here. The Express app then sees the original URL (/api/bookings/mine)
// and routes it exactly as it does locally.
module.exports = require('../server');
