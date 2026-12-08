# Evaluación Final Transversal: Pipeline CI/CD, seguridad y despliegue

Catálogo de música (backend Spring Boot + frontend) contenerizado con Docker, con integración continua en GitHub Actions, análisis de calidad y seguridad, publicación automática de imágenes en Docker Hub y despliegue en Kubernetes sobre Amazon EKS.

> Ingeniería DevOps. Repositorio: `MatiDroid1/2026_2_DevOps_EFT`

## Tabla de contenidos

1. Arquitectura
2. Estrategia de ramas
3. Pipeline CI/CD
4. Seguridad y gobernanza
5. Imágenes en Docker Hub
6. Despliegue en Kubernetes (Amazon EKS)
7. Observabilidad
8. Pruebas de aceptación
9. Cómo ejecutar el proyecto
10. Uso de inteligencia artificial
11. Integrantes y conclusiones
12. Alcance y limitaciones

## 1. Arquitectura

| Componente | Tecnología | Función |
|---|---|---|
| Backend (`musica/`) | Spring Boot 4.1.3, Java 21, Maven | API REST del catálogo |
| Base de datos | PostgreSQL (driver 42.7.15) | Persistencia |
| Frontend (`frontend/`) | Nginx, HTML/CSS/JS | Interfaz web |
| Imágenes | Docker (Dockerfile multi-etapa en backend) | Empaquetado |
| Registro | Docker Hub | `matidroid12/musica-backend`, `matidroid12/musica-frontend` |
| CI/CD | GitHub Actions | Pruebas, seguridad, calidad, publicación y despliegue |
| Orquestación | Kubernetes en Amazon EKS (`musica-eft`, `us-east-1`) | Ejecución de la aplicación |
| Observabilidad | Amazon CloudWatch | Logs, métricas y alarma |

## 2. Estrategia de ramas

| Rama | Tipo | Propósito |
|---|---|---|
| `main` | Permanente | Código estable. Solo recibe cambios por Pull Request. Su push dispara el despliegue a EKS |
| `develop` | Permanente | Integración. Su push dispara pruebas, Snyk y publicación en Docker Hub |
| `feature/*` | Temporal | Nuevas funciones o mejoras. Nace de `develop` y vuelve a `develop` por PR |
| `hotfix/*` | Temporal | Correcciones urgentes. Nace de `main`, vuelve a `main` por PR y luego se integra a `develop` |

Flujo:

1. Se crea una rama `feature/*` desde `develop`.
2. Se abre un PR hacia `develop`.
3. Al fusionar, el push a `develop` ejecuta el pipeline y publica las imágenes.
4. Un PR de `develop` hacia `main` ejecuta además el análisis de SonarCloud.
5. Al fusionar en `main`, se ejecuta el despliegue a EKS.
6. Las correcciones urgentes salen de `main` en una rama `hotfix/*`.

Pull Requests de referencia:

- PR #7 (`develop` → `main`), que integró los PR #1 a #6 y 13 commits.
- PR #22, #24 y #26: workflow de despliegue a EKS, su disparo en `push` a `main` y la aplicación de manifiestos con prueba de aceptación.
- PR #27 (`develop` → `main`): llevó a `main` el despliegue automático con prueba de aceptación.
- PENDIENTE: agregar el enlace del PR del hotfix de demostración.

## 3. Pipeline CI/CD

### Integración continua

Archivo: `.github/workflows/ci.yml` (workflow «CI - Pruebas, seguridad y publicación»).

| Evento | Resultado |
|---|---|
| `push` a `develop` | Pruebas, Snyk y publicación de imágenes en Docker Hub |
| `pull_request` hacia `main` | Pruebas, Snyk y análisis SonarCloud con Quality Gate. No publica |

| Job | Qué hace | Bloquea si... |
|---|---|---|
| `calidad` | Construye la imagen de pruebas, ejecuta los tests unitarios dentro del contenedor, genera JaCoCo, ejecuta Snyk y, en PR, SonarCloud | Falla una prueba, Snyk detecta severidad alta o crítica, o el Quality Gate falla |
| `publicar` | Inicia sesión en Docker Hub y publica backend y frontend | No corre si `calidad` falla |

`publicar` depende de `calidad` (`needs`), por lo que no se publica nada si algún control falla.

Reportes (artefactos de cada ejecución):

- `pruebas-jacoco`: reporte de cobertura y de pruebas.
- `snyk-report`: resultado del escaneo de dependencias en JSON.

### Despliegue continuo

Archivo: `.github/workflows/deploy-eks.yml` («Deploy a EKS»). Se dispara en `push` a `main` y de forma manual (`workflow_dispatch`). Usa `permissions: contents: read` y `concurrency` para evitar despliegues simultáneos.

Pasos:

