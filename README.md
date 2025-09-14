# StyleScheduler

A modern PWA for salon service booking with real-time availability, location-based discovery, and multi-capacity slot management.

## Features

- **PWA-First**: Installable, offline-capable progressive web app
- **Location-Based Discovery**: Find salons near you with PostGIS-powered geo queries
- **Real-Time Availability**: Live slot updates with WebSocket support
- **Multi-Capacity Booking**: Support for group bookings per time slot
- **Dual Scheduling**: Fixed working hours + manual availability overrides
- **Push Notifications**: Email + web push for confirmations and reminders
- **Authentication**: JWT with OTP (email/phone) + social login

## Architecture

- **Frontend**: React + TypeScript PWA (Vite, Tailwind, shadcn/ui)
- **Backend**: NestJS + TypeScript (REST + WebSocket)
- **Database**: PostgreSQL 15 + PostGIS for geospatial queries
- **Cache**: Redis for sessions, rate limiting, and job queues
- **Queue**: BullMQ for background job processing

## Getting Started

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- Google Maps API key (for maps and places)

### Development Setup

1. **Clone and setup**:
   ```bash
   git clone <repository-url>
   cd stylescheduler
   cp .env.example .env
   cp app/.env.example app/.env
   ```

2. **Configure environment variables**:
   - Update `.env` with your database credentials and API keys
   - Update `app/.env` with your frontend configuration

3. **Start with Docker**:
   ```bash
   docker-compose up -d
   ```

   This will start:
   - PostgreSQL with PostGIS (port 5432)
   - Redis (port 6379)
   - API server (port 3001)
   - Frontend app (port 3000)

4. **Run database migrations**:
   ```bash
   cd api
   npm run prisma:migrate
   npm run prisma:generate
   ```

5. **Access the application**:
   - Frontend: http://localhost:3000
   - API: http://localhost:3001
   - API Documentation: http://localhost:3001/api

### Manual Development (without Docker)

1. **Start PostgreSQL and Redis locally**

2. **Install dependencies**:
   ```bash
   # API
   cd api && npm install

   # Frontend
   cd ../app && npm install
   ```

3. **Run database setup**:
   ```bash
   cd api
   npm run prisma:migrate
   npm run prisma:generate
   ```

4. **Start development servers**:
   ```bash
   # Terminal 1 - API
   cd api && npm run start:dev

   # Terminal 2 - Frontend
   cd app && npm run dev
   ```

## Project Structure

```
stylescheduler/
├── api/                 # NestJS backend
│   ├── src/
│   │   ├── auth/       # Authentication module
│   │   ├── users/      # User management
│   │   ├── salons/     # Salon management
│   │   ├── services/   # Service management
│   │   ├── bookings/   # Booking system
│   │   └── availability/ # Availability engine
│   └── prisma/         # Database schema & migrations
├── app/                # React PWA frontend
│   └── src/
│       ├── components/ # Reusable UI components
│       ├── pages/      # Route components
│       ├── hooks/      # Custom React hooks
│       ├── stores/     # Zustand state stores
│       └── services/   # API clients
└── infra/              # Infrastructure as code
```

## API Endpoints

### Authentication
- `POST /auth/otp/request` - Request OTP
- `POST /auth/otp/verify` - Verify OTP and get JWT

### Salons
- `GET /salons` - Search salons by location
- `POST /salons` - Register new salon (pending approval)
- `POST /salons/:id/approve` - Approve salon (admin only)

### Services & Availability
- `GET /services` - List services for salon
- `GET /availability` - Get available slots
- `POST /bookings` - Create booking
- `PATCH /bookings/:id` - Update booking

## Environment Variables

See `.env.example` files for all required environment variables.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License