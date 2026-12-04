| ID | Tipo | Cuenta | Caso | Solicitud | Esperado | Obtenido | Resultado |
|---|---|---|---|---|---|---|---|
| V01 | Autorizado | estA | Estudiante consulta su sesión | `GET /auth/yo` | 200 | 200 | ✔ |
| V02 | Autorizado | estA | Estudiante busca ofertas | `GET /ofertas?carrera=Ingenier%C3%ADa%20de%20Sistemas` | 200 | 200 | ✔ |
| V03 | Autorizado | estA | Estudiante lee filtros | `GET /ofertas/filtros` | 200 | 200 | ✔ |
| V04 | Autorizado | estA | Estudiante actualiza su perfil académico | `PUT /auth/perfil-academico` | 200 | 200 | ✔ |
| V05 | Autorizado | estA | Estudiante A postula a la oferta de A | `POST /postulaciones` | 201 | 201 | ✔ |
| V06 | Autorizado | estA | Estudiante lista sus postulaciones | `GET /postulaciones/mias` | 200 | 200 | ✔ |
| V07 | Autorizado | empA | Empresa A lista sus ofertas | `GET /ofertas/mias` | 200 | 200 | ✔ |
| V08 | Autorizado | empA | Empresa A ve los postulantes de su oferta | `GET /postulaciones/oferta/1003` | 200 | 200 | ✔ |
| V09 | Autorizado | coord | Coordinador ve pendientes | `GET /coordinacion/pendientes` | 200 | 200 | ✔ |
| V10 | Autorizado | coord | Coordinador lista estudiantes | `GET /auth/estudiantes?estado=todos` | 200 | 200 | ✔ |
| V11 | Autorizado | coord | Coordinador descarga el reporte de notas | `GET /auth/estudiantes/2108/reporte` | 200 | 200 | ✔ |
| V12 | Autorizado | coord | Coordinador ve postulaciones | `GET /postulaciones/coordinacion` | 200 | 200 | ✔ |
| V13 | Autorizado | empA | Empresa A acepta a su postulante | `POST /postulaciones/6791/aceptar` | 200 | 200 | ✔ |
| V14 | Autorizado | coord | Coordinador asigna docente asesor | `PUT /postulaciones/6791/asesor` | 200 | 200 | ✔ |
| V15 | Autorizado | estB | Estudiante B postula a la oferta de A | `POST /postulaciones` | 201 | 201 | ✔ |
| V16 | Autorizado | empA | Empresa A rechaza a su postulante | `POST /postulaciones/6792/rechazar` | 200 | 200 | ✔ |
| V17 | Autorizado | estB | Estudiante B postula a la oferta de B | `POST /postulaciones` | 201 | 201 | ✔ |
| V18 | Autorizado | estB | Estudiante B retira su postulación | `POST /postulaciones/6793/retirar` | 200 | 200 | ✔ |
| V19 | Autorizado | empB | Empresa B publica otra oferta | `POST /ofertas` | 201 | 201 | ✔ |
| V20 | Autorizado | empB | Empresa B cierra su oferta | `POST /ofertas/1005/cerrar` | 200 | 200 | ✔ |
| V21 | Autorizado | coord | Coordinador consulta su sesión | `GET /auth/yo` | 200 | 200 | ✔ |
| V22 | Autorizado | empA | Empresa A consulta su sesión | `GET /auth/yo` | 200 | 200 | ✔ |
| V23 | Autorizado | empA | Empresa A finaliza la práctica | `POST /postulaciones/6791/finalizar` | 200 | 200 | ✔ |
| V24 | Autorizado | coord | Coordinador verifica créditos de B | `PUT /auth/estudiantes/2109/verificacion` | 200 | 200 | ✔ |
| V25 | Autorizado | empB | Empresa B busca ofertas | `GET /ofertas` | 200 | 200 | ✔ |
| I01 | Denegado | sin sesión | Sin sesión: buscar ofertas | `GET /ofertas` | 401 | 401 | ✔ |
| I02 | Denegado | sin sesión | Sin sesión: ofertas de empresa | `GET /ofertas/mias` | 401 | 401 | ✔ |
| I03 | Denegado | sin sesión | Sin sesión: publicar oferta | `POST /ofertas` | 401 | 401 | ✔ |
| I04 | Denegado | sin sesión | Sin sesión: ver sesión | `GET /auth/yo` | 401 | 401 | ✔ |
| I05 | Denegado | sin sesión | Sin sesión: cambiar perfil | `PUT /auth/perfil-academico` | 401 | 401 | ✔ |
| I06 | Denegado | sin sesión | Sin sesión: listar estudiantes | `GET /auth/estudiantes` | 401 | 401 | ✔ |
| I07 | Denegado | sin sesión | Sin sesión: verificar créditos | `PUT /auth/estudiantes/2108/verificacion` | 401 | 401 | ✔ |
| I08 | Denegado | sin sesión | Sin sesión: pendientes de coordinación | `GET /coordinacion/pendientes` | 401 | 401 | ✔ |
| I09 | Denegado | sin sesión | Sin sesión: aprobar oferta | `POST /coordinacion/ofertas/1003/aprobar` | 401 | 401 | ✔ |
| I10 | Denegado | sin sesión | Sin sesión: postular | `POST /postulaciones` | 401 | 401 | ✔ |
| I11 | Denegado | sin sesión | Sin sesión: mis postulaciones | `GET /postulaciones/mias` | 401 | 401 | ✔ |
| I12 | Denegado | sin sesión | Sin sesión: aceptar postulación | `POST /postulaciones/6791/aceptar` | 401 | 401 | ✔ |
| I13 | Denegado | sin sesión | Sin sesión: asignar asesor | `PUT /postulaciones/6791/asesor` | 401 | 401 | ✔ |
| I14 | Denegado | sin sesión | Sin sesión: ver todas las postulaciones | `GET /postulaciones/coordinacion` | 401 | 401 | ✔ |
| I15 | Denegado | sin sesión | Token inventado | `GET /ofertas` | 401 | 401 | ✔ |
| I16 | Denegado | sin sesión | Token con firma alterada | `GET /ofertas` | 401 | 401 | ✔ |
| I17 | Denegado | sin sesión | Token de estudiante con rol cambiado a coordinador | `GET /coordinacion/pendientes` | 401 | 401 | ✔ |
| I18 | Denegado | sin sesión | Esquema de autorización distinto de Bearer | `GET /ofertas` | 401 | 401 | ✔ |
| I19 | Denegado | estA | Estudiante: pendientes de coordinación | `GET /coordinacion/pendientes` | 403 | 403 | ✔ |
| I20 | Denegado | estA | Estudiante: aprobar empresa | `POST /coordinacion/empresas/103/aprobar` | 403 | 403 | ✔ |
| I21 | Denegado | estA | Estudiante: aprobar oferta | `POST /coordinacion/ofertas/1004/aprobar` | 403 | 403 | ✔ |
| I22 | Denegado | estA | Estudiante: cerrar oferta como coordinación | `POST /coordinacion/ofertas/1004/cerrar` | 403 | 403 | ✔ |
| I23 | Denegado | estA | Estudiante: publicar oferta | `POST /ofertas` | 403 | 403 | ✔ |
| I24 | Denegado | estA | Estudiante: ofertas de empresa | `GET /ofertas/mias` | 403 | 403 | ✔ |
| I25 | Denegado | estA | Estudiante: listar estudiantes | `GET /auth/estudiantes` | 403 | 403 | ✔ |
| I26 | Denegado | estA | Estudiante: verificarse sus propios créditos | `PUT /auth/estudiantes/2108/verificacion` | 403 | 403 | ✔ |
| I27 | Denegado | estA | Estudiante: asignarse asesor | `PUT /postulaciones/6791/asesor` | 403 | 403 | ✔ |
| I28 | Denegado | estA | Estudiante: ver todas las postulaciones | `GET /postulaciones/coordinacion` | 403 | 403 | ✔ |
| I29 | Denegado | estA | Estudiante: finalizar una práctica | `POST /postulaciones/6791/finalizar` | 403 | 403 | ✔ |
| I30 | Denegado | empA | Empresa: postular | `POST /postulaciones` | 403 | 403 | ✔ |
| I31 | Denegado | empA | Empresa: mis postulaciones | `GET /postulaciones/mias` | 403 | 403 | ✔ |
| I32 | Denegado | empA | Empresa: perfil académico | `PUT /auth/perfil-academico` | 403 | 403 | ✔ |
| I33 | Denegado | empA | Empresa: subir reporte de notas | `PUT /auth/reporte-notas` | 403 | 403 | ✔ |
| I34 | Denegado | empA | Empresa: pendientes de coordinación | `GET /coordinacion/pendientes` | 403 | 403 | ✔ |
| I35 | Denegado | empA | Empresa: autoaprobarse | `POST /coordinacion/empresas/103/aprobar` | 403 | 403 | ✔ |
| I36 | Denegado | empB | Empresa: autoaprobar una oferta | `POST /coordinacion/ofertas/1004/aprobar` | 403 | 403 | ✔ |
| I37 | Denegado | empA | Empresa: listar estudiantes | `GET /auth/estudiantes` | 403 | 403 | ✔ |
| I38 | Denegado | empA | Empresa: verificar créditos | `PUT /auth/estudiantes/2109/verificacion` | 403 | 403 | ✔ |
| I39 | Denegado | empA | Empresa: asignar asesor | `PUT /postulaciones/6791/asesor` | 403 | 403 | ✔ |
| I40 | Denegado | empA | Empresa: retirar una postulación de estudiante | `POST /postulaciones/6793/retirar` | 403 | 403 | ✔ |
| I41 | Denegado | empB | Empresa B: cerrar la oferta de A | `POST /ofertas/1003/cerrar` | 403/404 | 404 | ✔ |
| I42 | Denegado | empB | Empresa B: ver postulantes de la oferta de A | `GET /postulaciones/oferta/1003` | 403/404 | 404 | ✔ |
| I43 | Denegado | empB | Empresa B: aceptar postulación de la oferta de A | `POST /postulaciones/6792/aceptar` | 403/404 | 404 | ✔ |
| I44 | Denegado | empB | Empresa B: finalizar práctica de la oferta de A | `POST /postulaciones/6791/finalizar` | 403/404 | 404 | ✔ |
| I45 | Denegado | estB | Estudiante B: retirar postulación de A | `POST /postulaciones/6791/retirar` | 403/404 | 404 | ✔ |
| I46 | Denegado | estA | Estudiante A: descargar reporte de notas de B | `GET /auth/estudiantes/2109/reporte` | 403 | 403 | ✔ |
| I47 | Denegado | sin sesión | Registro propio como coordinador | `POST /auth/registro` | 400 | 400 | ✔ |
| I48 | Denegado | sin sesión | Registro con rol inventado | `POST /auth/registro` | 400 | 400 | ✔ |
| I49 | Denegado | estA | Estudiante: créditos fuera de rango | `PUT /auth/perfil-academico` | 400 | 400 | ✔ |
| I50 | Denegado | sin sesión | Estudiante con correo no institucional | `POST /auth/registro` | 400 | 400 | ✔ |
