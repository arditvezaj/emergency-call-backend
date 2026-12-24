import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '../common/enums/role.enum';
import { ReportsService } from './reports.service';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('ReportsService', () => {
  let service: ReportsService;
  let insertedReport: Record<string, unknown>;
  const supabaseService = {
    getClient: jest.fn(),
  };
  const notificationsService = {
    createForReport: jest.fn(),
    publishReport: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    insertedReport = {};

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: SupabaseService, useValue: supabaseService },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('filters all reports by centerId when provided', async () => {
    const query = {
      select: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      ilike: jest.fn().mockReturnThis(),
      then: jest.fn((resolve) => resolve({ data: [], error: null, count: 0 })),
    };

    supabaseService.getClient.mockReturnValue({
      from: jest.fn().mockReturnValue(query),
    });

    await service.getAllReports({
      page: 1,
      limit: 10,
      centerId: 'center-1',
    });

    expect(query.eq).toHaveBeenCalledWith('centerId', 'center-1');
  });

  function createThenableQuery<T>(result: T) {
    return {
      select: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      ilike: jest.fn().mockReturnThis(),
      then: jest.fn((resolve) => resolve(result)),
    };
  }

  function mockCreateReportSupabase(
    centers: {
      id: string;
      latitude: number | null;
      longitude: number | null;
    }[],
  ) {
    const centerQuery = createThenableQuery({
      data: centers,
      error: null,
    });

    const reportsQuery = {
      insert: jest.fn((payload: Record<string, unknown>[]) => {
        insertedReport = payload[0];
        return reportsQuery;
      }),
      select: jest.fn().mockReturnThis(),
      single: jest.fn(() =>
        Promise.resolve({
          data: { id: 'report-1', ...insertedReport },
          error: null,
        }),
      ),
    };

    const client = {
      from: jest.fn((table: string) => {
        if (table === 'users') return centerQuery;
        if (table === 'reports') return reportsQuery;
        if (table === 'report_events')
          return { insert: jest.fn().mockResolvedValue({ error: null }) };
        throw new Error(`Unexpected table: ${table}`);
      }),
    };

    supabaseService.getClient.mockReturnValue(client);

    return { centerQuery, reportsQuery };
  }

  it('assigns a report to the nearest center with the same emergency type', async () => {
    const { centerQuery } = mockCreateReportSupabase([
      { id: 'far-fire-center', latitude: 42.5, longitude: 20.5 },
      { id: 'near-fire-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'Fire',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Fire nearby',
    });

    expect(centerQuery.eq).toHaveBeenCalledWith('role', 'center');
    expect(centerQuery.eq).toHaveBeenCalledWith('isActive', true);
    expect(centerQuery.eq).toHaveBeenCalledWith('centerType', 'fire');
    expect(insertedReport.centerId).toBe('near-fire-center');
  });

  it('maps crash reports to police centers', async () => {
    const { centerQuery } = mockCreateReportSupabase([
      { id: 'police-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'crash',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Car crash nearby',
    });

    expect(centerQuery.eq).toHaveBeenCalledWith('centerType', 'police');
    expect(insertedReport.centerId).toBe('police-center');
  });

  it('maps medical reports to ambulance centers', async () => {
    const { centerQuery } = mockCreateReportSupabase([
      { id: 'ambulance-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'medical',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Medical emergency nearby',
    });

    expect(centerQuery.eq).toHaveBeenCalledWith('centerType', 'ambulance');
    expect(insertedReport.centerId).toBe('ambulance-center');
  });

  it('maps rescue reports to fire centers', async () => {
    const { centerQuery } = mockCreateReportSupabase([
      { id: 'fire-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'rescue',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Rescue needed nearby',
    });

    expect(centerQuery.eq).toHaveBeenCalledWith('centerType', 'fire');
    expect(insertedReport.centerId).toBe('fire-center');
  });

  it('maps violence reports to police centers', async () => {
    const { centerQuery } = mockCreateReportSupabase([
      { id: 'police-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'violence',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Violence reported nearby',
    });

    expect(centerQuery.eq).toHaveBeenCalledWith('centerType', 'police');
    expect(insertedReport.centerId).toBe('police-center');
  });

  it('assigns a far matching center when it is the only matching center', async () => {
    mockCreateReportSupabase([
      { id: 'only-fire-center', latitude: 46.0, longitude: 22.0 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'Fire',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Fire nearby',
    });

    expect(insertedReport.centerId).toBe('only-fire-center');
  });

  it('ignores a client-provided centerId and uses automatic dispatch', async () => {
    mockCreateReportSupabase([
      { id: 'automatic-fire-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      centerId: 'manual-center',
      emergencyType: 'Fire',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Fire nearby',
    });

    expect(insertedReport.centerId).toBe('automatic-fire-center');
  });

  it('does not assign a center when no same-type center exists', async () => {
    mockCreateReportSupabase([]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'Fire',
      latitude: 41.3275,
      longitude: 19.8187,
      locationAddress: '123 Main St',
      details: 'Fire nearby',
    });

    expect(insertedReport).not.toHaveProperty('centerId');
  });

  it('leaves a report without a real location unassigned', async () => {
    mockCreateReportSupabase([
      { id: 'fire-center', latitude: 41.328, longitude: 19.819 },
    ]);

    await service.createEmergencyReport('user-1', {
      emergencyType: 'Fire',
      latitude: 0,
      longitude: 0,
      locationAddress: 'Location permission denied',
      details: '',
    });

    expect(insertedReport).not.toHaveProperty('centerId');
    expect(notificationsService.createForReport).toHaveBeenCalled();
  });

  it.each([
    [Role.Center, 'centerId'],
    [Role.User, 'userId'],
  ])('only lets a %s touch reports matching %s', async (role, column) => {
    const query = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
    };
    supabaseService.getClient.mockReturnValue({ from: () => query });

    await expect(
      service.updateReport('report-1', { note: 'x' }, { id: 'me', role }),
    ).rejects.toThrow('Report not found');
    expect(query.eq).toHaveBeenCalledWith(column, 'me');
  });
});
