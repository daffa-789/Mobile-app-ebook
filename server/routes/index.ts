import { healthRouter } from './health_routes.js';
import { authRouter } from './auth_routes.js';
import { booksRouter } from './books_routes.js';
import { usersRouter } from './users_routes.ts';
import { transactionsRouter } from './transactions_routes.ts';
import { paymentsRouter } from './payments_routes.ts';
import { subscriptionsRouter } from './subscriptions_routes.ts';
import { eventsRouter } from './events_routes.ts';
import { adminRouter } from './admin_routes.ts';
import { notificationsRouter } from './notifications_routes.ts';
import { cronRouter } from './cron_routes.ts';

const ROUTERS = [
  { path: '/api', router: healthRouter },
  { path: '/api/auth', router: authRouter },
  { path: '/api', router: booksRouter },
  { path: '/api', router: usersRouter },
  { path: '/api', router: transactionsRouter },
  { path: '/api/payments', router: paymentsRouter },
  { path: '/api', router: subscriptionsRouter },
  { path: '/api', router: eventsRouter },
  { path: '/api', router: notificationsRouter },
  { path: '/api', router: cronRouter },
  { path: '/api', router: adminRouter },
];

export const mountRoutes = (app) => {
  for (const { path, router } of ROUTERS) {
    app.use(path, router);
  }
};
