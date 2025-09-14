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
  ParseBoolPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { CreateStaffDto, UpdateStaffDto, StaffResponseDto } from './dto/staff.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Staff')
@Controller('salons/:salonId/staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add new staff member to salon' })
  @ApiResponse({ status: 201, description: 'Staff member created successfully', type: StaffResponseDto })
  async create(
    @Param('salonId') salonId: string,
    @Body() createStaffDto: CreateStaffDto,
    @Request() req,
  ) {
    return this.staffService.create(salonId, createStaffDto, req.user.id, req.user.role);
  }

  @Get()
  @ApiOperation({ summary: 'Get all staff members for a salon' })
  @ApiQuery({ name: 'active', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Staff members retrieved successfully', type: [StaffResponseDto] })
  async findAll(
    @Param('salonId') salonId: string,
    @Query('active', new ParseBoolPipe({ optional: true })) active = true,
  ) {
    return this.staffService.findAll(salonId, active);
  }

  @Get('available')
  @ApiOperation({ summary: 'Get available staff members for a service' })
  @ApiQuery({ name: 'serviceId', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Available staff retrieved successfully' })
  async getAvailableStaff(
    @Param('salonId') salonId: string,
    @Query('serviceId') serviceId?: string,
  ) {
    return this.staffService.getAvailableStaff(salonId, serviceId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get staff member by ID' })
  @ApiResponse({ status: 200, description: 'Staff member found', type: StaffResponseDto })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  async findOne(@Param('salonId') salonId: string, @Param('id') id: string) {
    return this.staffService.findOne(salonId, id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update staff member' })
  @ApiResponse({ status: 200, description: 'Staff member updated successfully', type: StaffResponseDto })
  async update(
    @Param('salonId') salonId: string,
    @Param('id') id: string,
    @Body() updateStaffDto: UpdateStaffDto,
    @Request() req,
  ) {
    return this.staffService.update(salonId, id, updateStaffDto, req.user.id, req.user.role);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Deactivate staff member' })
  @ApiResponse({ status: 200, description: 'Staff member deactivated successfully' })
  async remove(
    @Param('salonId') salonId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.staffService.remove(salonId, id, req.user.id, req.user.role);
  }
}