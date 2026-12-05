# Evaluación Final Transversal: Pipeline CI/CD, seguridad y despliegue

Catálogo de música (backend Spring Boot + frontend) contenerizado con Docker, con integración continua en GitHub Actions, análisis de calidad y seguridad, y publicación automática de imágenes en Docker Hub.

> Ingeniería DevOps. Repositorio: `MatiDroid1/2026_2_DevOps_EFT`

## Tabla de contenidos

1. Arquitectura
2. Estrategia de ramas
3. Pipeline CI/CD
4. Seguridad y gobernanza
5. Imágenes en Docker Hub
6. Despliegue en Kubernetes (simulado)
7. Observabilidad
8. Pruebas de aceptación
9. Cómo ejecutar el proyecto
10. Uso de inteligencia artificial
11. Integrantes y conclusiones

## 1. Arquitectura

| Componente | Tecnología | Función |
|---|---|---|
| Backend (`musica/`) | Spring Boot 4.1.3, Java 21, Maven | API REST del catálogo |
| Base de datos | PostgreSQL (driver 42.7.15) | Persistencia |
| Frontend (`frontend/`) | Nginx, HTML/CSS/JS | Interfaz web |
| Imágenes | Docker (Dockerfile multi-etapa en backend) | Empaquetado |
| Registro | Docker Hub | `matidroid12/musica-backend`, `matidroid12/musica-frontend` |
| CI/CD | GitHub Actions | Pruebas, seguridad, calidad y publicación |

## 2. Estrategia de ramas

| Rama | Tipo | Propósito |
|---|---|---|
| `main` | Permanente | Código estable. Solo recibe cambios por Pull Request |
| `develop` | Permanente | Integración. Su push dispara pruebas, Snyk y publicación en Docker Hub |
| `feature/*` | Temporal | Nuevas funciones o mejoras. Nace de `develop` y vuelve a `develop` por PR |
| `hotfix/*` | Temporal | Correcciones urgentes. Nace de `main`, vuelve a `main` por PR y luego se integra a `develop` |

Flujo:

1. Se crea una rama `feature/*` desde `develop`.
2. Se abre un PR hacia `develop`.
3. Al fusionar, el push a `develop` ejecuta el pipeline y publica las imágenes.
4. Un PR de `develop` hacia `main` ejecuta además el análisis de SonarCloud.
5. Las correcciones urgentes salen de `main` en una rama `hotfix/*`.

Pull Requests de referencia:

- PR #7 (`develop` → `main`), que integró los PR #1 a #6 y 13 commits.
- PENDIENTE: agregar el enlace del PR del hotfix de demostración.

## 3. Pipeline CI/CD

Archivo: `.github/workflows/` (workflow «CI - Pruebas, seguridad y publicación»).

### Disparadores

| Evento | Resultado |
|---|---|
| `push` a `develop` | Pruebas, Snyk y publicación de imágenes en Docker Hub |
| `pull_request` hacia `main` | Pruebas, Snyk y análisis SonarCloud con Quality Gate. No publica |

### Jobs

| Job | Qué hace | Bloquea si... |
|---|---|---|
| `calidad` | Construye la imagen de pruebas, ejecuta los tests unitarios dentro del contenedor, genera JaCoCo, ejecuta Snyk y, en PR, SonarCloud | Falla una prueba, Snyk detecta severidad alta o crítica, o el Quality Gate falla |
| `publicar` | Inicia sesión en Docker Hub y publica backend y frontend | No corre si `calidad` falla |

`publicar` depende de `calidad` (`needs`), por lo que no se publica nada si algún control falla.

### Reportes (artefactos de cada ejecución)

- `pruebas-jacoco`: reporte de cobertura y de pruebas.
- `snyk-report`: resultado del escaneo de dependencias en JSON.

## 4. Seguridad y gobernanza

- Credenciales en **GitHub Secrets** y **Variables**: `DOCKERHUB_TOKEN`, `SNYK_TOKEN`, `SONAR_TOKEN`, `SONAR_ORGANIZATION`, `SONAR_PROJECT_KEY`, y la variable `DOCKERHUB_USERNAME`.
- Snyk bloquea el pipeline con umbral de severidad **alta** (`--severity-threshold=high`).
- SonarCloud evalúa el Quality Gate en cada PR hacia `main` y el pipeline espera su resultado.
- Permisos del workflow limitados a `contents: read`.
- Acción de instalación de Snyk fijada a un commit específico.

### Gestión de vulnerabilidades

Se actualizaron dependencias (Spring Boot 4.1.3 y PostgreSQL 42.7.15). Con eso Snyk pasó de 12 hallazgos (4 críticos y 8 altos) a uno alto.

| Hallazgo | Detalle |
|---|---|
| ID | `SNYK-JAVA-ORGGLASSFISHJAXB-20883142` (XXE) |
| Paquete | `org.glassfish.jaxb:jaxb-core@4.0.9`, dependencia transitiva de Hibernate |
| Estado | Snyk no ofrece actualización ni parche |
| Tratamiento | Excepción temporal en `musica/.snyk`, con vencimiento el `2026-12-31` |

La excepción no corrige la vulnerabilidad. Solo permite continuar mientras no exista una versión corregida, y debe revisarse al vencer.

- PENDIENTE: escaneo de secretos verificable (por ejemplo, Secret Scanning y Push Protection de GitHub, con evidencia).
- PENDIENTE: protección de ramas (ruleset) con aprobación obligatoria de PR.

## 5. Imágenes en Docker Hub

| Imagen | Etiquetas |
|---|---|
| `matidroid12/musica-backend` | `develop`, `<sha del commit>` |
| `matidroid12/musica-frontend` | `develop`, `<sha del commit>` |

La etiqueta con el SHA permite trazar cada imagen hasta su commit.

## 6. Despliegue en Kubernetes (simulado)

PENDIENTE: describir manifiestos (`Deployment`, `Service`), el entorno usado y la evidencia de la simulación.

## 7. Observabilidad

PENDIENTE: describir la configuración de CloudWatch (logs, métricas y alarma) con evidencias. Indicar si se usará Istio o se justifica su omisión.

## 8. Pruebas de aceptación

PENDIENTE: casos de prueba, resultados y aprobaciones.

## 9. Cómo ejecutar el proyecto

```bash
git clone [https://github.com/MatiDroid1/2026_2_DevOps_EFT.git](https://github.com/MatiDroid1/2026_2_DevOps_EFT.git)
cd 2026_2_DevOps_EFT
docker build --target test -t musica-test ./musica
docker run --rm musica-test
```

Para ejecutar las imágenes publicadas:

```bash
docker pull matidroid12/musica-backend:develop
docker pull matidroid12/musica-frontend:develop
```

## 10. Uso de inteligencia artificial

Se usó Perplexity como apoyo para interpretar errores del pipeline, entender conceptos de seguridad y revisar decisiones técnicas. Cada sugerencia fue revisada y comprendida por el equipo antes de aplicarse, y algunas se descartaron o ajustaron.

## 11. Integrantes y conclusiones

PENDIENTE: 

## Alcance y limitaciones

- La cobertura de pruebas se genera con JaCoCo en cada ejecución. PENDIENTE: confirmar que SonarCloud la importa (hoy aparece sin datos de cobertura en `main`).
- Los resultados corresponden a ejecuciones específicas y pueden cambiar con nuevas dependencias.
- No se desplegó infraestructura en AWS en esta evaluación.