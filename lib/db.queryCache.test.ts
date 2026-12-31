/**
 * @jest-environment node
 */
import { withFreshReads } from "@/lib/cache/freshReads";

type Op = { operation: string; model: string; args: unknown; query: (a: unknown) => Promise<unknown> };
let mockAllOperations: (op: Op) => Promise<unknown>;

jest.mock("@prisma/client", () => ({
  PrismaClient: class {
    $extends(config: { query: { $allOperations: typeof mockAllOperations } }) {
      mockAllOperations = config.query.$allOperations;
      return this;
    }
    async $disconnect() {
      return undefined;
    }
  },
}));
jest.mock("@/lib/cache/redis", () => ({ bumpTenantCacheVersion: jest.fn() }));

/** Runs the same read twice and says how often it reached the database. */
async function hits(model: string, id: string, wrap: <T>(fn: () => Promise<T>) => Promise<T> = (fn) => fn()) {
  const query = jest.fn().mockResolvedValue({ id });
  const read = () => wrap(() => mockAllOperations({ operation: "findUnique", model, args: { where: { id } }, query }));
  await read();
  await read();
  return query.mock.calls.length;
}

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/x";
  delete (globalThis as { prismaGlobal?: unknown }).prismaGlobal;
  require("@/lib/db");
});

it("still caches ordinary reads", async () => {
  expect(await hits("Class", "c1")).toBe(1);
});

it.each(["Payment", "StudentFee", "PaymentFeeAllocation", "EventRegistration", "SchoolSubscriptionPayment", "SchoolSettings", "Notification", "Mark"])(
  "always reads %s from the database",
  async (model) => {
    expect(await hits(model, "x1")).toBe(2);
  }
);

it("skips the cache inside withFreshReads", async () => {
  expect(await hits("School", "s1", withFreshReads)).toBe(2);
});
