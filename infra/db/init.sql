-- Initialize PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum types
CREATE TYPE role AS ENUM ('customer', 'salon_admin', 'super_admin');
CREATE TYPE salon_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE service_category AS ENUM ('hair', 'spa', 'massage', 'grooming', 'other');
CREATE TYPE booking_status AS ENUM ('booked', 'canceled', 'completed', 'no_show');
CREATE TYPE availability_type AS ENUM ('available', 'block');
CREATE TYPE admin_action AS ENUM ('approve', 'reject');