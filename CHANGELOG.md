# Changelog

Registro de cambios relevantes del proyecto Vinilo Store, ordenados por versión.

## [Unreleased]

### Added
- Pipeline CI/CD en GitHub Actions con pruebas unitarias dentro del contenedor, análisis de seguridad con Snyk y Quality Gate de SonarCloud en pull requests a `main`.
- Publicación de imágenes Docker en Docker Hub al hacer push a `develop`, etiquetadas con el SHA del commit y con el tag `develop` para trazabilidad.
- Manifiestos de Kubernetes en `k8s/` (namespace, configmap, almacenamiento, Postgres, backend y frontend) para despliegue en EKS.
- Workflow manual `verificar-aws.yml` que comprueba el acceso a EKS desde una instancia EC2 por SSH.

### Changed
- Manifiestos de Kubernetes endurecidos tras el análisis de SonarCloud: `automountServiceAccountToken: false` y límites de `ephemeral-storage` en Postgres, backend y frontend.
- Frontend: las llamadas a `cargar()` se tratan de forma explícita (`await` y `void`) para cumplir la regla de promesas de Sonar.
- El despliegue automático a AWS EC2 fue retirado del pipeline; el despliegue pasa a Kubernetes.

### Fixed
- CHANGELOG corregido para reflejar el estado real del pipeline.

## [0.2.0] - 2026-10-24

### Added
- Dockerfile multi-etapa para el microservicio Spring Boot.
- Dockerfile del frontend con Nginx y reverse proxy hacia la API.
- docker-compose.yml con PostgreSQL, backend y frontend, con healthchecks y límites de recursos.
- Pruebas unitarias con JUnit 5 y Mockito, y cobertura con JaCoCo.
- Análisis de dependencias con Snyk y de calidad con SonarCloud, ambos bloqueantes.
- Despliegue automático en AWS EC2 solo en push a `main` (retirado posteriormente, ver Unreleased).

## [0.1.0] - 2026-10-20

### Added
- Microservicio de álbumes con Spring Boot, Lombok y JPA (listar, crear, comprar, eliminar).
- Frontend estático con catálogo, buscador y portadas.
- Carga inicial de álbumes mediante DataInitializer.