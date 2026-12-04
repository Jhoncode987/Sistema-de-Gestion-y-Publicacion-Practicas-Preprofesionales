# Principios SOLID y patrones de diseño en el código

Sprint 2, actividad 6. Cada punto señala dónde se aplica en el código y, si corresponde, qué no se aplicó. Complementa la sección 8 del [diseño interno](../03-diseno-de-software/diseno-interno/01-diseno-interno.md).

## Principios SOLID

| Principio | Cómo se aplica | Dónde |
|---|---|---|
| **S** Responsabilidad única | Cada caso de uso hace una sola cosa (`postular`, `retirar`, `aceptar`, `finalizar`, `asignarAsesor`…). Las reglas puras viven en `dominio/`, los repositorios y adaptadores técnicos en `infraestructura/`, y los manejadores en `presentacion/` solo traducen HTTP a casos de uso y errores a códigos. | `modules/*/{dominio,aplicacion,infraestructura,presentacion}` |
| **O** Abierto/cerrado | La elegibilidad es una función pura en dominio que devuelve una lista de motivos: agregar una regla es sumar una condición sin tocar el caso de uso. Los errores de dominio llevan códigos estables y la capa HTTP los traduce sin conocer cada caso. | `postulaciones/dominio/elegibilidad.cjs`, `*/dominio/errores.cjs`, `errores-http.cjs` |
| **L** Sustitución de Liskov | Los casos de uso aceptan cualquier objeto que cumpla el contrato de repositorio o servicio técnico (`claves`, `tokens`). Las pruebas usan dobles en memoria y los casos de uso se comportan igual que con PostgreSQL. | `postulaciones.test.cjs`, `identidad.test.cjs`, `*.repository.test.cjs` |
| **I** Segregación de interfaces | Postulaciones no recibe el repositorio completo de Ofertas, sino un contrato con las cuatro funciones que necesita. De Identidad solo recibe `obtenerPerfilUsuario` y `obtenerPerfiles`. Los permisos se separan en `soloEstudiante`, `soloEmpresa`, `soloCoordinador`. | `ofertas/aplicacion/contratos-postulaciones.cjs`, `obtener-perfil.cjs`, `autenticacion.middleware.cjs` |
| **D** Inversión de dependencias | Los casos de uso son fábricas que reciben sus dependencias y puertos por parámetro (`crearPostular`, `crearRegistrarUsuario({ usuariosRepository, tokens, claves })`); ni `dominio/` ni `aplicacion/` importan `pg`, `express` ni `node:crypto`. `server.cjs` es la raíz de composición que los conecta. | `server.cjs`, todos los `crear*` en `aplicacion/` |

## Patrones de diseño

| Patrón | Uso | Dónde |
|---|---|---|
| **Repository** | Aísla el acceso a PostgreSQL detrás de métodos con nombre del negocio. Cambiar una consulta no toca el dominio ni los casos de uso (escenario EQ-04). | `*/infraestructura/*.repository.cjs` |
| **Inyección de dependencias por fábrica** | Reemplaza una clase con constructor: cada fábrica devuelve la función del caso de uso con sus dependencias capturadas. | `crear*` en `aplicacion/` |
| **Fachada / contrato entre módulos** | Un módulo ofrece a otro solo funciones puntuales, sin exponer sus tablas: no hay claves foráneas entre esquemas. | `contratos-postulaciones.cjs`, `obtener-perfil.cjs` |
| **Adaptador de infraestructura (Puertos y Adaptadores)** | Encapsula `node:crypto` (`scrypt` y JWT HS256) fuera del núcleo de aplicación y prepara la elegibilidad como componente intercambiable para el futuro adaptador SIGA. | `identidad/infraestructura/{claves,tokens}.cjs`, `postulaciones/dominio/elegibilidad.cjs` |
| **Manejadores puros** | Los controladores son funciones `(req, res)` sin estado, que se prueban sin levantar Express. | `*.manejadores.cjs`, `auth.routes.cjs` |
| **Cadena de responsabilidad (middleware)** | Autenticación, comprobación de rol y manejador se encadenan en la ruta. El rol se vuelve a comprobar en el caso de uso (defensa en profundidad). | `server.cjs`, `*.routes.cjs` |
| **Transacción con bloqueo consultivo** | Serializa solo las decisiones sobre la misma oferta o el mismo estudiante para no sobrepasar vacantes ni aceptar dos veces. | `postulaciones.repository.cjs` (`aceptar`) |
| **Objeto de error de dominio** | Errores de negocio con nombre y código (`ReglaDeNegocioError`, `TransicionInvalidaError`, `NoEncontradoError`…) que presentación convierte en `4xx`. | `*/dominio/errores.cjs` |

## Lo que no se aplicó y por qué

- **Sin clases ni jerarquías de herencia:** el estilo de fábricas y funciones puras es más simple en JavaScript y facilita las pruebas.
- **Sin contenedor de inyección:** con tres módulos, la composición manual en `server.cjs` es suficiente y explícita.
- **Sin patrón Observer ni mensajería:** las notificaciones diferidas a Sprint 3 no requieren broker (ADR-003 descarta mensajería y servicios externos en esta entrega).
