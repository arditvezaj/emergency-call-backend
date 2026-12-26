import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { pushText } from './push-messages';
import { PushService } from './push.service';

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe('PushService', () => {
  const fetchMock = jest.spyOn(global, 'fetch');
  const removed: string[][] = [];
  let service: PushService;

  beforeEach(() => {
    jest.useFakeTimers();
    fetchMock.mockReset();
    removed.length = 0;
    const table = {
      select: () => ({
        eq: () => ({
          data: [
            { token: 'phone-1', language: 'en' },
            { token: 'phone-2', language: 'sq' },
          ],
          error: null,
        }),
      }),
      delete: () => ({
        in: (_column: string, tokens: string[]) => {
          removed.push(tokens);
          return { error: null };
        },
      }),
    };
    service = new PushService(
      {
        getClient: () => ({ from: () => table }),
      } as unknown as SupabaseService,
      { get: () => undefined } as unknown as ConfigService,
    );
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.useRealTimers();
  });

  const send = () =>
    service.sendReportUpdate('user-1', 'report-1', { status: 'In Progress' });

  it('sends one message per phone in its language', async () => {
    fetchMock.mockResolvedValue(
      reply(200, {
        data: [
          { status: 'ok', id: 'a' },
          { status: 'ok', id: 'b' },
        ],
      }),
    );
    await send();

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body).toMatchObject([
      { to: 'phone-1', title: 'Your report: In Progress' },
      { to: 'phone-2', title: 'Raporti yt: Në proces' },
    ]);
    expect(body[0].data).toEqual({ reportId: 'report-1' });
  });

  it('forgets phones that Expo no longer knows, also from late receipts', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(200, {
        data: [
          { status: 'error', details: { error: 'DeviceNotRegistered' } },
          { status: 'ok', id: 'b' },
        ],
      }),
    );
    await send();
    expect(removed).toEqual([['phone-1']]);

    fetchMock.mockResolvedValueOnce(
      reply(200, {
        data: {
          b: { status: 'error', details: { error: 'DeviceNotRegistered' } },
        },
      }),
    );
    await jest.advanceTimersByTimeAsync(15 * 60_000);
    expect(removed).toEqual([['phone-1'], ['phone-2']]);
  });

  it('retries outages but not rejected requests, and never throws', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    fetchMock.mockResolvedValueOnce(reply(503, {}));
    fetchMock.mockResolvedValueOnce(reply(200, { data: [] }));
    const sending = send();
    await jest.advanceTimersByTimeAsync(5000);
    await sending;
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(reply(400, {}));
    await expect(send()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('pushText', () => {
  it('falls back to Albanian for an unknown language', () => {
    expect(pushText('message', 'xx').title).toBe(
      'Mesazh i ri për raportin tënd',
    );
  });
});
