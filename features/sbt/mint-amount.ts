import { parseEther } from "viem";

export function donationWei(enabled: boolean, input: string) {
  if (!enabled) return BigInt(0);
  if (!/^\d+(?:\.\d{1,18})?$/.test(input))
    throw new Error("Invalid donation amount");
  return parseEther(input);
}

// The Go API emits a JSON int64. Preserve its original decimal representation.
export function parseMintQuote(raw: string) {
  return JSON.parse(
    raw,
    (key: string, value: unknown, context?: { source?: string }) => {
      if (key !== "mint_price") return value;
      if (context?.source && /^\d+$/.test(context.source))
        return context.source;
      if (typeof value === "string" && /^\d+$/.test(value)) return value;
      if (
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0
      )
        return String(value);
      throw new Error("Invalid mint price");
    },
  );
}

export function mintConfirmed(
  status: "success" | "reverted",
  replacement?: string,
) {
  return status === "success" && (!replacement || replacement === "repriced");
}
