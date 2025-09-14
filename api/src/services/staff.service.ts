import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffDto, UpdateStaffDto } from './dto/staff.dto';
import { Role, SalonStatus } from '@prisma/client';

@Injectable()
export class StaffService {
  constructor(private prisma: PrismaService) {}

  async create(salonId: string, dto: CreateStaffDto, userId: string, userRole: Role) {
    await this.verifyAccess(salonId, userId, userRole);

    const staff = await this.prisma.staff.create({
      data: {
        ...dto,
        salonId,
        specialties: dto.specialties || [],
      },
      include: {
        services: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                category: true,
                durationMinutes: true,
                priceCents: true,
              },
            },
          },
        },
      },
    });

    return {
      ...staff,
      services: staff.services.map(s => s.service),
    };
  }

  async findAll(salonId: string, active = true) {
    const staff = await this.prisma.staff.findMany({
      where: {
        salonId,
        active,
      },
      include: {
        services: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                category: true,
                durationMinutes: true,
                priceCents: true,
                active: true,
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return staff.map(s => ({
      ...s,
      services: s.services
        .filter(service => service.service.active)
        .map(service => service.service),
    }));
  }

  async findOne(salonId: string, id: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id, salonId },
      include: {
        services: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                category: true,
                durationMinutes: true,
                priceCents: true,
                active: true,
              },
            },
          },
        },
      },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    return {
      ...staff,
      services: staff.services
        .filter(service => service.service.active)
        .map(service => service.service),
    };
  }

  async update(salonId: string, id: string, dto: UpdateStaffDto, userId: string, userRole: Role) {
    await this.verifyAccess(salonId, userId, userRole);

    const staff = await this.prisma.staff.findFirst({
      where: { id, salonId },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    const updatedStaff = await this.prisma.staff.update({
      where: { id },
      data: dto,
      include: {
        services: {
          include: {
            service: {
              select: {
                id: true,
                name: true,
                category: true,
                durationMinutes: true,
                priceCents: true,
                active: true,
              },
            },
          },
        },
      },
    });

    return {
      ...updatedStaff,
      services: updatedStaff.services
        .filter(service => service.service.active)
        .map(service => service.service),
    };
  }

  async remove(salonId: string, id: string, userId: string, userRole: Role) {
    await this.verifyAccess(salonId, userId, userRole);

    const staff = await this.prisma.staff.findFirst({
      where: { id, salonId },
    });

    if (!staff) {
      throw new NotFoundException('Staff member not found');
    }

    // Check if staff has active bookings
    const activeBookings = await this.prisma.booking.count({
      where: {
        staffId: id,
        status: { in: ['booked'] },
        slotStart: { gt: new Date() },
      },
    });

    if (activeBookings > 0) {
      throw new BadRequestException('Cannot deactivate staff member with active future bookings');
    }

    // Soft delete by setting active to false
    await this.prisma.staff.update({
      where: { id },
      data: { active: false },
    });

    return { message: 'Staff member deactivated successfully' };
  }

  async getAvailableStaff(salonId: string, serviceId?: string) {
    let whereClause: any = {
      salonId,
      active: true,
    };

    // If service specified, only return staff who can provide that service
    if (serviceId) {
      whereClause.services = {
        some: {
          serviceId,
        },
      };
    }

    const staff = await this.prisma.staff.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        bio: true,
        specialties: true,
      },
      orderBy: { name: 'asc' },
    });

    return staff;
  }

  private async verifyAccess(salonId: string, userId: string, userRole: Role) {
    if (userRole === Role.super_admin) return;

    const salon = await this.prisma.salon.findFirst({
      where: {
        id: salonId,
        ownerId: userId,
        status: SalonStatus.approved,
      },
    });

    if (!salon) {
      throw new ForbiddenException('Access denied or salon not found');
    }
  }
}