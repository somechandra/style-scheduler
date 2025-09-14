import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto, UpdateServiceDto, ServiceFilterDto } from './dto/service.dto';
import { Role, SalonStatus } from '@prisma/client';

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  async create(salonId: string, dto: CreateServiceDto, userId: string, userRole: Role) {
    // Verify salon ownership or admin privileges
    await this.verifyAccess(salonId, userId, userRole);

    const { staffIds, ...serviceData } = dto;

    // Verify staff members belong to the salon if provided
    if (staffIds && staffIds.length > 0) {
      const staffCount = await this.prisma.staff.count({
        where: {
          id: { in: staffIds },
          salonId,
          active: true,
        },
      });

      if (staffCount !== staffIds.length) {
        throw new BadRequestException('Some staff members do not belong to this salon or are inactive');
      }
    }

    const service = await this.prisma.service.create({
      data: {
        ...serviceData,
        salonId,
      },
      include: {
        staff: {
          include: {
            staff: {
              select: {
                id: true,
                name: true,
                bio: true,
                specialties: true,
              },
            },
          },
        },
      },
    });

    // Create staff associations if provided
    if (staffIds && staffIds.length > 0) {
      await this.prisma.serviceStaff.createMany({
        data: staffIds.map(staffId => ({
          serviceId: service.id,
          staffId,
        })),
      });

      // Refetch with staff included
      return this.findOne(salonId, service.id);
    }

    return service;
  }

  async findAll(salonId: string, filter: ServiceFilterDto = {}) {
    const { category, minPrice, maxPrice, maxDuration, active = true } = filter;

    let whereClause: any = {
      salonId,
      active,
    };

    if (category) {
      whereClause.category = category;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      whereClause.priceCents = {};
      if (minPrice !== undefined) whereClause.priceCents.gte = minPrice * 100; // Convert to cents
      if (maxPrice !== undefined) whereClause.priceCents.lte = maxPrice * 100;
    }

    if (maxDuration !== undefined) {
      whereClause.durationMinutes = { lte: maxDuration };
    }

    const services = await this.prisma.service.findMany({
      where: whereClause,
      include: {
        staff: {
          include: {
            staff: {
              select: {
                id: true,
                name: true,
                bio: true,
                specialties: true,
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return services.map(service => ({
      ...service,
      staff: service.staff.map(s => s.staff),
    }));
  }

  async findOne(salonId: string, id: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, salonId },
      include: {
        staff: {
          include: {
            staff: {
              select: {
                id: true,
                name: true,
                bio: true,
                specialties: true,
              },
            },
          },
        },
      },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    return {
      ...service,
      staff: service.staff.map(s => s.staff),
    };
  }

  async update(salonId: string, id: string, dto: UpdateServiceDto, userId: string, userRole: Role) {
    await this.verifyAccess(salonId, userId, userRole);

    const service = await this.prisma.service.findFirst({
      where: { id, salonId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    const { staffIds, ...updateData } = dto;

    // Update the service
    const updatedService = await this.prisma.service.update({
      where: { id },
      data: updateData,
    });

    // Handle staff associations if provided
    if (staffIds !== undefined) {
      // Remove existing associations
      await this.prisma.serviceStaff.deleteMany({
        where: { serviceId: id },
      });

      // Add new associations
      if (staffIds.length > 0) {
        // Verify staff members belong to the salon
        const staffCount = await this.prisma.staff.count({
          where: {
            id: { in: staffIds },
            salonId,
            active: true,
          },
        });

        if (staffCount !== staffIds.length) {
          throw new BadRequestException('Some staff members do not belong to this salon or are inactive');
        }

        await this.prisma.serviceStaff.createMany({
          data: staffIds.map(staffId => ({
            serviceId: id,
            staffId,
          })),
        });
      }
    }

    return this.findOne(salonId, id);
  }

  async remove(salonId: string, id: string, userId: string, userRole: Role) {
    await this.verifyAccess(salonId, userId, userRole);

    const service = await this.prisma.service.findFirst({
      where: { id, salonId },
    });

    if (!service) {
      throw new NotFoundException('Service not found');
    }

    // Check if service has active bookings
    const activeBookings = await this.prisma.booking.count({
      where: {
        serviceId: id,
        status: { in: ['booked'] },
        slotStart: { gt: new Date() },
      },
    });

    if (activeBookings > 0) {
      throw new BadRequestException('Cannot delete service with active future bookings');
    }

    // Soft delete by setting active to false
    await this.prisma.service.update({
      where: { id },
      data: { active: false },
    });

    return { message: 'Service deactivated successfully' };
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