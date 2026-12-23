---
"@agent-native/core": patch
---

Account for setup time when tightening transaction statement timeouts. The second setup reserves the larger of 50 ms and 125% of the first round trip, limited so the cap stays at or above half the remaining budget unless an existing cap is stricter. Restore the prior timeout after a delayed acknowledgement and roll back if the connection state is uncertain. Network timing can still cause earlier cancellation.
