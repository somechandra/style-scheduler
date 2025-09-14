import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GetAvailabilityDto, CreateManualAvailabilityDto, UpdateManualAvailabilityDto, AvailabilitySlot } from './dto/availability.dto';
import { Role, AvailabilityType } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class AvailabilityService {
  constructor(private prisma: PrismaService) {}

  async getAvailability(salonId: string, dto: GetAvailabilityDto) {
    const { dateFrom, dateTo, serviceId, staffId, step = 15 } = dto;

    const startDate = new Date(dateFrom);
    const endDate = new Date(dateTo);

    // Validate date range
    if (startDate >= endDate) {
      throw new BadRequestException('dateFrom must be before dateTo');
    }

    // Limit to 30 days max
    const daysDiff = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    if (daysDiff > 30) {
      throw new BadRequestException('Date range cannot exceed 30 days');
    }

    // Get salon and verify it exists and is approved
    const salon = await this.prisma.salon.findUnique({
      where: { id: salonId, status: 'approved' },
      select: { openHours: true },
    });

    if (!salon) {
      throw new NotFoundException('Salon not found or not approved');
    }

    let service = null;
    if (serviceId) {
      service = await this.prisma.service.findFirst({
        where: { id: serviceId, salonId, active: true },
      });

      if (!service) {
        throw new NotFoundException('Service not found');
      }
    }

    // Generate base time slots from salon opening hours
    const baseSlots = this.generateBaseSlots(salon.openHours, startDate, endDate, service?.durationMinutes || 60, step);

    // Apply manual availability overrides
    const adjustedSlots = await this.applyManualAvailability(salonId, baseSlots, staffId);

    // Calculate remaining capacity for each slot
    const slotsWithCapacity = await this.calculateRemainingCapacity(
      salonId,
      adjustedSlots,
      serviceId,
      staffId,
      service?.capacityPerSlot || 1
    );

    return {
      slots: slotsWithCapacity.filter(slot => slot.remaining > 0),
      serviceInfo: service ? {
        id: service.id,
        name: service.name,
        durationMinutes: service.durationMinutes,
        capacityPerSlot: service.capacityPerSlot,
      } : null,
    };
  }

  private generateBaseSlots(openHours: any, startDate: Date, endDate: Date, duration: number, step: number): AvailabilitySlot[] {
    const slots: AvailabilitySlot[] = [];
    const currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
      const dayHours = openHours[dayOfWeek] || [];

      for (const timeRange of dayHours) {
        const [startHour, startMin] = timeRange.start.split(':').map(Number);
        const [endHour, endMin] = timeRange.end.split(':').map(Number);

        const dayStart = new Date(currentDate);
        dayStart.setHours(startHour, startMin, 0, 0);

        const dayEnd = new Date(currentDate);
        dayEnd.setHours(endHour, endMin, 0, 0);

        // Generate slots within this time range
        let slotStart = new Date(dayStart);
        while (slotStart.getTime() + duration * 60 * 1000 <= dayEnd.getTime()) {
          const slotEnd = new Date(slotStart.getTime() + duration * 60 * 1000);

          slots.push({
            start: new Date(slotStart),
            end: new Date(slotEnd),
            remaining: 0, // Will be calculated later
            slotKey: this.generateSlotKey(null, null, null, slotStart),
            staffId: null,
          });

          slotStart = new Date(slotStart.getTime() + step * 60 * 1000);
        }
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return slots;
  }

  private async applyManualAvailability(salonId: string, baseSlots: AvailabilitySlot[], staffId?: string): Promise<AvailabilitySlot[]> {
    // Get manual availability overrides
    const overrides = await this.prisma.manualAvailability.findMany({
      where: {
        salonId,
        ...(staffId && { staffId }),
        OR: [
          { staffId: null }, // Salon-wide overrides
          ...(staffId ? [{ staffId }] : []), // Staff-specific overrides
        ],
      },
    });

    let adjustedSlots = [...baseSlots];

    for (const override of overrides) {
      const overrideStart = new Date(override.startTs);
      const overrideEnd = new Date(override.endTs);

      if (override.type === AvailabilityType.block) {
        // Remove slots that fall within blocked time
        adjustedSlots = adjustedSlots.filter(slot =>
          !(slot.start >= overrideStart && slot.end <= overrideEnd)
        );
      } else if (override.type === AvailabilityType.available) {
        // Add additional slots for available time (if outside normal hours)
        // This is simplified - in production you'd generate proper slots
        // within the available time range
      }
    }

    return adjustedSlots;
  }

  private async calculateRemainingCapacity(
    salonId: string,
    slots: AvailabilitySlot[],
    serviceId?: string,
    staffId?: string,
    capacity = 1
  ): Promise<AvailabilitySlot[]> {
    if (slots.length === 0) return slots;

    const startTime = new Date(Math.min(...slots.map(s => s.start.getTime())));
    const endTime = new Date(Math.max(...slots.map(s => s.end.getTime())));

    // Get existing bookings that overlap with our time slots
    const existingBookings = await this.prisma.booking.findMany({
      where: {
        salonId,
        status: 'booked',
        slotStart: { gte: startTime },
        slotEnd: { lte: endTime },
        ...(serviceId && { serviceId }),
        ...(staffId && { staffId }),
      },
      select: {
        slotStart: true,
        slotEnd: true,
        partySize: true,
      },
    });

    // Calculate remaining capacity for each slot
    return slots.map(slot => {
      const overlappingBookings = existingBookings.filter(booking =>
        this.doSlotsOverlap(
          slot.start,
          slot.end,
          new Date(booking.slotStart),
          new Date(booking.slotEnd)
        )
      );

      const bookedCapacity = overlappingBookings.reduce((sum, booking) => sum + booking.partySize, 0);
      const remaining = Math.max(0, capacity - bookedCapacity);

      return {
        ...slot,
        remaining,
        slotKey: this.generateSlotKey(salonId, serviceId, staffId, slot.start),
      };
    });
  }

  private doSlotsOverlap(start1: Date, end1: Date, start2: Date, end2: Date): boolean {
    return start1 < end2 && start2 < end1;
  }

  private generateSlotKey(salonId?: string, serviceId?: string, staffId?: string, startTime?: Date): string {
    const keyComponents = [
      salonId || 'null',
      serviceId || 'null',
      staffId || 'null',
      startTime ? startTime.toISOString() : 'null'
    ].join('|');

    return crypto.createHash('sha1').update(keyComponents).digest('hex');
  }

  // Manual Availability Management
  async createManualAvailability(salonId: string, dto: CreateManualAvailabilityDto, userId: string, userRole: Role) {
    await this.verifyAccess(salonId, userId, userRole);

    const startTs = new Date(dto.startTs);
    const endTs = new Date(dto.endTs);

    if (startTs >= endTs) {
      throw new BadRequestException('startTs must be before endTs');
    }

    // Verify staff belongs to salon if staffId provided
    if (dto.staffId) {
      const staff = await this.prisma.staff.findFirst({
        where: { id: dto.staffId, salonId },
      });

      if (!staff) {
        throw new BadRequestException('Staff member does not belong to this salon');
      }
    }

    const availability = await this.prisma.manualAvailability.create({
      data: {
        salonId,
        staffId: dto.staffId,
        startTs,
        endTs,
        type: dto.type,
        reason: dto.reason,
      },
      include: {
        staff: {
          select: { id: true, name: true },
        },
      },
    });

    return availability;
  }

  async getManualAvailability(salonId: string, staffId?: string) {
    const where: any = { salonId };
    if (staffId) {
      where.staffId = staffId;
    }

    const availability = await this.prisma.manualAvailability.findMany({
      where,
      include: {
        staff: {
          select: { id: true, name: true },
        },
      },
      orderBy: { startTs: 'asc' },
    });

    return availability;
  }

  async updateManualAvailability(id: string, dto: UpdateManualAvailabilityDto, userId: string, userRole: Role) {
    const availability = await this.prisma.manualAvailability.findUnique({
      where: { id },
      include: { salon: true },
    });

    if (!availability) {
      throw new NotFoundException('Manual availability not found');
    }

    await this.verifyAccess(availability.salonId, userId, userRole);

    const updateData: any = { ...dto };
    if (dto.startTs) updateData.startTs = new Date(dto.startTs);
    if (dto.endTs) updateData.endTs = new Date(dto.endTs);

    const updatedAvailability = await this.prisma.manualAvailability.update({
      where: { id },
      data: updateData,
      include: {
        staff: {
          select: { id: true, name: true },
        },
      },
    });

    return updatedAvailability;
  }

  async deleteManualAvailability(id: string, userId: string, userRole: Role) {
    const availability = await this.prisma.manualAvailability.findUnique({
      where: { id },
      include: { salon: true },
    });

    if (!availability) {
      throw new NotFoundException('Manual availability not found');
    }

    await this.verifyAccess(availability.salonId, userId, userRole);

    await this.prisma.manualAvailability.delete({
      where: { id },
    });

    return { message: 'Manual availability deleted successfully' };
  }

  private async verifyAccess(salonId: string, userId: string, userRole: Role) {
    if (userRole === Role.super_admin) return;

    const salon = await this.prisma.salon.findFirst({
      where: {
        id: salonId,
        ownerId: userId,
      },
    });

    if (!salon) {
      throw new ForbiddenException('Access denied');
    }
  }
}