"use client";

import { Button } from "@/components/ui/button";
import { ClaimStep } from "./claim-stepper";
import { cn } from "@/lib/utils";
import { claimAtom, courseIdAtom, donationAmountAtom } from "../atoms";
import { useAtom, useAtomValue } from "jotai";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAccount, usePublicClient } from "wagmi";
import { useWriteContract, useReadContract } from "wagmi";
import { formatEther } from "viem";
import MinterABI from "../constants/abi/WTFSBT1155Minter";
import { getSbtMintSign } from "../api/sbt";
import { useState, useRef, useEffect } from "react";
import { useDictionary } from "@/features/lang";
import { completeMint } from "../mint-transaction";
import { donationWei, mintConfirmed } from "../mint-amount";
import { SBT_ADDRESS, SBT_CHAIN } from "../constants/nft";

const StepMint = ({
  active,
}: {
  nextStep: (target?: ClaimStep) => void;
  active: boolean;
}) => {
  const t = useDictionary();
  const [isFinish, setIsFinish] = useAtom(claimAtom);
  const courseId = useAtomValue(courseIdAtom);
  const [donationAmount, setDonationAmount] = useAtom(donationAmountAtom);
  const [errorMessage, setErrorMessage] = useState<string>();
  const { address } = useAccount();
  const [isChecked, setIsChecked] = useState(false);
  const { writeContractAsync } = useWriteContract();
  const client = usePublicClient({ chainId: SBT_CHAIN.id });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const current = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    current.current = true;
    generation.current++;
    return () => {
      current.current = false;
    };
  }, [address, courseId]);
  const {
    data: nonce,
    isError: nonceFailed,
    refetch: retryNonce,
  } = useReadContract({
    address: SBT_ADDRESS,
    abi: MinterABI,
    functionName: "nonces",
    args: [address],
    chainId: SBT_CHAIN.id,
    query: { enabled: !!address },
  });
  const mint = async () => {
    if (
      lock.current ||
      !active ||
      !client ||
      !courseId ||
      !address ||
      nonce == null
    )
      return;
    const version = generation.current;
    const stillCurrent = () =>
      current.current && generation.current === version;
    lock.current = true;
    setBusy(true);
    setErrorMessage(undefined);
    const key = [
      "sbt-mint",
      SBT_CHAIN.id,
      address.toLowerCase(),
      courseId,
    ].join(":");
    try {
      const paid = await completeMint(
        key,
        sessionStorage,
        async () => {
          const value = donationWei(isChecked, donationAmount);
          const n = Number(nonce);
          if (!Number.isSafeInteger(n) || n < 0)
            throw new Error("Invalid nonce");
          const quote = await getSbtMintSign(courseId, n);
          if (quote.code !== 0 || !quote.data) throw new Error(quote.msg);
          const info = quote.data;
          if (
            info.address?.toLowerCase() !== address.toLowerCase() ||
            info.chain_id !== SBT_CHAIN.id ||
            info.nonce !== n ||
            !Number.isSafeInteger(info.token_id) ||
            info.deadline <= Date.now() / 1000
          )
            throw new Error("Invalid mint quote");
          const price = BigInt(info.mint_price);
          if (value < price) {
            setErrorMessage(
              (isChecked ? t.sbt.claim_error.donation_too_low : t.sbt.claim_error.payment_consent_required).replace(
                "{amount}",
                formatEther(price),
              ),
            );
            return;
          }
          if (!stillCurrent()) return;
          const hash = await writeContractAsync({
            account: address,
            address: SBT_ADDRESS,
            abi: MinterABI,
            functionName: "mint",
            args: [address, info.token_id, price, info.deadline, info.sign],
            value,
            chainId: SBT_CHAIN.id,
          });
          return { hash, value: value.toString() };
        },
        async (hash) => {
          let replacement: string | undefined;
          const receipt = await client.waitForTransactionReceipt({
            hash,
            onReplaced: ({ reason }) => {
              replacement = reason;
            },
          });
          return mintConfirmed(receipt.status, replacement);
        },
      );
      if (!stillCurrent() || paid === undefined) return;
      setDonationAmount(formatEther(paid));
      setIsFinish(true);
    } catch (error) {
      if (stillCurrent())
        setErrorMessage(ErrorMap(error instanceof Error ? error.message : ""));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };

  const ErrorMap = (message: string) => {
    if (message.includes("Already minted!")) {
      return t.sbt.claim_error.already_minted;
    }
    if (message.includes("SoulId is not created yet")) {
      return t.sbt.claim_error.not_created;
    }

    if (message.includes("mint has not started")) {
      return t.sbt.claim_error.not_started;
    }

    if (message.includes("mint has ended")) {
      return t.sbt.claim_error.ended;
    }

    if (message.includes("Invalid signature")) {
      return t.sbt.claim_error.invalid_signature;
    }

    if (message.includes("User denied transaction signature.")) {
      return t.sbt.claim_error.user_denied;
    }

    return t.sbt.claim_error.default;
  };

  const ActionButton = () => {
    if (!active && !isFinish) {
      return (
        <Button disabled variant="outline" className="rounded-full">
          {t.sbt.mint}
        </Button>
      );
    }

    if (isFinish) {
      return (
        <Button variant="success" className="rounded-full">
          {t.sbt.already_minted}
        </Button>
      );
    }

    return (
      <Button
        className="rounded-full"
        onClick={() => mint()}
        disabled={busy || nonce == null || !address}
      >
        {busy ? t.sbt.minting : t.sbt.mint}
      </Button>
    );
  };

  return (
    <div className="w-full px-8 py-5 border-y-[0.5px] border-wtf-border-divider -mt-[0.5px]">
      <div className="flex items-center justify-between h-10">
        <div className="flex items-center gap-x-3">
          <span
            className={cn(
              "w-8 h-8 rounded-full inline-flex items-center justify-center bg-wtf-brand-2 text-white",
              active && isFinish && "bg-wtf-function-success",
              active && !isFinish && "bg-wtf-brand-1",
              !active &&
                !isFinish &&
                "bg-wtf-function-brandBg text-wtf-function-link",
            )}
          >
            3
          </span>
          <div className="flex flex-col">
            <span>{t.sbt.get_nft_title}</span>
            {active && nonceFailed && (
              <button
                type="button"
                onClick={() => void retryNonce()}
                className="text-sm underline"
              >
                {t.sbt.claim_error.default} ↻
              </button>
            )}
            {errorMessage && (
              <span className="text-xs text-wtf-function-error">
                {errorMessage}
              </span>
            )}
          </div>
        </div>
        <ActionButton />
      </div>
      {active && (
        <div className="rounded-lg bg-wtf-background-block h-[72px] w-full flex items-center justify-between p-4 gap-4 mt-3">
          <div className="flex flex-col gap-y-2">
            <div className="flex gap-x-3">
              <Checkbox
                className="mt-1"
                checked={isChecked}
                disabled={busy}
                onCheckedChange={(checked) => {
                  setIsChecked(checked === true);
                }}
              />
              <div className="flex flex-col">
                <span className="text-base font-medium">
                  {t.sbt.donation.title}
                </span>
              </div>
            </div>
            <span className="text-xs text-wtf-content-3 whitespace-nowrap">
              {t.sbt.donation.description}
            </span>
          </div>
          <div className="flex items-center gap-x-3">
            <Input
              placeholder="0.00"
              step="any"
              min="0"
              disabled={busy}
              type="number"
              className="w-[100px]"
              value={donationAmount}
              onChange={(e) => {
                setDonationAmount(e.target.value);
              }}
            />
            <span>{t.sbt.donation.unit}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default StepMint;
