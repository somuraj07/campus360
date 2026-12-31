import { act, render } from "@testing-library/react";
import { useState } from "react";
import { AutoTranslate, resetAutoTranslateCache } from "./AutoTranslate";
import type { AutoTranslateLang } from "./autoTranslateRules";

const TE: Record<string, string> = {
  "Parent-teacher meeting": "తల్లిదండ్రుల-ఉపాధ్యాయుల సమావేశం",
  "Annual day practice": "వార్షిక దినోత్సవ సాధన",
  "Search circulars": "సర్క్యులర్లు వెతకండి",
};
const HI: Record<string, string> = { "Parent-teacher meeting": "अभिभावक-शिक्षक बैठक" };

let fetchMock: jest.Mock;
let respond: (status?: number) => void;

beforeEach(() => {
  jest.useFakeTimers();
  window.sessionStorage.clear();
  resetAutoTranslateCache();
  respond = () => undefined;
  fetchMock = jest.fn((_url: string, init: RequestInit) => {
    const { target, texts } = JSON.parse(String(init.body)) as { target: string; texts: string[] };
    const dict = target === "te" ? TE : HI;
    return new Promise((resolve) => {
      respond = (status = 200) =>
        resolve({
          ok: status === 200,
          status,
          json: async () => ({ translations: texts.map((t) => dict[t] ?? null) }),
        });
    });
  });
  (global as any).fetch = fetchMock;
  if (!(AbortSignal as any).timeout) (AbortSignal as any).timeout = () => undefined;
});

afterEach(() => jest.useRealTimers());

async function flushBatch(status?: number) {
  await act(async () => {
    jest.advanceTimersByTime(50);
  });
  await act(async () => {
    respond(status);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function Page({ title }: { title: string }) {
  return (
    <div>
      <h3 data-testid="title">{title}</h3>
      <p data-testid="ref">CIR/2026/002</p>
      <p data-testid="email">aarav@example.com</p>
      <p data-testid="own">సర్క్యులర్లు</p>
      <p data-testid="optout" translate="no">Annual day practice</p>
      <input data-testid="search" placeholder="Search circulars" defaultValue="Parent-teacher meeting" />
      <input data-testid="password" type="password" defaultValue="Secret pass" />
    </div>
  );
}

function Harness({ initial }: { initial: AutoTranslateLang }) {
  const [lang, setLang] = useState<AutoTranslateLang>(initial);
  const [title, setTitle] = useState("Parent-teacher meeting");
  return (
    <>
      <AutoTranslate lang={lang} />
      <button data-testid="hi" translate="no" onClick={() => setLang("hi")} />
      <button data-testid="en" translate="no" onClick={() => setLang("en")} />
      <button data-testid="retitle" translate="no" onClick={() => setTitle("Annual day practice")} />
      <Page title={title} />
    </>
  );
}

describe("AutoTranslate", () => {
  it("translates content into the chosen language and leaves emails, codes, typed values and opt-outs alone", async () => {
    const { getByTestId } = render(<Harness initial="te" />);
    const title = getByTestId("title");
    expect(title).toHaveAttribute("data-tr-pending");

    await flushBatch();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.target).toBe("te");
    expect(sent.texts.sort()).toEqual(["Parent-teacher meeting", "Search circulars"]);

    expect(title).toHaveTextContent(TE["Parent-teacher meeting"]);
    expect(title).not.toHaveAttribute("data-tr-pending");
    expect(getByTestId("search")).toHaveAttribute("placeholder", TE["Search circulars"]);
    expect(getByTestId("search")).toHaveValue("Parent-teacher meeting");
    expect(getByTestId("password")).toHaveValue("Secret pass");
    expect(getByTestId("ref")).toHaveTextContent("CIR/2026/002");
    expect(getByTestId("email")).toHaveTextContent("aarav@example.com");
    expect(getByTestId("own")).toHaveTextContent("సర్క్యులర్లు");
    expect(getByTestId("optout")).toHaveTextContent("Annual day practice");
  });

  it("re-translates when React renders new text, and follows a language switch from the original text", async () => {
    const { getByTestId } = render(<Harness initial="te" />);
    await flushBatch();
    const title = getByTestId("title");

    await act(async () => getByTestId("retitle").click());
    await act(async () => Promise.resolve());
    await flushBatch();
    expect(title).toHaveTextContent(TE["Annual day practice"]);

    await act(async () => getByTestId("en").click());
    expect(title).toHaveTextContent("Annual day practice");
    expect(getByTestId("search")).toHaveAttribute("placeholder", "Search circulars");
  });

  it("switches Telugu → Hindi using the original English, not the Telugu output", async () => {
    const { getByTestId } = render(<Harness initial="te" />);
    await flushBatch();
    await act(async () => getByTestId("hi").click());
    await flushBatch();
    const sent = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(sent.target).toBe("hi");
    expect(sent.texts).toContain("Parent-teacher meeting");
    expect(getByTestId("title")).toHaveTextContent(HI["Parent-teacher meeting"]);
  });

  it("shows the text as written when translation is unavailable", async () => {
    const { getByTestId } = render(<Harness initial="te" />);
    await flushBatch(503);
    const title = getByTestId("title");
    expect(title).toHaveTextContent("Parent-teacher meeting");
    expect(title).not.toHaveAttribute("data-tr-pending");
  });

  it("puts the original text back when the portal unmounts", async () => {
    const outside = document.createElement("p");
    outside.textContent = "Parent-teacher meeting";
    document.body.appendChild(outside);
    const { unmount } = render(<Harness initial="te" />);
    await flushBatch();
    expect(outside).toHaveTextContent(TE["Parent-teacher meeting"]);
    unmount();
    expect(outside).toHaveTextContent("Parent-teacher meeting");
    outside.remove();
  });
});
