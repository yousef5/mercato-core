<p align="center">
  <img src="https://img.shields.io/badge/Bun-000000?style=for-the-badge&logo=bun&logoColor=white" alt="Bun" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Stripe-008CDD?style=for-the-badge&logo=stripe&logoColor=white" alt="Stripe" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
</p>

# Mercato Core API

A robust, production-ready RESTful API for e-commerce operations. Features secure JWT authentication with HTTP-only cookies, product management, order processing, and Stripe payment integration.

---

## Author

<table>
  <tr>
    <td align="center">
      <a href="https://aboyousef.dev">
        <b>Mohammed Yousef</b>
      </a>
      <br />
      <a href="https://aboyousef.dev">
        <img src="https://img.shields.io/badge/Portfolio-aboyousef.dev-0A66C2?style=flat-square&logo=google-chrome&logoColor=white" alt="Portfolio" />
      </a>
      <a href="https://github.com/yousef5">
        <img src="https://img.shields.io/badge/GitHub-yousef5-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" />
      </a>
    </td>
  </tr>
</table>

---

## Features

| Feature | Description |
|---------|-------------|
| **Secure Authentication** | JWT with access & refresh tokens, HTTP-only cookies |
| **Role-Based Access** | User and Admin roles with protected routes |
| **Product Management** | Full CRUD with stock tracking |
| **Order Processing** | Cart checkout with payment validation |
| **Stripe Integration** | Payment methods & payment intents |
| **Sales Analytics** | Reports with date range & user filtering |
| **Input Validation** | Zod schemas for all endpoints |
| **Comprehensive Tests** | 52 unit & integration tests |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Runtime** | [Bun](https://bun.sh) |
| **Framework** | [Express 5](https://expressjs.com) |
| **Language** | [TypeScript](https://www.typescriptlang.org) |
| **Database** | [PostgreSQL](https://www.postgresql.org) |
| **ORM** | [Drizzle ORM](https://orm.drizzle.team) |
| **Payments** | [Stripe](https://stripe.com) |
| **Validation** | [Zod](https://zod.dev) |
| **Testing** | Bun Test |
| **Security** | Helmet, bcrypt, JWT |

---

## Architecture

```
src/
├── controllers/     # HTTP request handlers (thin layer)
├── services/        # Business logic layer
├── repositories/    # Data access layer
├── dto/             # Data Transfer Objects (Zod schemas)
├── middleware/      # Express middleware
├── routes/          # API route definitions
├── db/              # Database schema & connection
├── utils/           # Helper functions
├── types/           # TypeScript definitions
└── tests/           # Unit & integration tests
    ├── unit/        # Service tests with mocks
    └── integration/ # API endpoint tests
```

**Pattern:** Controller → Service → Repository

---

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) v1.0+
- [Docker](https://www.docker.com)
- [Stripe Account](https://stripe.com)

### Installation

```bash
# Clone repository
git clone https://github.com/yousef5/mercato-core.git
cd mercato-core

# Install dependencies
bun install

# Setup environment
cp .env.example .env
```

### Configure Environment

```env
# Server
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# Database
DATABASE_URL=postgres://postgres:postgres@localhost:5433/mercato

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
```

### Start Database

```bash
docker compose -f docker-compose.dev.yml up -d
```

### Initialize & Run

```bash
# Push schema to database
bun run db:push

# Seed sample data
bun run db:seed

# Start development server
bun run dev
```

Server runs at `http://localhost:3000`

---

## API Reference

### Authentication

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/auth/signup` | Register user | - |
| `POST` | `/api/auth/login` | Login | - |
| `POST` | `/api/auth/refresh` | Refresh token | - |
| `POST` | `/api/auth/logout` | Logout | - |
| `POST` | `/api/auth/logout-all` | Logout all devices | Required |
| `GET` | `/api/auth/me` | Current user | Required |

### Products

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/api/products` | List products | - |
| `GET` | `/api/products/:id` | Get product | - |

### Admin

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/admin/products` | Create product | Admin |
| `PUT` | `/api/admin/products/:id` | Update product | Admin |
| `DELETE` | `/api/admin/products/:id` | Delete product | Admin |
| `GET` | `/api/admin/sales` | Sales report | Admin |

### Orders

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/api/orders` | User orders | Required |
| `POST` | `/api/orders` | Create order | Required |

### Payment Methods

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/api/users/payment-methods` | List methods | Required |
| `POST` | `/api/users/payment-methods` | Add method | Required |
| `DELETE` | `/api/users/payment-methods/:id` | Remove method | Required |

---

## Testing

```bash
# All tests
bun test

# Unit tests only
bun test:unit

# Integration tests only
bun test:integration

# Watch mode
bun test:watch

# Coverage
bun test:coverage
```

### Test Summary

| Type | Tests | Coverage |
|------|-------|----------|
| Unit | 31 | Auth, Product, Order services |
| Integration | 21 | All API endpoints |
| **Total** | **52** | |

---

## Database Schema

```
┌─────────────┐      ┌─────────────┐
│   users     │      │  products   │
├─────────────┤      ├─────────────┤
│ id          │      │ id          │
│ email       │      │ name        │
│ password    │      │ description │
│ name        │      │ price       │
│ role        │      │ stock       │
│ stripe_id   │      └─────────────┘
└──────┬──────┘
       │
   ┌───┴───────────────┐
   │                   │
   ▼                   ▼
┌─────────────┐  ┌─────────────────┐
│refresh_tokens│ │ payment_methods │
├─────────────┤  ├─────────────────┤
│ id          │  │ id              │
│ user_id     │  │ user_id         │
│ token       │  │ stripe_pm_id    │
│ expires_at  │  │ last4, brand    │
│ revoked_at  │  │ is_default      │
└─────────────┘  └─────────────────┘

┌─────────────┐      ┌─────────────┐
│   orders    │◄─────│ order_items │
├─────────────┤      ├─────────────┤
│ id          │      │ id          │
│ user_id     │      │ order_id    │
│ total       │      │ product_id  │
│ status      │      │ quantity    │
│ stripe_pi   │      │ price       │
└─────────────┘      └─────────────┘
```

---

## Scripts

| Script | Description |
|--------|-------------|
| `bun run dev` | Development server |
| `bun run start` | Production server |
| `bun run build` | Build for production |
| `bun run db:push` | Push schema |
| `bun run db:seed` | Seed database |
| `bun run db:studio` | Database GUI |
| `bun test` | Run tests |

---

## Default Users

After `bun run db:seed`:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@mercato.com | admin123 |
| User | user@mercato.com | user123 |

---

## Docker

```bash
# Development (DB only)
docker compose -f docker-compose.dev.yml up -d

# Production (full stack)
docker compose up --build -d
```

---

## Security

- Passwords: bcrypt (12 rounds)
- Tokens: 15min access, 7d refresh
- Cookies: HTTP-only, Secure, SameSite
- Headers: Helmet.js
- Validation: Zod schemas
- SQL: Parameterized queries

---

## CI/CD

The project includes GitHub Actions workflows for continuous integration and deployment.

### Workflows

| Workflow | Trigger | Description |
|----------|---------|-------------|
| **CI** | Push/PR to `main`, `develop` | Lint, type check, unit & integration tests |
| **CD** | Push to `main`, version tags | Build, push to registry, deploy |

### CI Pipeline

```
lint-and-typecheck ─┬─► build
                    │
unit-tests ─────────┘

integration-tests (with PostgreSQL service)
```

### CD Pipeline

```
build-and-push ──► deploy-staging ──► deploy-production
                        │                    │
                   (main branch)      (version tags)
```

### Required Secrets

| Secret | Description |
|--------|-------------|
| `STAGING_HOST` | Staging server hostname |
| `STAGING_USER` | SSH username for staging |
| `STAGING_SSH_KEY` | SSH private key for staging |
| `PRODUCTION_HOST` | Production server hostname |
| `PRODUCTION_USER` | SSH username for production |
| `PRODUCTION_SSH_KEY` | SSH private key for production |
| `SLACK_WEBHOOK_URL` | Slack webhook for notifications (optional) |

### Manual Deployment

Trigger deployment manually via GitHub Actions:

```bash
gh workflow run cd.yml -f environment=staging
gh workflow run cd.yml -f environment=production
```

---

## Postman

Import collection from:
```
postman/mercato-core.postman_collection.json
```

---

## License

MIT

---

<p align="center">
  Built with ❤️ by <a href="https://aboyousef.dev"><b>Mohammed Yousef</b></a>
</p>

<p align="center">
  <a href="https://github.com/yousef5">
    <img src="https://img.shields.io/badge/Follow-yousef5-181717?style=social&logo=github" alt="Follow on GitHub" />
  </a>
</p>
