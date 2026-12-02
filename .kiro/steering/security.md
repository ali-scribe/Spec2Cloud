---
inclusion: always
---
# Security

- Never hard-code API keys, passwords or tokens. Read them from environment variables (`GEMINI_API_KEY`) or `st.secrets`. Reason: keys in a public repo get abused in minutes.
- Never print secrets in logs, UI or error messages. Show "API key missing or invalid" instead. Reason: logs and screenshots leak.
- Validate all user input: cap description length, accept only `.md` and `.txt` uploads under a size limit, read as text, never execute. Reason: uploads and prompts are untrusted.
- Treat Gemini output as untrusted: validate with Pydantic, whitelist pricing keys, sanitise Mermaid labels, never run generated commands. Reason: model output can be wrong or malicious.
- Use parameterised queries for any database. (This project has none; do not add one.)
- Never disable authentication or CORS "just for testing" without telling me.
- `.env` stays out of git; only `.env.example` with dummy values is committed.
- The API reads `GEMINI_API_KEY` only on the server and never accepts a key, a model ID, a price, a rate or a total from a client.
- CORS stays closed unless `S2C_CORS_ORIGINS` lists exact origins; never use `*`.
- The web app never stores or sends API keys. API text is rendered as text, and diagrams are rendered only from the backend-provided `diagram.mermaid` using Mermaid strict mode or the strict-grammar Explorer, both from `diagram.mermaid` only.
