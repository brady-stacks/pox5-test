import { describe, it, expect } from "vitest";
import {
  Cl,
  signMessageHashRsv,
  privateKeyToPublic,
} from "@stacks/transactions";
import { initSimnet } from "@stacks/clarinet-sdk";

const POX_5 = "ST000000000000000000002AMW42H.pox-5";
const DEPLOYER_ADDR = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
// The signer-manager contract's "inner" principal used by as-contract?
// This is derived from the deployer address + contract name
const SIGNER_MANAGER_CONTRACT = `${DEPLOYER_ADDR}.signer-manager`;

// wallet_1 private key from Devnet.toml - used as the signer key
const SIGNER_PRIV_KEY =
  "7287ba251d44a4d3fd9276c88ce34c5c52a038955511cccaf77e61068649c17801";

describe("pox-5 stake transaction", () => {
  it("can complete the full stake flow: register-self -> stake", async () => {
    const simnet = await initSimnet();
    const accounts = simnet.getAccounts();
    const deployer = accounts.get("deployer")!;
    const wallet1 = accounts.get("wallet_1")!;

    const signerPubKey = privateKeyToPublic(SIGNER_PRIV_KEY);
    const signerPubKeyHex = signerPubKey.replace("0x", "");

    // Step 1: Get the message hash for the signer key grant.
    // The grant is done inside as-contract?, so signer-manager is the
    // contract's inner principal. We need the hash for that principal.
    const authId = 0;

    // In register-self, `current-contract` resolves to the signer-manager
    // contract principal. We need to compute the hash with that principal.
    const hashResult = simnet.callReadOnlyFn(
      POX_5,
      "get-signer-grant-message-hash",
      [
        Cl.principal(SIGNER_MANAGER_CONTRACT),
        Cl.uint(authId),
      ],
      deployer,
    );
    console.log("Message hash result:", hashResult.result);

    // The result is a Clarity buffer - extract the hex string
    const hashHex = (hashResult.result as any).value as string;
    console.log("Hash to sign:", hashHex);

    // Step 2: Sign the hash with the signer private key (RSV format)
    const signature = signMessageHashRsv({
      messageHash: hashHex,
      privateKey: SIGNER_PRIV_KEY,
    });
    console.log("Signature:", signature);

    // Step 3: Call register-self on signer-manager.
    // This does grant-signer-key + register-signer in one as-contract? call.
    const registerResult = simnet.callPublicFn(
      "signer-manager",
      "register-self",
      [
        Cl.contractPrincipal(DEPLOYER_ADDR, "signer-manager"),
        Cl.bufferFromHex(signerPubKeyHex),
        Cl.uint(authId),
        Cl.bufferFromHex(signature as string),
      ],
      deployer,
    );
    console.log("Register result:", registerResult.result);
    expect(registerResult.result).toBeOk(expect.anything());

    // Verify signer was registered
    const signerInfo = simnet.callReadOnlyFn(
      POX_5,
      "get-signer-info",
      [Cl.principal(SIGNER_MANAGER_CONTRACT)],
      deployer,
    );
    console.log("Signer info:", signerInfo.result);
    expect(signerInfo.result).toBeSome(expect.anything());

    // Step 4: Stake STX via pox-5
    const stakeAmount = 1_000_000_000_000; // 1,000,000 STX (must meet minimum)
    const numCycles = 1;
    const startBurnHt = simnet.blockHeight;
    console.log("Staking with start-burn-ht:", startBurnHt);

    const stakeResult = simnet.callPublicFn(
      POX_5,
      "stake",
      [
        Cl.contractPrincipal(DEPLOYER_ADDR, "signer-manager"),
        Cl.uint(stakeAmount),
        Cl.uint(numCycles),
        Cl.uint(startBurnHt),
        Cl.none(),
      ],
      wallet1,
    );
    console.log("Stake result:", stakeResult.result);
    expect(stakeResult.result).toBeOk(expect.anything());

    // Verify the staker info was set
    const stakerInfo = simnet.callReadOnlyFn(
      POX_5,
      "get-staker-info",
      [Cl.principal(wallet1)],
      deployer,
    );
    console.log("Staker info:", stakerInfo.result);
    expect(stakerInfo.result).toBeSome(expect.anything());

    // Verify STX are actually locked via stx-account
    // This is the check from stacks-core pox-5.test.ts line 2865 that was
    // previously commented out with:
    //   TODO(clarinet-sdk-wasm refresh): re-enable once pox-5 STX locks apply in simnet.
    const stxAccount = simnet.execute(`(stx-account '${wallet1})`);
    console.log("stx-account after stake:", stxAccount.result);

    // Get the expected unlock height from the stake result
    const unlockBurnHeight = (stakeResult.result as any).value.value[
      "unlock-burn-height"
    ];
    console.log("Expected unlock-burn-height:", unlockBurnHeight);

    const initialBalance = 100_000_000_000_000; // from Devnet.toml
    expect(stxAccount.result).toStrictEqual(
      Cl.tuple({
        locked: Cl.uint(stakeAmount),
        unlocked: Cl.uint(initialBalance - stakeAmount),
        "unlock-height": unlockBurnHeight,
      }),
    );

    // Also verify the STX can't be transferred while locked
    const transferResult = simnet.transferSTX(
      initialBalance, // try to transfer full balance
      deployer,
      wallet1,
    );
    console.log("Transfer while locked:", transferResult.result);
    expect(transferResult.result).toBeErr(expect.anything());
  });
});
