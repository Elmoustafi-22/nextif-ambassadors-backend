# Scheduled task reminders

## Built-in cron worker

The backend starts the task reminder worker after connecting to MongoDB. It checks immediately, then every five minutes in UTC while the backend process is running. Startup logs show `[TaskReminderCron] Initialized. Checking every 5 minutes (UTC).` Each check logs its new notification count, including zero. Errors are logged and the next scheduled check retries. No `CRON_SECRET` is needed for the built-in worker.

Set `TASK_REMINDERS_CRON_ENABLED=false` to disable the worker, for example when using an external scheduler. Multiple instances use the same deterministic notification IDs to avoid duplicate records. For serverless deployments, use the external scheduler below because instances can stop between requests.

## Hosting and availability

Cron runs only while the backend process is alive. Deploy to a host with a continuously running backend or use the host's scheduled jobs. Configure monitoring against `GET /health/live` for process health and `GET /health/ready` for MongoDB connection readiness. Hosting restart policies and uptime monitoring must be configured with the hosting provider. A local development terminal must remain open for its worker to run.

## External scheduler alternative

The backend exposes `POST /api/v1/cron/tasks`. Set a strong, random `CRON_SECRET` in the backend environment. Requests must supply `Authorization: Bearer <CRON_SECRET>`. The endpoint rejects requests if the secret is unset. Use HTTPS in production.

Run the endpoint every 15 minutes from a system cron or your hosting provider's scheduled HTTP job. For a Unix cron host, load `NEXTIF_API_URL` (for example `https://api.example.com`) and `CRON_SECRET` from a protected environment file. An example crontab entry follows.

```cron
*/15 * * * * . /etc/nextif/reminders.env && curl --fail --silent --show-error --max-time 120 -X POST -H "Authorization: Bearer $CRON_SECRET" "$NEXTIF_API_URL/api/v1/cron/tasks" > /dev/null
```

Restrict access to the environment file and configure your scheduler to alert on failed runs. The example assumes a Unix cron host with curl. On Windows or a managed host, configure the equivalent authenticated HTTP schedule in the platform scheduler. External schedules are not installed automatically.

The endpoint creates in-app notifications for active assigned ambassadors with unfinished tasks or requested redos. It checks the effective deadline, including an individual redo deadline. It creates one notification per recipient, task, deadline and window. The windows are 24 hours and 1 hour before the deadline. If a task first becomes eligible inside the final hour, only the 1-hour reminder is created. Past deadlines and submitted, completed or rejected tasks are skipped. Changing a deadline allows reminders for the new deadline. Email delivery is not included.

The response contains the number of newly created notifications. A successful repeat normally returns `{"created":0}`. Verify with a test ambassador and an assigned future task in a staging database. Avoid invoking the endpoint against production for testing unless intended, since it creates real notifications.
