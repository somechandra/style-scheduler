import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ServicesService } from './services.service';
import {
  CreateServiceDto,
  UpdateServiceDto,
  ServiceFilterDto,
  ServiceResponseDto,
} from './dto/service.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Services')
@Controller('salons/:salonId/services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new service for salon' })
  @ApiResponse({ status: 201, description: 'Service created successfully', type: ServiceResponseDto })
  async create(
    @Param('salonId') salonId: string,
    @Body() createServiceDto: CreateServiceDto,
    @Request() req,
  ) {
    return this.servicesService.create(salonId, createServiceDto, req.user.id, req.user.role);
  }

  @Get()
  @ApiOperation({ summary: 'Get all services for a salon' })
  @ApiResponse({ status: 200, description: 'Services retrieved successfully', type: [ServiceResponseDto] })
  async findAll(@Param('salonId') salonId: string, @Query() filter: ServiceFilterDto) {
    return this.servicesService.findAll(salonId, filter);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get service by ID' })
  @ApiResponse({ status: 200, description: 'Service found', type: ServiceResponseDto })
  @ApiResponse({ status: 404, description: 'Service not found' })
  async findOne(@Param('salonId') salonId: string, @Param('id') id: string) {
    return this.servicesService.findOne(salonId, id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update service' })
  @ApiResponse({ status: 200, description: 'Service updated successfully', type: ServiceResponseDto })
  async update(
    @Param('salonId') salonId: string,
    @Param('id') id: string,
    @Body() updateServiceDto: UpdateServiceDto,
    @Request() req,
  ) {
    return this.servicesService.update(salonId, id, updateServiceDto, req.user.id, req.user.role);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Deactivate service' })
  @ApiResponse({ status: 200, description: 'Service deactivated successfully' })
  async remove(
    @Param('salonId') salonId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.servicesService.remove(salonId, id, req.user.id, req.user.role);
  }
}