import { isLosslessNumber, parse } from "lossless-json";
import { parseEther } from "viem";

export function donationWei(enabled: boolean, input: string) {
  if (!enabled) return BigInt(0);
  if (!/^\d+(?:\.\d{1,18})?$/.test(input))
    throw new Error("Invalid donation amount");
  return parseEther(input);
}

// The Go API sends an int64 JSON number. Preserve its digits even in browsers
// without the optional JSON.parse reviver source context.
export function parseMintQuote(raw: string) {
  return parse(raw, (key, value) => {
    if (key === "mint_price") {
      const price = isLosslessNumber(value) ? value.value : value;
      if (typeof price !== "string" || !/^\d+$/.test(price))
        throw new Error("Invalid mint price");
      return price;
    }
    return isLosslessNumber(value) ? Number(value.value) : value;
  });
}

export function mintConfirmed(
  status: "success" | "reverted",
  replacement?: string
) {
  return status === "success" && (!replacement || replacement === "repriced");
}
