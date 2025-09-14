import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SalonsService } from './salons.service';
import {
  CreateSalonDto,
  UpdateSalonDto,
  SalonSearchDto,
  AdminActionDto,
  SalonResponseDto,
  AdminAuditResponseDto,
} from './dto/salon.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Salons')
@Controller('salons')
export class SalonsController {
  constructor(private readonly salonsService: SalonsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.salon_admin, Role.customer)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register a new salon (pending approval)' })
  @ApiResponse({ status: 201, description: 'Salon registered successfully', type: SalonResponseDto })
  async create(@Body() createSalonDto: CreateSalonDto, @Request() req) {
    return this.salonsService.create(createSalonDto, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Search and discover salons' })
  @ApiQuery({ name: 'lat', required: false, type: Number })
  @ApiQuery({ name: 'lng', required: false, type: Number })
  @ApiQuery({ name: 'radius', required: false, type: Number })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Salons retrieved successfully' })
  async findAll(@Query() searchDto: SalonSearchDto) {
    return this.salonsService.findAll(searchDto);
  }

  @Get('my-salons')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user salons' })
  @ApiResponse({ status: 200, description: 'User salons retrieved successfully' })
  async getUserSalons(@Request() req) {
    return this.salonsService.getUserSalons(req.user.id);
  }

  @Get('pending-approvals')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get salons pending approval (Admin only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Pending salons retrieved successfully' })
  async getPendingApprovals(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 10,
  ) {
    return this.salonsService.getPendingApprovals(page, limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get salon by ID' })
  @ApiResponse({ status: 200, description: 'Salon found', type: SalonResponseDto })
  @ApiResponse({ status: 404, description: 'Salon not found' })
  async findOne(@Param('id') id: string) {
    return this.salonsService.findOne(id);
  }

  @Get(':id/audit-history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get salon audit history (Admin only)' })
  @ApiResponse({ status: 200, description: 'Audit history retrieved', type: [AdminAuditResponseDto] })
  async getAuditHistory(@Param('id') id: string) {
    return this.salonsService.getAuditHistory(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update salon information' })
  @ApiResponse({ status: 200, description: 'Salon updated successfully', type: SalonResponseDto })
  @ApiResponse({ status: 403, description: 'Forbidden - not salon owner' })
  @ApiResponse({ status: 404, description: 'Salon not found' })
  async update(
    @Param('id') id: string,
    @Body() updateSalonDto: UpdateSalonDto,
    @Request() req,
  ) {
    return this.salonsService.update(id, updateSalonDto, req.user.id, req.user.role);
  }

  @Post(':id/admin-action')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.super_admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve or reject salon (Admin only)' })
  @ApiResponse({ status: 200, description: 'Admin action completed successfully', type: SalonResponseDto })
  @ApiResponse({ status: 404, description: 'Salon not found' })
  async adminAction(
    @Param('id') id: string,
    @Body() adminActionDto: AdminActionDto,
    @Request() req,
  ) {
    return this.salonsService.adminAction(id, adminActionDto, req.user.id);
  }
}