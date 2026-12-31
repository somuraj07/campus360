declare module "codemode-upi-pay/src/alerts.js" {
  import type { Alert } from "codemode-upi-pay";

  type AlertOptions = { alertSenders?: string | string[]; authServer?: string; refRe?: RegExp; ownVpa?: string };
  const alerts: {
    toAlert(raw: Buffer | string, receivedAt?: Date | string | number, opts?: AlertOptions): Promise<Alert | null>;
    parseAlert(
      subject: string,
      body: string,
      opts?: { refRe?: RegExp; ownVpa?: string }
    ): { amount: number; utr: string; ref: string; payer: string } | null;
    verifySender(raw: Buffer | string, list?: string[], authServer?: string): { ok: boolean; domain?: string };
    senderList(value?: string | string[]): string[];
    htmlToText(html: string): string;
    bankName(domain?: string): string;
  };
  export default alerts;
}

declare module "mailparser" {
  export function simpleParser(
    raw: Buffer | string,
    opts?: { skipImageLinks?: boolean; skipTextToHtml?: boolean; skipTextLinks?: boolean }
  ): Promise<{ subject?: string; text?: string; html?: string | false }>;
}
