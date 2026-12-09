/** Error codes used by admin actions (?e=code) and their plain-language messages. */
const MSG: Record<string, string> = {
  note: "A note is required for this action (at least 5 characters).", failed: "Could not save. Try again.", bad: "Invalid request.", bad_id: "Not found.", rate: "Too many attempts. Wait a while and try again.",
  self: "You cannot do that to your own account.", dup: "That already exists.", domain: "Enter a valid domain such as example.gov.in (no https://, no path).", seed: "Seed URLs must be https:// URLs on the same domain.",
  blocked: "That domain is blocked. Unblock it first.", num: "Enter valid numbers (zero or more).", unknown: "Unknown provider.", nokey: "This provider's API key variable is not set on the server.",
};
export const errMsg = (e?: string) => (e ? (e.startsWith("test:") ? "Test failed: " + e.slice(5) : MSG[e] || "Something went wrong.") : undefined);
