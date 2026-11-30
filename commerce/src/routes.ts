// Every group of API routes, in one list so the server and the tests wire up the same app.
// Order matters: authRoutes loads the session for everything after it.
import type { Route } from './app.ts';
import { adminRoutes } from './admin.ts';
import { authRoutes } from './auth.ts';
import { orderRoutes } from './orders/routes.ts';
import { storeRoutes } from './stores.ts';
import { webhookRoutes } from './webhooks.ts';

export const routes: Route[] = [authRoutes, storeRoutes, adminRoutes, orderRoutes, webhookRoutes];