1. Configura las credenciales de AWS desde GitHub Secrets.
2. Verifica la identidad y conecta con el clúster `musica-eft`.
3. Verifica los nodos.
4. Aplica los manifiestos de `k8s/` con `kubectl apply`.
5. Reinicia backend y frontend para tomar las imágenes más recientes.
6. Espera el resultado de `rollout status` de los tres Deployments.
7. Ejecuta la prueba de aceptación sobre el LoadBalancer del frontend.
8. Muestra el estado final de los pods.

Si un paso falla, el workflow termina en rojo y el despliegue no se da por válido.

Nota: el workflow heredado `verificar-aws.yml` pertenece a una evaluación anterior y apunta a recursos que ya no existen. [COMPLETAR: indicar si se retiró o se mantiene solo como referencia.]

## 4. Seguridad y gobernanza

- Credenciales en **GitHub Secrets** y **Variables**: `DOCKERHUB_TOKEN`, `SNYK_TOKEN`, `SONAR_TOKEN`, `SONAR_ORGANIZATION`, `SONAR_PROJECT_KEY`, las credenciales temporales de AWS y la variable `DOCKERHUB_USERNAME`.
- Snyk bloquea el pipeline con umbral de severidad **alta** (`--severity-threshold=high`).
- SonarCloud evalúa el Quality Gate en cada PR hacia `main` y el pipeline espera su resultado.
- Permisos de los workflows limitados a `contents: read`.
- Acción de instalación de Snyk fijada a un commit específico.
- En Kubernetes, el backend se ejecuta sin privilegios (`runAsNonRoot`, `allowPrivilegeEscalation: false`, capacidades descartadas) y sin montar el token de la cuenta de servicio. La contraseña de la base de datos está en un Secret que no se versiona.

### Gestión de vulnerabilidades

Se actualizaron dependencias (Spring Boot 4.1.3 y PostgreSQL 42.7.15). Con eso Snyk pasó de 12 hallazgos (4 críticos y 8 altos) a uno alto.

| Hallazgo | Detalle |
|---|---|
| ID | `SNYK-JAVA-ORGGLASSFISHJAXB-20883142` (XXE) |
| Paquete | `org.glassfish.jaxb:jaxb-core@4.0.9`, dependencia transitiva de Hibernate |
| Estado | Snyk no ofrece actualización ni parche |
| Tratamiento | Excepción temporal en `musica/.snyk`, con vencimiento el `2026-12-31` |

La excepción no corrige la vulnerabilidad. Solo permite continuar mientras no exista una versión corregida, y debe revisarse al vencer.

### Protección de ramas

`main` y `develop` están protegidas y exigen checks obligatorios (pruebas en contenedor, Snyk y Sonar, y el Quality Gate de SonarCloud). [COMPLETAR: indicar si se exige aprobación de revisor.] Al ser único colaborador, algunos PR se fusionaron con bypass de las reglas: [COMPLETAR: números de PR confirmados en GitHub].

- PENDIENTE: escaneo de secretos verificable (por ejemplo, Secret Scanning y Push Protection de GitHub, con evidencia).

## 5. Imágenes en Docker Hub

| Imagen | Etiquetas |
|---|---|
| `matidroid12/musica-backend` | `develop`, `<sha del commit>` |
| `matidroid12/musica-frontend` | `develop`, `<sha del commit>` |

La etiqueta con el SHA permite trazar cada imagen hasta su commit.

## 6. Despliegue en Kubernetes (Amazon EKS)

Clúster `musica-eft`, región `us-east-1`, namespace `musica`, laboratorio con el rol `LabRole`. Los manifiestos están en `k8s/`.

| Recurso | Detalle |
|---|---|
| `musica-backend` | Deployment (1 réplica), Service `ClusterIP` en el puerto 8080, probes `startup` y `readiness` en `/actuator/health`, requests y limits de CPU y memoria |
| `musica-frontend` | Deployment (1 réplica), Service `LoadBalancer` en el puerto 80, probes `startup`, `readiness` y `liveness` en `/` |
| `postgres` | Deployment con Service interno |
| ConfigMap `musica-config` | Perfil `prod`, URL y usuario de la base de datos |
| HPA | Escalado automático del backend. [COMPLETAR: métrica y rango de réplicas] |

La contraseña de la base de datos vive en el Secret `musica-db-secret`, creado manualmente en el clúster. No se versiona en el repositorio.

Evidencias:

<img width="853" height="299" alt="image" src="https://github.com/user-attachments/assets/d4875661-b33f-401a-ac86-14949060bd04" />
-
<img width="877" height="353" alt="image" src="https://github.com/user-attachments/assets/a2904a52-d546-4574-aac6-c6eaaf0a8d12" />
-
<img width="869" height="421" alt="image" src="https://github.com/user-attachments/assets/5d98f60e-9881-4531-9b2a-095a08f703bd" />


Consideraciones:

