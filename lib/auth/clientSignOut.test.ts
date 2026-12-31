import { signOutOfDevice } from "@/lib/auth/clientSignOut";

const calls: string[] = [];
const mockDisable = jest.fn();
const mockSignOut = jest.fn();
jest.mock("@/lib/push/clientPush", () => ({ disableDevicePush: () => mockDisable() }));
jest.mock("next-auth/react", () => ({ signOut: (o: unknown) => mockSignOut(o) }));

beforeEach(() => {
  calls.length = 0;
  mockDisable.mockReset().mockImplementation(async () => void calls.push("push off"));
  mockSignOut.mockReset().mockImplementation(async () => void calls.push("sign out"));
});

it("stops push on this device before the session ends", async () => {
  await signOutOfDevice({ callbackUrl: "/" });
  expect(calls).toEqual(["push off", "sign out"]);
  expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/" });
});

it("signs out even when the push cleanup fails or hangs", async () => {
  mockDisable.mockRejectedValue(new Error("offline"));
  await signOutOfDevice({ redirect: false });
  expect(mockSignOut).toHaveBeenCalledWith({ redirect: false });

  jest.useFakeTimers();
  mockDisable.mockReturnValue(new Promise(() => undefined));
  const done = signOutOfDevice({ callbackUrl: "/" });
  await jest.advanceTimersByTimeAsync(2000);
  await done;
  expect(mockSignOut).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
