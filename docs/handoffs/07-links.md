# 07 · Recover from malformed lesson links

**Reproduce** — Pass `#/learn/songs/%` to [parseLearnRoute](../../src/library/route.ts#L27). The unguarded decode throws `URIError` during [App rendering](../../src/ui/App.tsx).

**Change** — Handle invalid encoding in the piece ID. Fall back to the requested library tab without selecting a piece. Preserve current handling of valid IDs and unrelated hashes.

**Acceptance checks**

- Add [route tests](../../src/library/route.test.ts) for a stray percent sign, an incomplete encoded sequence and a valid encoded ID.
- Open the malformed song link in a browser. The song list should load and a valid song should open without a reload.
