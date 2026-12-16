---
title: "Big O and the last comparison in binary search"
date: 2022-12-28T05:53:23+01:00
draft: false
---

How many times does this loop run if I search for `1024` in a sorted list of the numbers `1` through `1024`?

```python
def binary_search(sorted_list, value):
    low = 0
    high = len(sorted_list) - 1
    while low <= high:
        mid = (low + high) // 2
        if sorted_list[mid] == value:
            return mid
        elif value < sorted_list[mid]:
            high = mid - 1
        else:
            low = mid + 1
    return -1
```

The midpoint rounds down. Here are the values I compare with `1024`.

```text
512, 768, 896, 960, 992, 1008, 1016, 1020, 1022, 1023, 1024
```

That's eleven trips through the loop. My original answer was ten. After ten halvings I still have one number left to check.

A logarithm answers a different question. What power do I raise the base to?

```text
2^10 = 1024       log₂(1024) = 10
10^4 = 10000      log₁₀(10000) = 4
```

For a nonempty sorted array of length `n`, the worst case for this loop is `floor(log₂(n)) + 1` iterations. Big O describes how that bound grows as the array gets bigger. The extra iteration doesn't change `O(log n)`.

Double the array to 2,048 elements. In the worst case, I have to check one more value.
