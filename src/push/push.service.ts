import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { dbException } from '../common/db-error';
import { PushEvent, PushLanguage, pushText } from './push-messages';

const EXPO_API = 'https://exp.host/--/api/v2/push';
/** Expo accepts at most this many messages in one request. */
const BATCH_SIZE = 100;
const RETRY_DELAYS_MS = [1000, 4000];
/** Expo recommends asking for delivery results after 15 minutes. */
const RECEIPT_DELAY_MS = 15 * 60_000;
/** Must match the channel the app creates on Android. */
const ANDROID_CHANNEL = 'reports';

/** An Expo push ticket or receipt. */
interface PushResult {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

/** Sends push notifications to the phones of app users through Expo. */
@Injectable()
export class PushService implements OnModuleDestroy {
  private readonly logger = new Logger(PushService.name);
  private readonly receiptTimers = new Set<NodeJS.Timeout>();

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  onModuleDestroy() {
    for (const timer of this.receiptTimers) clearTimeout(timer);
  }

  /** A phone belongs to whoever signed in on it last. */
  async register(userId: string, token: string, language: PushLanguage) {
    const { error } = await this.tokens.upsert({
      token,
      userId,
      language,
      updatedAt: new Date().toISOString(),
    });
    if (error) throw dbException(error, 'Failed to register for notifications');
    return { message: 'Registered for push notifications' };
  }

  async unregister(userId: string, token: string) {
    const { error } = await this.tokens
      .delete()
      .eq('token', token)
      .eq('userId', userId);
    if (error) throw dbException(error, 'Failed to stop notifications');
    return { message: 'Push notifications stopped' };
  }

  /** Never throws: the same news is also in the app. */
  async sendReportUpdate(userId: string, reportId: string, event: PushEvent) {
    try {
      const { data, error } = await this.tokens
        .select('token, language')
        .eq('userId', userId);
      if (error) throw new Error(error.message);

      const messages = (data as { token: string; language: string }[]).map(
        ({ token, language }) => ({
          to: token,
          ...pushText(event, language),
          data: { reportId },
          sound: 'default',
          priority: 'high',
          channelId: ANDROID_CHANNEL,
        }),
      );
      for (let i = 0; i < messages.length; i += BATCH_SIZE) {
        await this.sendBatch(messages.slice(i, i + BATCH_SIZE));
      }
    } catch (error) {
      this.logger.error(
        `Push for report ${reportId} failed: ${(error as Error).message}`,
      );
    }
  }

  private get tokens() {
    return this.supabaseService.getClient().from('push_tokens');
  }

  private async sendBatch(messages: { to: string }[]) {
    // Tickets come back in the order of the messages
    const tickets = await this.post<PushResult[]>('send', messages);
    const sent = new Map<string, string>();
    const gone: string[] = [];
    tickets.forEach((ticket, i) => {
      if (ticket.id) sent.set(ticket.id, messages[i].to);
      if (this.isGone(ticket)) gone.push(messages[i].to);
    });
    await this.forget(gone);
    if (sent.size === 0) return;

    const timer = setTimeout(() => {
      this.receiptTimers.delete(timer);
      void this.checkReceipts(sent);
    }, RECEIPT_DELAY_MS);
    timer.unref();
    this.receiptTimers.add(timer);
  }

  /** Finds phones that removed the app, and problems such as bad credentials. */
  private async checkReceipts(sent: Map<string, string>) {
    try {
      const receipts = await this.post<Record<string, PushResult>>(
        'getReceipts',
        { ids: [...sent.keys()] },
      );
      const gone = Object.entries(receipts)
        .filter(([, receipt]) => this.isGone(receipt))
        .map(([id]) => sent.get(id) as string);
      await this.forget(gone);
    } catch (error) {
      this.logger.error(`Push receipts failed: ${(error as Error).message}`);
    }
  }

  private isGone({ status, message, details }: PushResult) {
    if (status !== 'error') return false;
    if (details?.error === 'DeviceNotRegistered') return true;
    this.logger.error(`Push rejected (${details?.error}): ${message}`);
    return false;
  }

  private async forget(tokens: string[]) {
    if (tokens.length === 0) return;
    const { error } = await this.tokens.delete().in('token', tokens);
    if (error) {
      this.logger.error(`Failed to remove old push tokens: ${error.message}`);
    }
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const accessToken = this.configService.get<string>('EXPO_ACCESS_TOKEN');
    for (let attempt = 0; ; attempt++) {
      let problem: string;
      const res = await fetch(`${EXPO_API}/${path}`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      }).catch((error: Error) => error);
      if (res instanceof Response) {
        if (res.ok) return ((await res.json()) as { data: T }).data;
        problem = `Expo answered ${res.status}: ${await res.text()}`;
        // Anything else stays wrong however often it is repeated
        if (res.status !== 429 && res.status < 500) throw new Error(problem);
      } else {
        problem = res.message;
      }
      if (attempt >= RETRY_DELAYS_MS.length) throw new Error(problem);
      const delay = RETRY_DELAYS_MS[attempt];
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
