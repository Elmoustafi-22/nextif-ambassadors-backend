# NextIF Ambassadors Backend

The backend API service for the NextIF Ambassador Platform. It provides RESTful endpoints for the ambassador and admin frontends, handling authentication, task management, submissions, and more.

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB (with Mongoose)
- **Validation:** Zod
- **Authentication:** JWT & Bcryptjs
- **Testing:** Jest & Supertest
- **File Uploads:** Multer & Cloudinary
- **Email:** Outbox Stack transactional email API

## Core Features

- **Dynamic Task Management:** Supports Weekly, Monthly, and **ADHOC** task types.
- **Automated Email System:**
  - Welcome emails for new ambassadors.
  - Real-time notifications for task assignments.
  - Feedback-driven redo request notifications.
- **Advanced Submission Workflow:**
  - Multi-status tracking (Submitted, Completed, Rejected, **Redo**).
  - Individual due date overrides for redo requests.
  - Reviewer tracking for accountability.
- **Bulk Operations:** Onboard multiple ambassadors via CSV.
- **Event & Attendance System:**
  - Full CRUD operations for Webinars, Meetings, and Workshops.
  - Admin tools for marking attendance (Single & Bulk).
  - Attendance history tracking for ambassadors.
- **File & Link Submissions:** Secure uploads via Cloudinary.

- Node.js (v20.3 or higher)
- MongoDB instance (local or Atlas)
- npm

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
OUTBOX_API_KEY=your_outbox_sending_api_key
FROM_EMAIL=no-reply@your-verified-domain.com
EMAIL_REPLY_TO=support@your-verified-domain.com
OUTBOX_WEBHOOK_SECRET=your_webhook_signing_secret
FRONTEND_URL=url_of_ambassador_frontend
ADMIN_FRONTEND_URL=url_of_admin_frontend
```

Verify the sender domain and enable sending in Outbox Stack before using the API key. `EMAIL_REPLY_TO` is optional. To track delivery, configure a signed webhook at `POST /api/v1/webhooks/outbox` on the public backend URL and set `OUTBOX_WEBHOOK_SECRET` to its signing secret. Delivery events are stored in MongoDB in the `emaildeliveryevents` collection. Queue acceptance does not guarantee inbox delivery.

For a manual delivery test, run "npx ts-node email-test.ts recipient@example.com". This sends a real email to the specified address. Remove the old Brevo SMTP settings from your deployment after configuring Outbox Stack.

## Installation

1. Navigate to the project directory:

   ```bash
   cd nextif-ambassadors-backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Development

To start the development server with hot-reload (using `ts-node-dev`):

```bash
npm run dev
```

The server will start on the port specified in `.env` (default: 3000).

## Building for Production

To compile the TypeScript code to JavaScript:

```bash
npm run build
```

This will generate the compiled files in the `dist` directory.

## Running in Production

To start the compiled server:

```bash
npm start
```

## Testing

See [Scheduled task reminders](REMINDERS.md) for cron configuration and verification.

To run the test suite:

```bash
npm test
```
