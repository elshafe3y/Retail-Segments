// Inject the identity and plan at the app boundary. No customer data is needed
// by a future account provider. Server features must enforce their own access.
export interface Session {
  accountId: string | null;
  plan: "free" | "pro" | "business";
  entitlements: { csv: boolean; print: boolean };
}
export const guestSession: Session = {
  accountId: null,
  plan: "free",
  entitlements: { csv: true, print: true },
};
