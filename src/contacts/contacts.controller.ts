import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/users.service';

@ApiTags('Contacts')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all contacts for the logged-in user' })
  @ApiResponse({ status: 200, description: 'Returns list of contacts' })
  async getContacts(@Request() req: { user: Omit<User, 'password'> }) {
    const contacts = await this.contactsService.getContacts(req.user.id);
    return { success: true, data: contacts };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new contact for the logged-in user' })
  @ApiResponse({ status: 201, description: 'Contact created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createContact(
    @Request() req: { user: Omit<User, 'password'> },
    @Body() dto: CreateContactDto,
  ) {
    const contact = await this.contactsService.createContact(req.user.id, dto);
    return { success: true, data: contact };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a contact by ID' })
  @ApiResponse({ status: 200, description: 'Contact deleted successfully' })
  @ApiResponse({ status: 404, description: 'Contact not found' })
  async deleteContact(
    @Request() req: { user: Omit<User, 'password'> },
    @Param('id', ParseUUIDPipe) contactId: string,
  ) {
    return this.contactsService.deleteContact(req.user.id, contactId);
  }
}
