---
title: "Linux on my MateBook X Pro, power and disk readings"
date: 2018-12-04T13:10:28+01:00
draft: false
---

> **Archive · 2018 and 2019.** These readings came from my MateBook X Pro. I've retired the driver and boot instructions.

My MateBook had an Intel Core i7-8550U, integrated UHD Graphics 620 and an NVIDIA GeForce MX150. Changing which GPU I used made a bigger difference to the battery than I expected.

| Configuration | Battery discharge |
| --- | ---: |
| NVIDIA graphics | 12 to 17 W |
| Intel graphics | 4.5 to 6 W |
| After the July 2019 kernel upgrade to `5.0.0-050000-generic` | 3.5 W |

These were readings from the laptop as I used it. I didn't record a controlled workload alongside them.

## Disk I/O

On the 512 GB NVMe SSD I recorded the following.

```text
Average read rate    1.4 GB/s    (1000 samples)
Average write rate   271.5 MB/s  (1000 samples)
Average access time  0.11 ms     (1000 samples)
```

Maybe I tested it wrong, but the write speed still looks low to me.
