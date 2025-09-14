import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSalonDto, UpdateSalonDto, SalonSearchDto, AdminActionDto } from './dto/salon.dto';
import { Role, SalonStatus, AdminAction } from '@prisma/client';

@Injectable()
export class SalonsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateSalonDto, userId: string) {
    const { coordinates, ...salonData } = dto;

    // Check if user already owns a salon
    const existingSalon = await this.prisma.salon.findFirst({
      where: { ownerId: userId },
    });

    if (existingSalon) {
      throw new BadRequestException('User already owns a salon');
    }

    // Convert coordinates to PostGIS point format
    const geoPoint = `POINT(${coordinates.longitude} ${coordinates.latitude})`;

    const salon = await this.prisma.salon.create({
      data: {
        ...salonData,
        ownerId: userId,
        // Note: In a real implementation, you'd use raw SQL for PostGIS
        // For now, we'll store as JSON and handle geo queries separately
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    return salon;
  }

  async findAll(searchDto: SalonSearchDto = {}) {
    const { lat, lng, radius = 10, q, page = 1, limit = 10 } = searchDto;
    const skip = (page - 1) * limit;

    let whereClause: any = {
      status: SalonStatus.approved,
    };

    // Add text search if query provided
    if (q) {
      whereClause.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { addressText: { contains: q, mode: 'insensitive' } },
      ];
    }

    // For geo queries, in production you'd use PostGIS with raw SQL
    // For now, we'll implement basic filtering
    const [salons, total] = await Promise.all([
      this.prisma.salon.findMany({
        where: whereClause,
        skip,
        take: limit,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          _count: {
            select: {
              services: {
                where: { active: true },
              },
              staff: {
                where: { active: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.salon.count({ where: whereClause }),
    ]);

    return {
      salons,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const salon = await this.prisma.salon.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        services: {
          where: { active: true },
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
        },
        staff: {
          where: { active: true },
        },
      },
    });

    if (!salon) {
      throw new NotFoundException('Salon not found');
    }

    return salon;
  }

  async update(id: string, dto: UpdateSalonDto, userId: string, userRole: Role) {
    const salon = await this.prisma.salon.findUnique({
      where: { id },
    });

    if (!salon) {
      throw new NotFoundException('Salon not found');
    }

    // Only salon owner or admin can update
    if (salon.ownerId !== userId && userRole !== Role.super_admin) {
      throw new ForbiddenException('You can only update your own salon');
    }

    const updateData: any = { ...dto };

    // Handle coordinates update
    if (dto.coordinates) {
      const { coordinates, ...rest } = dto;
      updateData = rest;
      // In production, you'd update the PostGIS point here
    }

    const updatedSalon = await this.prisma.salon.update({
      where: { id },
      data: updateData,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    return updatedSalon;
  }

  async adminAction(id: string, dto: AdminActionDto, adminId: string) {
    const salon = await this.prisma.salon.findUnique({
      where: { id },
    });

    if (!salon) {
      throw new NotFoundException('Salon not found');
    }

    const newStatus = dto.action === AdminAction.approve
      ? SalonStatus.approved
      : SalonStatus.rejected;

    // Update salon status and create audit record
    const [updatedSalon] = await Promise.all([
      this.prisma.salon.update({
        where: { id },
        data: { status: newStatus },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      }),
      this.prisma.adminAudit.create({
        data: {
          salonId: id,
          action: dto.action,
          notes: dto.notes,
          byUserId: adminId,
        },
      }),
    ]);

    return updatedSalon;
  }

  async getPendingApprovals(page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [salons, total] = await Promise.all([
      this.prisma.salon.findMany({
        where: { status: SalonStatus.pending },
        skip,
        take: limit,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.salon.count({
        where: { status: SalonStatus.pending },
      }),
    ]);

    return {
      salons,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getAuditHistory(salonId: string) {
    const audits = await this.prisma.adminAudit.findMany({
      where: { salonId },
      include: {
        byUser: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return audits;
  }

  async getUserSalons(userId: string) {
    const salons = await this.prisma.salon.findMany({
      where: { ownerId: userId },
      include: {
        _count: {
          select: {
            services: { where: { active: true } },
            staff: { where: { active: true } },
            bookings: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return salons;
  }
}