import { describe, expect, test } from "bun:test";
import { RedisStreams, STREAMS } from "../src/index.ts";

class FakeRedis {
  messages: Array<{ id: string; message: { payload: string } }> = [];
  async xGroupCreate(): Promise<void> {}
  xAdd = async (_stream: string, _id: string, message: { payload: string }): Promise<string> => { const id = `${this.messages.length + 1}-0`; this.messages.push({ id, message }); return id; };
  xReadGroup = async (): Promise<Array<{ messages: Array<{ id: string; message: { payload: string } }> }> | null> => [{ messages: this.messages }];
  async xAck(): Promise<number> { return 1; }
}

describe("Redis Streams", () => {
  test("publishes, reads, and acknowledges typed messages", async () => {
    const streams = new RedisStreams(new FakeRedis() as never);
    await streams.ensureGroup(STREAMS.prices, "engine");
    const id = await streams.publish(STREAMS.prices, { type: "price.tick", markPrice: "10000" });
    const records = await streams.read<{ type: string; markPrice: string }>(STREAMS.prices, { group: "engine", consumer: "worker" });
    await streams.acknowledge(STREAMS.prices, "engine", id);
    expect(records).toHaveLength(1);
    expect(records[0]?.message.markPrice).toBe("10000");
  });
});
