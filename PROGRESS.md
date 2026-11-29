# Progress

## Works
- Tasks 1-3 done. pytest: 68 passed; ruff check and format clean.
- 3 offline presets (Campus Carpool FYP, Lahore Food Rescue, E-Commerce MVP) validate, price and export with no key or network.
- Live generate_content with response_schema=CloudAuditResponse: success on gemini-4-hydrogen; a real 503 on it triggered one fallback to gemini-3.5-flash-lite, which also returned a valid response. Key never printed.
- Gemini's own Mermaid diagram passed validation in the latest live run; Python priced its usage (Gemini gives quantities only).
- Display labels: "$0.00 (within verified free allowance)", "unknown (billable usage, price not verified)"; before-free-tier unknown stays "unknown".

## In progress
- Waiting for "go" to start Task 4 (.streamlit/config.toml and app.py offline UI).

## Broken / open
- gemini-4-hydrogen returned 503 "high demand" in 2 of 4 live calls; the fallback covered it.
- Not tested live: a real 429 (only mocked) and a real invalid key.
- app.py does not exist yet, so there is no UI to run.