- Las imágenes se despliegan con la etiqueta `develop` y `imagePullPolicy: Always`. El workflow fuerza un `rollout restart` para tomar la versión más reciente. No se fija el SHA en el manifiesto.
- El laboratorio tiene un solo nodo, lo que limita la capacidad durante los reinicios.
- Las credenciales de AWS del laboratorio son temporales y se actualizan en los secretos del repositorio.

## 7. Observabilidad

Se usa Amazon CloudWatch sobre el clúster EKS.

| Elemento | Configuración |
|---|---|
| Logs | [COMPLETAR: log groups o forma de recolección] |
| Métricas | [COMPLETAR: métricas revisadas] |
| Alarma | [COMPLETAR: nombre, métrica, umbral y período] |
| Notificación | Correo mediante [COMPLETAR: SNS u otro servicio] |

## 8. Pruebas de aceptación

| ID | Caso | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-01 | Los manifiestos se aplican sin error | Paso `kubectl apply` del workflow | [COMPLETAR: run y fecha] |
| AC-02 | Backend listo | `rollout status` con probe en `/actuator/health` | [COMPLETAR] |
| AC-03 | Frontend listo y accesible | `rollout status` y `curl --fail` al LoadBalancer | [COMPLETAR] |
| AC-04 | Pods estables | `kubectl get pods -n musica` en estado `Running` | [COMPLETAR] |
| AC-05 | Pruebas unitarias | JaCoCo: 98 % de instrucciones y 80 % de ramas | Aprobado en CI |

La prueba de aceptación del workflow acepta cualquier respuesta HTTP exitosa del frontend. No valida el contenido de la página.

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

Para desplegar en el clúster (requiere credenciales de AWS vigentes y el Secret `musica-db-secret` creado):

```bash
aws eks update-kubeconfig --region us-east-1 --name musica-eft
kubectl apply -f k8s/
kubectl get pods -n musica
```

## 10. Uso de inteligencia artificial

Se usó Perplexity como apoyo para interpretar errores del pipeline, entender conceptos de seguridad y despliegue, y revisar decisiones técnicas. Cada sugerencia fue revisada y comprendida por el equipo antes de aplicarse, y algunas se descartaron o ajustaron.

## 11. Integrantes y conclusiones

Integrante: Keiton Chaves - Matias Chavez.

Conclusiones: 
Matias: A través del desarrollo de este caso conseguí repasar y fortalecer mis conocimientos sobre lo que significa preparar un despliegue, manteniendo seguridad y observabilidad en ella. La integración de Github Actions con controles automatizados como SonarQube o Snyk conseguí entender cómo revisar la calidad del código de un proyecto para así prevenir vulnerabilidades futuras para que estas no pasen a un entorno de producción. Además que pude reforzar la migración hacia EKS, manteniendo la persistencia con PostgreSQL, sumada a las métricas personalizadas para ir viendo el estado de la EC2 donde habita el proyecto. Con ello pude comprender la visibilidad y resiliencia de una arquitectura con microservicios, complementar con Amazon SNS para los avisos lo que hace que el proyecto sea auditable, tolerante a fallos y el uso de buenas prácticas para futuros proyectos.

Keiton: Mi rol se centró en la evolución de la arquitectura hacia la orquestación de contenedores y la observabilidad en la nube: configuración del clúster en Amazon EKS, gestión del almacenamiento persistente para PostgreSQL, integración de las métricas del backend y CI/CD en Amazon CloudWatch, y la configuración de alertas automatizadas mediante Amazon SNS. Los mayores desafíos estuvieron en asegurar que la comunicación interna entre los componentes en Kubernetes y la recolección de logs y métricas JVM funcionaran de manera estable, además de calibrar las reglas de seguridad en Snyk para detener efectivamente el pipeline ante vulnerabilidades críticas. Este proyecto reforzó en la práctica la importancia de la observabilidad y la seguridad continua en DevOps: no basta con automatizar el despliegue, sino que es indispensable contar con visibilidad en tiempo real y controles estrictos que impidan que código vulnerable llegue a producción. Finalmente, destaco nuevamente que el trabajo colaborativo con mi compañero fue fundamental para abordar la complejidad de esta entrega, complementando nuestras habilidades técnicas y criterios para resolver los inconvenientes durante la implementación.

## 12. Alcance y limitaciones

- La cobertura de pruebas se genera con JaCoCo en cada ejecución. PENDIENTE: confirmar que SonarCloud la importa (hoy aparece sin datos de cobertura en `main`).
- Los resultados corresponden a ejecuciones específicas y pueden cambiar con nuevas dependencias.
- El build de Docker puede fallar de forma intermitente por el límite de peticiones (HTTP 429) de Maven Central. Se resuelve reintentando la ejecución.
- El despliegue se realizó en un clúster EKS de laboratorio con credenciales temporales y un solo nodo. No representa un entorno de producción.
