# Mini auditoría y campaña de instalación — agntia-branding
Fecha 2026-12-03. Auditoría documental inicial; sin tests ni despliegues ejecutados.

## Evidencia preliminar
Monorepo TS Hono SDK, 131 tests declarados; proveedores y RLS sin certificar. Contrastar con código real y SHA antes de afirmar certificación.

## Brecha específica
Verificar SDK empaquetado, contratos de marca y tenancy, preparar conectores Penpot/Anam opt-in.

## Patchsets de la campaña en ESTE repositorio
- P0 AUDIT: inventariar árbol, ramas exclusivas, package manifests, SDK, API, tests, CI, dependencias, contratos, secretos y proveedores. Leer agente SOLO en modo lectura. Registrar SHAs, archivos y hunks concretos.
- P1 MANIFEST: declarar dominios, ontología, capacidades, SOPs y estados DECLARED/INSTALLED/CONNECTED/VERIFIED/ENABLED; lo no probado permanece deshabilitado.
- P2 INSTALL: reparar o crear paquete/SDK/adaptador consumible e instalador idempotente con dry-run, healthcheck y rollback, sin modificar el padre.
- P3 CONNECT: matriz por capacidad Composio/MCP/API directa, scopes, cuentas manuales, secretos y pruebas; integraciones opt-in sin credenciales en git.
- P4 CERT: build/typecheck/tests, instalación en consumidor temporal, aislamiento multitenant, autorización fail-closed, simulación separada de efectos reales, GO/NO_GO y evidencia.

## Prompt Codex
Trabaja SOLO en agntia-branding. Antes de programar audita ramas y código real, evita duplicaciones y enumera hunks/patchsets con rutas. Ejecuta únicamente cambios locales seguros, sin desplegar ni habilitar efectos reales. El kernel, identidad, runtime, autorizaciones y auditoría siguen siendo autoridad de agente; nunca lo edites. Si hace falta cambiar agente, documenta contrato mínimo y bloqueo. Entrega instrucciones exactas para instalar, verificar y revertir.
