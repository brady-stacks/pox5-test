import { describe, it, expect } from "vitest";
import { Cl } from "@stacks/transactions";
import { initSimnet } from "@stacks/clarinet-sdk";

describe("pox-5 in epoch 4.0", () => {
  it("pox-5 is deployed and callable", async () => {
    const simnet = await initSimnet();
    const accounts = simnet.getAccounts();
    const deployer = accounts.get("deployer")!;

    // Call our contract which delegates to pox-5
    const result = simnet.callReadOnlyFn(
      "pox5-caller",
      "get-pox5-info",
      [],
      deployer,
    );
    console.log("pox5-caller result:", result);
    expect(result.result).toBeOk(expect.anything());
  });

  it("can call pox-5 boot contract directly", async () => {
    const simnet = await initSimnet();
    const accounts = simnet.getAccounts();
    const deployer = accounts.get("deployer")!;

    // Call pox-5 directly as a boot contract
    const result = simnet.callReadOnlyFn(
      "ST000000000000000000002AMW42H.pox-5",
      "get-first-pox-5-reward-cycle",
      [],
      deployer,
    );
    console.log("pox-5 first reward cycle:", result);
  });
});
