# Patchwork Ledger

A print operator recovering a partially received event-badge order can paste numeric receipt batches, locate missing badge IDs, and compare reprint jobs. Adjacent missing groups can be merged into one print run to save setup cost, but bridging the gap prints badges already received. The planner finds the lowest-cost combination under the operator's surplus cap.

## Open on Windows or another computer

Extract the ZIP and double-click **Patchwork_Ledger.html** (the self-contained version) or **index.html** (keep the two JS files beside it). Chrome, Edge, and other current browsers can run it offline. No server, API key, credentials, or dependencies are needed.

### 45-second demo

1. Open the demo. It checks badges **101–118**, showing 6 missing, 2 duplicate receipt events, and a receipt for **125** that is outside the order.
2. With a setup cost of 10, badge cost of 2 and a surplus cap of 3, separate reprints cost **62** across **five** runs. The plan costs **46** across **three** runs, printing two surplus badges.
3. Set maximum surplus to **0** and click **Compare reprint plans**. Both plans now cost 62. Click **Reset sample** and **Download run list (CSV)** to get the three ranges for the print operator.

## Optimization

One print job covers consecutive IDs. The setup charge is the same for every job and every printed badge incurs a materials charge. After deduplication, the missing IDs are sorted; a run begins and ends on missing IDs. A dynamic program tries partitions of this list, tracking how many runs are needed for each prefix and surplus total. It selects the lowest cost under the cap (then least surplus and then fewest runs) and reconstructs the chosen ranges. The baseline prints each contiguous missing sequence separately.

## Tests

With Node.js 18 or newer, run **node --test test.cjs**. Eight tests cover the sample, duplicate and outside-order receipts, malformed input, completed orders, zero-surplus plans, ties, and an independently enumerated 640-case partition oracle.

## Limits

The browser demo accepts up to 160 badge IDs and 1,000 receipt entries. Costs are nonnegative whole numbers; enter minor currency units if needed. Mixed stock, variable setup by printer, job timing and real equipment are not modelled. Surplus copies are not added back to the order automatically. Receipts are synthetic numeric examples only. AI-assisted prototype; do not claim authorship of portions you did not write or customize.
