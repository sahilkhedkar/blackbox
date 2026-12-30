import type { RedisClientType } from "redis";

export interface StreamRecord<T> { id: string; message: T; }
export interface StreamConsumerOptions { group: string; consumer: string; blockMs?: number; count?: number; }
interface RedisStreamBatch { messages: Array<{ id: string; message: Record<string, string> }>; }

export class RedisStreams {
  constructor(private readonly client: RedisClientType) {}

  async ensureGroup(stream: string, group: string): Promise<void> {
    try {
      await this.client.xGroupCreate(stream, group, "0", { MKSTREAM: true });
    } catch (error) {
      if (!String(error).includes("BUSYGROUP")) throw error;
    }
  }

  async publish<T extends object>(stream: string, message: T): Promise<string> {
    return this.client.xAdd(stream, "*", { payload: JSON.stringify(message) });
  }

  async read<T>(stream: string, options: StreamConsumerOptions): Promise<StreamRecord<T>[]> {
    const result = await this.client.xReadGroup(options.group, options.consumer, [{ key: stream, id: ">" }], { COUNT: options.count ?? 10, BLOCK: options.blockMs ?? 1000 }) as RedisStreamBatch[] | null;
    if (!result) return [];
    return result.flatMap((batch) => batch.messages.map((item) => ({ id: item.id, message: JSON.parse(item.message.payload ?? "null") as T })));
  }

  async acknowledge(stream: string, group: string, id: string): Promise<void> {
    await this.client.xAck(stream, group, id);
  }

  async moveToDeadLetter<T extends object>(source: string, deadLetter: string, record: StreamRecord<T>, error: Error): Promise<string> {
    return this.publish(deadLetter, { source, originalId: record.id, error: error.message, message: record.message });
  }
}

export const STREAMS = {
  prices: "blackbox:prices",
  orders: "blackbox:orders",
  engineEvents: "blackbox:engine-events",
  ledger: "blackbox:ledger",
  deadLetter: "blackbox:dead-letter"
} as const;
