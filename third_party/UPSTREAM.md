# Upstream source record

Imported from:

- Repository: https://gitee.com/bgwp/baye-fmj-app
- Commit: `ca3eef74d46778e91befce19d0bf41625696ff83`
- Engine source directory: `Baye/baye_c`
- Import date: 2026-07-17

Local changes:

- Use one fixed entry page with the classic and 208×128 data files.
- Remove redirects, remote services, VIP multipliers, all-items helpers and MOD selection.
- Add an Android-only progress backup bridge.
- Add an Android-only high-density presentation layer and input shell.
- Add a semantic menu/dialog bridge to the C/WebAssembly engine using
  `patches/baye-modern-ui.patch`; rebuild it with `scripts/rebuild-engine.sh`.
- Pin the generated engine to Emscripten `4.0.12` for deterministic startup and
  data bindings.
- Render the world map, cities, battle terrain and units from live engine data
  instead of enlarging the original 208×128 framebuffer during gameplay.
- Package resources in an offline Android application without network permission.
