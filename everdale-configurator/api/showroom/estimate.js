// Explicit nested route for Vercel. The top-level dynamic route only matches one segment.
import { handle } from 'hono/vercel';
import { app } from '../../server/index.js';

export const POST = handle(app);
