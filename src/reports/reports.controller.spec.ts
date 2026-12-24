import { Test, TestingModule } from '@nestjs/testing';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { Role } from '../common/enums/role.enum';

describe('ReportsController', () => {
  let controller: ReportsController;
  const reportsService = {
    getAllReports: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [{ provide: ReportsService, useValue: reportsService }],
    }).compile();

    controller = module.get<ReportsController>(ReportsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('scopes report listing to the logged-in center', async () => {
    reportsService.getAllReports.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 10,
    });

    await controller.getReports(
      { user: { id: 'center-1', role: Role.Center } } as any,
      '1',
      '10',
    );

    expect(reportsService.getAllReports).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      status: undefined,
      emergencyType: undefined,
      severity: undefined,
      unassigned: false,
      centerId: 'center-1',
    });
  });

  it('does not center-scope admins', async () => {
    reportsService.getAllReports.mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 10,
    });

    await controller.getReports(
      { user: { id: 'admin-1', role: Role.Admin } } as any,
      '1',
      '10',
    );

    expect(reportsService.getAllReports).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      status: undefined,
      emergencyType: undefined,
      severity: undefined,
      unassigned: false,
      centerId: undefined,
    });
  });
});
