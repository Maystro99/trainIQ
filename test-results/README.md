# TrainIQ black-box evidence

The final full-run evidence is in [2026-11-06_17-25-11](2026-11-06_17-25-11/BlackBox_Test_Summary.md).

- [Printable HTML report](2026-11-06_17-25-11/BlackBox_Test_Report.html)
- [TM471B Section 4.11](2026-11-06_17-25-11/TM471B_Section_4_11.md)
- [JSON observations](2026-11-06_17-25-11/BlackBox_Test_Results.json)
- [CSV observations](2026-11-06_17-25-11/BlackBox_Test_Results.csv)
- [Declared cases](2026-11-06_17-25-11/BlackBox_Test_Cases.md)

232 cases: 227 passed, 0 failed, 5 skipped, 0 blocked; 227 actually executed. Pass rate 227/(227+0)×100 = 100%, excluding skips and blocks. These are real HTTP results against the unchanged backend with an isolated MySQL database and simulated local SMTP/AI boundaries. Live OpenAI and mobile-device behavior are not claimed.

`framework-verification/` contains separate runner diagnostics and focused checks. Its counts must not be added to the full run. In particular, `initial-selection-diagnostic/` preserves a corrected reporting-framework defect and is not the final API result.

Fresh executions create their own timestamped folders and never overwrite this evidence. See [implementation validation](../blackbox-tests/docs/IMPLEMENTATION_VALIDATION.md) and [runner instructions](../blackbox-tests/README.md).
