# Cvengine CRM — Product Requirements Document

## Original Problem Statement
Build a full-stack Customer Relationship Management (CRM) web application with React + Tailwind frontend, JWT-based auth with three roles (Admin, Sales Agent, Support Agent), a metrics dashboard with charts, customer/lead/deal/task management with role-based access control, sidebar navigation, modals, toast notifications, and a dark-mode toggle.

User chose: **"do whatever you want to do man"** → reasonable defaults applied.

## Architecture
- **Frontend**: React 19, React Router v7, Tailwind CSS, Shadcn/UI, Recharts, Sonner toasts, Lucide icons
- **Backend**: FastAPI + Motor (async MongoDB driver), bcrypt, PyJWT
- **Database**: MongoDB
- **Auth**: JWT (12h access + 7d refresh) issued via httpOnly cookie *and* response body; frontend uses Authorization Bearer header from localStorage
- **Aesthetic**: Swiss / High-Contrast (Cabinet Grotesk + IBM Plex Sans/Mono, sharp 1px borders, no gradients, dual light/dark)

## User Personas
- **Admin** — full access (manage team, customers, leads, deals, tasks)
- **Sales Agent** — customers, leads, deals, tasks (no team management)
- **Support Agent** — customers and tasks (no leads/deals)

## Core Requirements (Static)
1. Auth: signup/login/logout/me, bcrypt hashing, role-based access, brute-force lockout
2. Dashboard: Total customers, Active leads, Deals won, Revenue, Pipeline value, Pending tasks + Recharts (revenue line, deals bar, leads pie)
3. Customers: CRUD with search/filter/pagination, activity timeline per customer
4. Leads: kanban (5 stages), assign to agents, stage transitions
5. Deals: kanban (4 stages), value tracking, totals per column
6. Tasks: list with tabs (All/Pending/Completed/Mine), due dates, assignees, complete-toggle
7. Team management (Admin)
8. Sidebar nav, modals, toast notifications, dark/light mode toggle

## What's Been Implemented (2026-04-28)
- Full backend with 25/25 tests passing: auth, users, customers, leads, deals, tasks, dashboard metrics, activity log, bcrypt + JWT, role enforcement, admin + demo data seeding, MongoDB indexes
- Auto-seeded demo: 3 users (admin/sales/support), 8 customers, 7 leads, 8 deals, 5 tasks
- Public `/auth/register` hardened to disallow admin role (admins must be created by an existing admin via `/users`)
- Full frontend with all routes, Swiss high-contrast design system, dual-mode theme persisted in localStorage
- Activity timeline auto-logged on customer create/update/delete
- 100% of tested frontend flows working (login, dashboard, customers, leads, deals, tasks, team, role visibility, theme, logout)

## Test Credentials
- admin@nexcrm.com / admin123 (Admin)
- sales@nexcrm.com / sales123 (Sales Agent)
- support@nexcrm.com / support123 (Support Agent)

## Backlog
### P1 (next)
- Email integration (follow-up emails) via Resend / SendGrid
- File uploads on customer (object storage)
- Forgot/reset password UI flow (backend can be added; not implemented)
- Drag-and-drop on Lead/Deal kanban (currently uses Select dropdown)

### P2
- Server-side pagination for Leads/Deals (currently fetched in full)
- Activity timeline for leads & deals (currently customer-only)
- CSV export of customers and deals
- Per-user notifications panel for assigned tasks
- Audit log page (admin)

## Next Action Items
1. Confirm visual design is acceptable and collect any tone/brand adjustments
2. Decide which P1 feature to tackle first (recommend email integration for true CRM workflow value)
