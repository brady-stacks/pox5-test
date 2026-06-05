;; Simple contract that calls pox-5 read-only functions
;; to verify pox-5 is deployed and callable at epoch 4.0

(define-read-only (get-pox5-info)
    (let
        (
            (first-cycle (contract-call? 'ST000000000000000000002AMW42H.pox-5 get-first-pox-5-reward-cycle))
            (current-cycle (contract-call? 'ST000000000000000000002AMW42H.pox-5 current-pox-reward-cycle))
        )
        (ok {
            first-cycle: first-cycle,
            current-cycle: current-cycle,
        })
    )
)
