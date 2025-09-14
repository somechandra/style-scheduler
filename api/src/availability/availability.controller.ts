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
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AvailabilityService } from './availability.service';
import {
  GetAvailabilityDto,
  CreateManualAvailabilityDto,
  UpdateManualAvailabilityDto,
  AvailabilityResponse,
  ManualAvailabilityResponse,
} from './dto/availability.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Availability')
@Controller('salons/:salonId/availability')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get()
  @ApiOperation({ summary: 'Get available time slots for a salon/service' })
  @ApiQuery({ name: 'dateFrom', type: String, example: '2024-01-15' })
  @ApiQuery({ name: 'dateTo', type: String, example: '2024-01-21' })
  @ApiQuery({ name: 'serviceId', required: false, type: String })
  @ApiQuery({ name: 'staffId', required: false, type: String })
  @ApiQuery({ name: 'step', required: false, type: Number, description: 'Slot step in minutes' })
  @ApiResponse({ status: 200, description: 'Available slots retrieved successfully', type: AvailabilityResponse })
  async getAvailability(
    @Param('salonId') salonId: string,
    @Query() dto: GetAvailabilityDto,
  ) {
    return this.availabilityService.getAvailability(salonId, dto);
  }

  @Get('manual')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get manual availability overrides' })
  @ApiQuery({ name: 'staffId', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Manual availability retrieved successfully', type: [ManualAvailabilityResponse] })
  async getManualAvailability(
    @Param('salonId') salonId: string,
    @Query('staffId') staffId?: string,
  ) {
    return this.availabilityService.getManualAvailability(salonId, staffId);
  }

  @Post('manual')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create manual availability override' })
  @ApiResponse({ status: 201, description: 'Manual availability created successfully', type: ManualAvailabilityResponse })
  async createManualAvailability(
    @Param('salonId') salonId: string,
    @Body() dto: CreateManualAvailabilityDto,
    @Request() req,
  ) {
    return this.availabilityService.createManualAvailability(salonId, dto, req.user.id, req.user.role);
  }

  @Patch('manual/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update manual availability override' })
  @ApiResponse({ status: 200, description: 'Manual availability updated successfully', type: ManualAvailabilityResponse })
  async updateManualAvailability(
    @Param('id') id: string,
    @Body() dto: UpdateManualAvailabilityDto,
    @Request() req,
  ) {
    return this.availabilityService.updateManualAvailability(id, dto, req.user.id, req.user.role);
  }

  @Delete('manual/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete manual availability override' })
  @ApiResponse({ status: 200, description: 'Manual availability deleted successfully' })
  async deleteManualAvailability(@Param('id') id: string, @Request() req) {
    return this.availabilityService.deleteManualAvailability(id, req.user.id, req.user.role);
  }
}