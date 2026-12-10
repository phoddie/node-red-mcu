# Test nodes

Copyright 2026, Moddable Tech, Inc. All rights reserved.<br>
Updated November 10, 2026

These nodes build test flows that run unchanged on Node-RED and Node-RED MCU Edition, so Node-RED can serve as the reference for expected behavior.

A test is a chain of messages, not a schedule. Each test starts when the previous one completes.

| Node | Purpose |
| :--- | :--- |
| **test** | Starts a test when a message arrives. Sends `{test, _test, ...props}` to the nodes under test, waits for one outcome or its timeout, then sends on its second output to start the next test. *Expect* is "output", "error", or "nothing" (passes at timeout). *On MCU* overrides *Expect* on Node-RED MCU Edition to record a deliberate divergence. |
| **assert** | Compares a message property to an expected value (equals, or any value). Can first collect a `msg.parts` sequence. Reports to the test identified by `msg._test`. |
| **expect error** | Wired from a Catch node. Reports the error to the test identified by `msg._test`, optionally requiring text in the message. |
| **test summary** | Wired after the last test. Reports passed, failed, and not-run tests, and outcomes that arrived without `msg._test`. On the MCU, also traces one `NR_TEST` line with the results as JSON, and can exit the simulator. |

Nodes that create new messages, rather than forwarding the input message, must carry `msg._test` for the outcome to be attributed. For example, File Read in lines or stream mode does this only with *Send message properties* checked.

Test flows are in the `tests` directory of this repository.
