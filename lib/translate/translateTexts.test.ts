/**
 * @jest-environment node
 */
jest.mock("@/lib/cache/redis", () => ({ redis: null, isRedisEnabled: () => false }));
jest.mock("@/lib/logger", () => ({ logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() } }));

import { splitForMyMemory, translateTexts } from "./translateTexts";

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  process.env.GOOGLE_TRANSLATE_API_KEY = "test-key";
});

function providerReplies(map: (text: string) => string) {
  fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
    const { q } = JSON.parse(String(init.body)) as { q: string[] };
    return { ok: true, status: 200, json: async () => ({ data: { translations: q.map((t) => ({ translatedText: map(t) })) } }) };
  });
}

describe("translateTexts", () => {
  it("returns translations lined up with the input and sends duplicates once", async () => {
    providerReplies((t) => `te(${t})`);
    const out = await translateTexts(["Hello one", "Hello two", "Hello one"], "te");
    expect(out).toEqual(["te(Hello one)", "te(Hello two)", "te(Hello one)"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(init.body)).toEqual({ q: ["Hello one", "Hello two"], target: "te", format: "text" });
    expect(init.headers["X-Goog-Api-Key"]).toBe("test-key");
    expect(fetchMock.mock.calls[0][0]).not.toContain("test-key");
  });

  it("serves repeats from the cache, per language", async () => {
    providerReplies((t) => `x(${t})`);
    await translateTexts(["Cached text"], "hi");
    await translateTexts(["Cached text"], "hi");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await translateTexts(["Cached text"], "te");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns null (show the original) when the provider fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    expect(await translateTexts(["Provider down"], "te")).toEqual([null]);
  });

  describe("without a Google key (free MyMemory service)", () => {
    beforeEach(() => {
      delete process.env.GOOGLE_TRANSLATE_API_KEY;
      delete process.env.MYMEMORY_EMAIL;
    });

    function myMemoryReplies(map: (text: string) => string) {
      fetchMock.mockImplementation(async (url: string) => {
        const q = new URL(url).searchParams.get("q") as string;
        return { ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: map(q) } }) };
      });
    }

    it("translates with the detected source language", async () => {
      myMemoryReplies((t) => `hi(${t})`);
      expect(await translateTexts(["Free text one", "రేపు సెలవు"], "hi")).toEqual(["hi(Free text one)", "hi(రేపు సెలవు)"]);
      const pairs = fetchMock.mock.calls.map((c) => new URL(c[0]).searchParams.get("langpair")).sort();
      expect(pairs).toEqual(["en|hi", "te|hi"]);
    });

    it("sends long text in pieces and joins them back", async () => {
      myMemoryReplies((t) => t.toUpperCase());
      const long = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} of the long circular.`).join(" ");
      expect(splitForMyMemory(long).join("")).toBe(long);
      expect(splitForMyMemory(long).every((p) => Buffer.byteLength(p) <= 450)).toBe(true);
      expect(await translateTexts([long], "te")).toEqual([long.toUpperCase()]);
      expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    });

    it("returns null and stops asking once the free quota is used up", async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ responseStatus: 429, quotaFinished: true, responseData: { translatedText: "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS" } }) });
      expect(await translateTexts(["Quota text one"], "te")).toEqual([null]);
      fetchMock.mockClear();
      expect(await translateTexts(["Quota text two"], "te")).toEqual([null]);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
