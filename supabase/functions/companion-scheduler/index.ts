import { createCompanionSchedulerHandler } from '../_shared/companion-scheduler.mjs';

// Private scheduler requests authenticate with a database-minted one-use token;
// the normal bridge continues to authenticate users with Supabase Auth.
Deno.serve(createCompanionSchedulerHandler({ env: Deno.env.toObject() }));
