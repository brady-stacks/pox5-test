;; Minimal signer-manager for testing pox-5 stake in simnet.
;; Based on the reference implementation from stacks-core.

(impl-trait 'ST000000000000000000002AMW42H.pox-5.signer-manager-trait)
(use-trait signer-manager-trait 'ST000000000000000000002AMW42H.pox-5.signer-manager-trait)

;; validate-stake! - always approves for testing
(define-public (validate-stake!
        (staker principal)
        ;; #[allow(unused_binding)]
        (first-index uint)
        ;; #[allow(unused_binding)]
        (num-indexes uint)
        ;; #[allow(unused_binding)]
        (amount-ustx uint)
        ;; #[allow(unused_binding)]
        (amount-sats uint)
        ;; #[allow(unused_binding)]
        (is-bond bool)
        ;; #[allow(unused_binding)]
        (signer-calldata (optional (buff 500)))
    )
    (begin
        (asserts! (is-eq contract-caller 'ST000000000000000000002AMW42H.pox-5)
            (err u1000))
        (ok true)
    )
)

;; checkpoint-staker - always approves for testing
(define-public (checkpoint-staker
        ;; #[allow(unused_binding)]
        (staker principal)
        ;; #[allow(unused_binding)]
        (first-index uint)
        ;; #[allow(unused_binding)]
        (num-indexes uint)
        ;; #[allow(unused_binding)]
        (is-bond bool)
    )
    (ok true)
)

;; Register this contract as a signer in pox-5.
;; Grants the signer key and registers in a single as-contract? call.
(define-public (register-self
        (signer-manager <signer-manager-trait>)
        (signer-key (buff 33))
        (auth-id uint)
        (signer-sig (buff 65))
    )
    (as-contract? ()
        (try! (contract-call? 'ST000000000000000000002AMW42H.pox-5 grant-signer-key
            signer-key current-contract auth-id signer-sig
        ))
        (try! (contract-call? 'ST000000000000000000002AMW42H.pox-5 register-signer
            signer-manager signer-key
        ))
    )
)
