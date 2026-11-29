import "server-only";

export function checkoutReturnCookie(attemptId: string) {
  return "__Host-slopay_checkout_return_" + attemptId;
}
