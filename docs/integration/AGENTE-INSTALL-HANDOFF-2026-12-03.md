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

## Macroturno de código · 2026-12-03

- Base inspeccionada: `7373dda2331a68d71d4f69617dcfa76c5a8b981e`.
- Paquete declarativo: `@agntia-install/agntia-branding`, en `integration/agente-module`. Expone el manifiesto y calcula huellas de artefactos previamente construidos. El host conserva registro, identidad, permisos, auditoría y ejecución.
- Fuentes reutilizadas: `packages/sdk/src/index.ts`, `docs/integration/PARENT-REPO-INSTALL.md`.
- Estado: DECLARED. Pendientes las pruebas en consumidor aislado, la certificación y la decisión GO/NO_GO.
- Pendiente de integración: Consumir el conjunto completo de pack:parent según PARENT-REPO-INSTALL.md. Resolver los nombres de paquetes compartidos con Marketing y Seguros al integrar.

### Conectores y acciones manuales

- **Penpot**. Proveedor, cuenta, scopes, permisos, secretos y prueba controlada se deben fijar con el operador tras elegir el adaptador. Estado DECLARED. Sin credenciales configuradas.
- **Anam**. Proveedor, cuenta, scopes, permisos, secretos y prueba controlada se deben fijar con el operador tras elegir el adaptador. Estado DECLARED. Sin credenciales configuradas.

### Empaquetado y rollback

Construir el paquete declarativo con `npm pack ./integration/agente-module --ignore-scripts`. En el macroturno de verificación, instalar el tarball en un consumidor temporal e importar `@agntia-install/agntia-branding`. Para revertir el ensayo, quitar la dependencia y restaurar el lockfile desde el punto de partida del consumidor. Los artefactos de servicio usan sus mecanismos nativos. La huella SHA-256 identifica bytes y requiere cotejo con procedencia fiable antes de instalar.

## Macroturno de verificación · 2026-12-03

- **GO condicionado.** Typecheck, 131 tests y verify:parent pasaron. Siete tarballs instalados, importados y comprobados con un consumidor TypeScript.
- Base de campaña en GitHub: `346c5db784a3975fda035bae93315847bb11ce72`.
- Evidencia común: Empaquetado npm del módulo declarativo, instalación offline en un consumidor temporal, importación ESM, estados deshabilitados, huellas reproducibles con ficheros sintéticos, rechazo de entradas inválidas y retirada del paquete comprobados.
- Pendiente: Resolver coexistencia de artefactos homónimos. Verificar RLS, permisos y proveedores antes del piloto.
- La calificación corresponde al alcance indicado. La integración con el registro y las autorizaciones de agente queda pendiente. Sin cambios de estado en el host, conectores reales ni despliegue.
