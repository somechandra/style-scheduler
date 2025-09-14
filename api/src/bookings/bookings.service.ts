import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateBookingDto, UpdateBookingDto, BookingFilterDto } from './dto/booking.dto';
import { BookingStatus, Role } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class BookingsService {
  constructor(
    private prisma: PrismaService,
    private redisService: RedisService,
  ) {}

  async create(salonId: string, dto: CreateBookingDto, userId: string) {
    const { serviceId, staffId, slotStart, partySize } = dto;

    // Get service details and validate
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, salonId, active: true },
      include: { salon: { select: { status: true } } },
    });

    if (!service || service.salon.status !== 'approved') {
      throw new NotFoundException('Service not found or salon not approved');
    }

    // Validate staff if provided
    if (staffId) {
      const staff = await this.prisma.staff.findFirst({
        where: { id: staffId, salonId, active: true },
      });

      if (!staff) {
        throw new NotFoundException('Staff member not found');
      }

      // Check if staff can provide this service
      const staffService = await this.prisma.serviceStaff.findFirst({
        where: { serviceId, staffId },
      });

      if (service.requiresStaff && !staffService) {
        throw new BadRequestException('Selected staff member cannot provide this service');
      }
    } else if (service.requiresStaff) {
      throw new BadRequestException('This service requires a staff member to be selected');
    }

    const slotStartDate = new Date(slotStart);
    const slotEndDate = new Date(slotStartDate.getTime() + service.durationMinutes * 60 * 1000);

    // Validate slot is in the future
    if (slotStartDate <= new Date()) {
      throw new BadRequestException('Booking slot must be in the future');
    }

    // Generate slot key for locking
    const slotKey = this.generateSlotKey(salonId, serviceId, staffId, slotStartDate);

    // Attempt to acquire lock with TTL of 10 seconds
    const lockAcquired = await this.acquireBookingLock(slotKey);
    if (!lockAcquired) {
      throw new ConflictException('This slot is currently being booked by another user. Please try again.');
    }

    try {
      // Use transaction for booking creation
      const booking = await this.prisma.$transaction(async (tx) => {
        // Check remaining capacity
        const existingBookings = await tx.booking.findMany({
          where: {
            salonId,
            serviceId,
            ...(staffId && { staffId }),
            status: 'booked',
            OR: [
              {
                slotStart: { lte: slotStartDate },
                slotEnd: { gt: slotStartDate },
              },
              {
                slotStart: { lt: slotEndDate },
                slotEnd: { gte: slotEndDate },
              },
              {
                slotStart: { gte: slotStartDate },
                slotEnd: { lte: slotEndDate },
              },
            ],
          },
          select: { partySize: true },
        });

        const currentCapacity = existingBookings.reduce((sum, b) => sum + b.partySize, 0);
        const remainingCapacity = service.capacityPerSlot - currentCapacity;

        if (remainingCapacity < partySize) {
          throw new ConflictException(`Insufficient capacity. Only ${remainingCapacity} spots remaining.`);
        }

        // Create the booking
        const newBooking = await tx.booking.create({
          data: {
            userId,
            salonId,
            serviceId,
            staffId,
            slotStart: slotStartDate,
            slotEnd: slotEndDate,
            partySize,
            status: BookingStatus.booked,
          },
          include: {
            user: {
              select: { id: true, name: true, email: true, phone: true },
            },
            salon: {
              select: { id: true, name: true, addressText: true },
            },
            service: {
              select: { id: true, name: true, category: true, durationMinutes: true, priceCents: true },
            },
            staff: {
              select: { id: true, name: true },
            },
          },
        });

        return newBooking;
      });

      // TODO: Send booking confirmation notification
      // TODO: Broadcast slot capacity update via WebSocket

      return booking;
    } finally {
      // Always release the lock
      await this.releaseBookingLock(slotKey);
    }
  }

  async findAll(userId: string, userRole: Role, filter: BookingFilterDto, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    let whereClause: any = {};

    // Non-admin users can only see their own bookings
    if (userRole !== Role.super_admin) {
      whereClause.userId = userId;
    }

    // Apply filters
    if (filter.status) {
      whereClause.status = filter.status;
    }

    if (filter.dateFrom || filter.dateTo) {
      whereClause.slotStart = {};
      if (filter.dateFrom) {
        whereClause.slotStart.gte = new Date(filter.dateFrom);
      }
      if (filter.dateTo) {
        whereClause.slotStart.lte = new Date(filter.dateTo);
      }
    }

    if (filter.salonId) {
      whereClause.salonId = filter.salonId;
    }

    if (filter.serviceId) {
      whereClause.serviceId = filter.serviceId;
    }

    if (filter.staffId) {
      whereClause.staffId = filter.staffId;
    }

    const [bookings, total] = await Promise.all([
      this.prisma.booking.findMany({
        where: whereClause,
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, name: true, email: true, phone: true },
          },
          salon: {
            select: { id: true, name: true, addressText: true },
          },
          service: {
            select: { id: true, name: true, category: true, durationMinutes: true, priceCents: true },
          },
          staff: {
            select: { id: true, name: true },
          },
        },
        orderBy: { slotStart: 'desc' },
      }),
      this.prisma.booking.count({ where: whereClause }),
    ]);

    return {
      bookings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, userId: string, userRole: Role) {
    let whereClause: any = { id };

    // Non-admin users can only see their own bookings
    if (userRole !== Role.super_admin) {
      whereClause.userId = userId;
    }

    const booking = await this.prisma.booking.findUnique({
      where: whereClause,
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
        salon: {
          select: { id: true, name: true, addressText: true },
        },
        service: {
          select: { id: true, name: true, category: true, durationMinutes: true, priceCents: true },
        },
        staff: {
          select: { id: true, name: true },
        },
        reviews: {
          select: { id: true, rating: true, comment: true, createdAt: true },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async update(id: string, dto: UpdateBookingDto, userId: string, userRole: Role) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { service: true },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Only booking owner or admin can update
    if (booking.userId !== userId && userRole !== Role.super_admin) {
      throw new BadRequestException('You can only update your own bookings');
    }

    // Prevent updates to past bookings
    if (booking.slotStart <= new Date() && dto.slotStart) {
      throw new BadRequestException('Cannot reschedule past bookings');
    }

    // Handle status changes
    if (dto.status && dto.status !== booking.status) {
      if (booking.status === BookingStatus.completed) {
        throw new BadRequestException('Cannot modify completed bookings');
      }

      if (dto.status === BookingStatus.canceled && booking.slotStart <= new Date()) {
        throw new BadRequestException('Cannot cancel bookings that have already started');
      }
    }

    const updateData: any = {};

    if (dto.status) {
      updateData.status = dto.status;
    }

    if (dto.slotStart) {
      const newSlotStart = new Date(dto.slotStart);
      const newSlotEnd = new Date(newSlotStart.getTime() + booking.service.durationMinutes * 60 * 1000);

      updateData.slotStart = newSlotStart;
      updateData.slotEnd = newSlotEnd;
    }

    if (dto.partySize) {
      updateData.partySize = dto.partySize;
    }

    const updatedBooking = await this.prisma.booking.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
        salon: {
          select: { id: true, name: true, addressText: true },
        },
        service: {
          select: { id: true, name: true, category: true, durationMinutes: true, priceCents: true },
        },
        staff: {
          select: { id: true, name: true },
        },
      },
    });

    // TODO: Send notification about booking update
    // TODO: Broadcast slot capacity update via WebSocket

    return updatedBooking;
  }

  async cancel(id: string, userId: string, userRole: Role) {
    return this.update(id, { status: BookingStatus.canceled }, userId, userRole);
  }

  async getSalonBookings(salonId: string, userId: string, userRole: Role, filter: BookingFilterDto, page = 1, limit = 10) {
    // Verify user owns the salon or is admin
    if (userRole !== Role.super_admin) {
      const salon = await this.prisma.salon.findFirst({
        where: { id: salonId, ownerId: userId },
      });

      if (!salon) {
        throw new NotFoundException('Salon not found or access denied');
      }
    }

    const skip = (page - 1) * limit;
    let whereClause: any = { salonId };

    // Apply filters
    if (filter.status) {
      whereClause.status = filter.status;
    }

    if (filter.dateFrom || filter.dateTo) {
      whereClause.slotStart = {};
      if (filter.dateFrom) {
        whereClause.slotStart.gte = new Date(filter.dateFrom);
      }
      if (filter.dateTo) {
        whereClause.slotStart.lte = new Date(filter.dateTo);
      }
    }

    if (filter.serviceId) {
      whereClause.serviceId = filter.serviceId;
    }

    if (filter.staffId) {
      whereClause.staffId = filter.staffId;
    }

    const [bookings, total] = await Promise.all([
      this.prisma.booking.findMany({
        where: whereClause,
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, name: true, email: true, phone: true },
          },
          service: {
            select: { id: true, name: true, category: true, durationMinutes: true, priceCents: true },
          },
          staff: {
            select: { id: true, name: true },
          },
        },
        orderBy: { slotStart: 'desc' },
      }),
      this.prisma.booking.count({ where: whereClause }),
    ]);

    return {
      bookings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  private generateSlotKey(salonId: string, serviceId: string, staffId: string | null, startTime: Date): string {
    const keyComponents = [
      salonId,
      serviceId,
      staffId || 'null',
      startTime.toISOString()
    ].join('|');

    return crypto.createHash('sha1').update(keyComponents).digest('hex');
  }

  private async acquireBookingLock(slotKey: string): Promise<boolean> {
    const lockKey = `booking_lock:${slotKey}`;
    const ttl = 10; // 10 seconds

    try {
      // Try to set the lock with expiration
      const result = await this.redisService.getClient().set(lockKey, '1', 'EX', ttl, 'NX');
      return result === 'OK';
    } catch (error) {
      console.error('Error acquiring booking lock:', error);
      return false;
    }
  }

  private async releaseBookingLock(slotKey: string): Promise<void> {
    const lockKey = `booking_lock:${slotKey}`;
    try {
      await this.redisService.del(lockKey);
    } catch (error) {
      console.error('Error releasing booking lock:', error);
    }
  }
}