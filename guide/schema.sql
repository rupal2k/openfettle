-- Daily counters for Ask OpenFettle. No chat text, no IPs: keys are "<UTC day>:p:<hashed or random id>"
-- and "<UTC day>:site". meta holds "day" (the day the counters belong to) and "spent" (day the AI allowance ran out).
CREATE TABLE IF NOT EXISTS counts (k TEXT PRIMARY KEY, n INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
