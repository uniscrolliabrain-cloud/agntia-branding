# Handoff de instalación autónoma en agente — agntia-branding
Fecha: 2026-12-03. README main: SDK/API Hono, 131 tests. Brecha: Proveedores y verificación RLS.

## Prompt Codex de este repositorio
Audita main y ramas con código exclusivo, árbol real, SHA, dependencias, SDK, API, pruebas, despliegues y conectores. Lee interfaces del repositorio padre agente SOLO EN LECTURA. NO modifiques agente ni hagas despliegues.

Prepara una matriz por capacidad/SOP/dominio/actor, código, tests, API, proveedor y estados DECLARED, INSTALLED, CONNECTED, VERIFIED, ENABLED. Para cada proveedor Composio/MCP/API directa, identifica herramientas, scopes, cuenta manual imprescindible, secreto y prueba; no escribas secretos. No confundas mock o documentación con ejecución real.

Propón y documenta patchsets con archivos/hunks: P0 auditoría de compatibilidad; P1 manifest y exports versionados; P2 adaptador host y paquete instalable idempotente; P3 conectores opt-in; P4 healthcheck, contract tests, instalación limpia, fail-closed, multitenancy y rollback. Implementa en este repo lo que pueda probarse con seguridad, sin efectos externos. Mantén identidad, autorizaciones, auditoría, kernel y runtime como autoridad del padre. Si la instalación requiere un cambio en agente, registra bloqueo y especificación de interfaz mínima, sin tocarlo. Entrega comandos exactos, matriz de riesgos y GO/NO_GO.


