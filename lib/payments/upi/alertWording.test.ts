/**
 * @jest-environment node
 */
import alerts from "codemode-upi-pay/src/alerts.js";
import { readMoreAlertWordings, toAlert } from "@/lib/payments/upi/alertWording";

const BODY =
  "<p>Dear Customer,</p><p>Rs.1,250.37 is successfully credited to your account **1234 by VPA parent@okaxis RAVI on 31-12-26.</p>" +
  "<p>Your UPI transaction reference number is 636512345678.</p>";

function email({ body = BODY, from = "alerts@hdfcbank.net", result = "pass", server = "mx.google.com" } = {}) {
  const domain = from.split("@")[1];
  return Buffer.from(
    [
      `Authentication-Results: ${server};`,
      `       dkim=${result} header.i=@${domain};`,
      `       dmarc=${result} header.from=${domain}`,
      `From: HDFC Bank <${from}>`,
      "Subject: View: Account update",
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(body).toString("base64"),
      "",
    ].join("\r\n")
  );
}

it("reads 'is successfully credited'", async () => {
  expect(await toAlert(email())).toMatchObject({ amount: 1250.37, utr: "636512345678", payer: "parent@okaxis", bank: "HDFC Bank" });
});

it("still reads the wordings the library knows", async () => {
  expect(await toAlert(email({ body: BODY.replace("successfully ", "") }))).toMatchObject({ amount: 1250.37 });
});

it.each([
  ["a failed DKIM/DMARC check", { result: "fail" }],
  ["a look-alike sender", { from: "alerts@hdfcbank-net.com" }],
  ["a result Gmail did not add", { server: "evil.example" }],
  ["money going out", { body: BODY.replace("credited to", "debited from") }],
])("ignores %s", async (_name, change) => {
  expect(await toAlert(email(change))).toBeNull();
});

it("is what the library's inbox reader uses", () => {
  readMoreAlertWordings();
  expect(alerts.toAlert).toBe(toAlert);
});
