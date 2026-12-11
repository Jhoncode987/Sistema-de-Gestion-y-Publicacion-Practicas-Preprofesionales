# Reglamento y Guía Operativa de Prácticas Preprofesionales — UNSCH

Documento fuente oficial del portal de prácticas preprofesionales de la Universidad Nacional de San Cristóbal de Huamanga (UNSCH), basado en las normas académicas de la Escuela Profesional de Ingeniería de Sistemas y en las reglas implementadas en el sistema.

## Requisitos del Estudiante

Para crear una cuenta de estudiante en el portal se exige obligatoriamente un correo institucional con dominio `@unsch.edu.pe` (o un subdominio institucional de `unsch.edu.pe`). No se aceptan correos personales como Gmail o Hotmail para cuentas estudiantiles.

Al registrarse, el estudiante debe proporcionar su nombre completo (entre 2 y 120 caracteres), una contraseña segura de entre 8 y 128 caracteres (almacenada con hash `scrypt` y nunca en texto plano), su código de estudiante de 6 a 10 dígitos numéricos y su perfil académico inicial: carrera profesional (entre 3 y 150 caracteres), ciclo académico vigente (entre 1 y 10) y créditos aprobados declarados (entre 0 y 250).

Según las normas académicas generales del currículo de Ingeniería de Sistemas de la UNSCH, para realizar prácticas preprofesionales el estudiante debe haber acumulado un **mínimo obligatorio de 160 créditos aprobados**. Las sesiones iniciadas en el portal emiten un token JWT HS256 válido durante 8 horas, y el inicio de sesión aplica un límite de intentos fallidos para proteger las cuentas (tras varios fallos consecutivos se bloquea temporalmente con código 429).

## Verificación de Créditos PDF

Mientras no exista integración directa autorizada con el sistema académico institucional (SIGA), el perfil académico declarado por el estudiante no basta por sí solo para postular: únicamente cuentan los créditos verificados por la coordinación de prácticas.

Para obtener la verificación, el estudiante debe exportar su reporte de notas desde la intranet institucional en formato PDF y subirlo en el portal desde su panel. El archivo debe cumplir estrictamente tres validaciones técnicas: ser un documento PDF real (cabecera binaria `%PDF-`), no estar vacío y no superar el tamaño máximo de **2 MB** (`2,097,152` bytes). Solo se conserva un reporte vigente por estudiante; si sube uno nuevo, reemplaza al anterior.

La coordinación revisa el PDF del estudiante (documento visible exclusivamente para el rol coordinador), suma los créditos aprobados y registra el total verificado (entre 0 y 250), guardando quién realizó la verificación y en qué fecha y hora. Si el estudiante modifica posteriormente sus créditos declarados en su perfil académico, la verificación previa se invalida automáticamente y debe ser revisada nuevamente. Si guarda su perfil sin cambiar el número de créditos, conserva su verificación.

## Publicación y Aprobación de Ofertas

Las empresas pueden registrarse en el portal utilizando cualquier correo electrónico válido, un número de RUC de exactamente 11 dígitos numéricos y su razón social (entre 2 y 150 caracteres). La cuenta de coordinador nunca se registra desde el portal público; solo se crea mediante script administrativo interno.

Cuando una empresa publica una oferta de prácticas, esta siempre nace en estado `pendiente_revision` y nunca aparece de inmediato ante los estudiantes. La empresa no puede indicar ni falsificar el identificador de otra empresa en su solicitud: el sistema asocia automáticamente la oferta a la empresa propietaria de la sesión autenticada.

Toda oferta debe especificar título (5 a 200 caracteres), descripción detallada (20 a 2000 caracteres), carrera objetivo (3 a 150 caracteres), ciclo mínimo requerido (entero entre 1 y 10), créditos mínimos requeridos (entre **160 y 250**, con 160 por defecto por norma de la Escuela), modalidad (`presencial`, `remota` o `hibrida`), cantidad de vacantes (entre 1 y 100) y fecha límite de postulación en formato `AAAA-MM-DD`, que debe ser posterior a la fecha actual en hora de Lima y no superar los 365 días.

La aprobación de empresas y la aprobación de ofertas son procesos separados a cargo del coordinador. Para publicar una oferta (`publicada`), la empresa propietaria debe haber sido previamente aprobada (`aprobada`) y la fecha límite debe estar vigente; si no, el sistema rechaza la publicación con conflicto `EMPRESA_NO_APROBADA` u `OFERTA_VENCIDA`. Si el coordinador rechaza una empresa o una oferta, debe ingresar un motivo obligatorio de entre 5 y 500 caracteres. Las decisiones institucionales son atómicas y quedan auditadas con responsable y fecha.

Las ofertas nunca se eliminan del sistema para preservar el historial y la trazabilidad de las postulaciones: tanto la empresa dueña (en estado `pendiente_revision` o `publicada`) como la coordinación (en estado `publicada`, indicando un motivo obligatorio) solo pueden pasarlas al estado `cerrada`.

## Postulación y Vacantes

Los estudiantes autenticados pueden buscar ofertas publicadas, de empresas aprobadas y con fecha límite vigente aplicando filtros de modalidad, carrera, ciclo y búsqueda de texto, con paginación de hasta 50 resultados por página.

Para que una postulación sea aceptada al enviarse, el estudiante debe cumplir simultáneamente todas las reglas de elegibilidad:
1. Tener su perfil académico completo (carrera, ciclo y créditos).
2. Contar con sus **créditos verificados** por la coordinación (`CREDITOS_NO_VERIFICADOS` en caso contrario).
3. No tener otra práctica actualmente en estado `aceptada` (`YA_TIENE_PRACTICA`).
4. Postular a una oferta publicada y vigente (`OFERTA_NO_VIGENTE`).
5. Coincidir en la carrera solicitada por la oferta (la comparación ignora mayúsculas, espacios extra y tildes), cumplir el ciclo mínimo y alcanzar al menos el mayor valor entre los **160 créditos** del reglamento de la Escuela y los créditos mínimos que pida la oferta (`NO_ELEGIBLE` con la lista exacta de motivos).
6. No haber postulado anteriormente a la misma oferta: una restricción única en PostgreSQL `(oferta_id, estudiante_id)` impide duplicados incluso ante solicitudes concurrentes (`POSTULACION_DUPLICADA`).

Un estudiante puede retirar una postulación propia únicamente mientras se encuentre en estado `pendiente`, pasando a estado `retirada`. Una postulación retirada se conserva en el historial y no permite volver a postular a la misma oferta.

Solo la empresa propietaria de la oferta puede visualizar a sus postulantes y aceptar o rechazar candidaturas (el rechazo admite un motivo opcional de hasta 500 caracteres). Al aceptar a un postulante, el sistema usa bloqueos consultivos transaccionales por oferta y por estudiante en PostgreSQL (`pg_advisory_xact_lock`) para garantizar dos invariantes: nunca se acepta a más personas que las vacantes disponibles (`SIN_CUPO`), y un estudiante solo puede tener una práctica aceptada a la vez (`ESTUDIANTE_YA_ACEPTADO`). Al ser aceptado, todas las demás postulaciones pendientes del estudiante se retiran automáticamente con el motivo *"Aceptado en otra práctica"*. Cuando se cubre la última vacante de una oferta, las postulaciones pendientes restantes se rechazan automáticamente con el motivo *"Las vacantes de la oferta ya fueron cubiertas"* y la oferta pasa automáticamente a estado `cerrada` con motivo *"Vacantes completas"*.

## Finalización y Docente Asesor

Conforme a la norma de la Escuela Profesional de Ingeniería de Sistemas, cada práctica preprofesional aceptada debe ser monitoreada por un **docente asesor** designado por la dirección o coordinación de escuela.

Únicamente el rol coordinador puede registrar o actualizar el nombre del docente asesor (entre 3 y 120 caracteres) sobre una postulación en estado `aceptada`. Si la postulación se encuentra en cualquier otro estado, la operación se rechaza con conflicto `TRANSICION_INVALIDA`. El nombre del docente asesor asignado y la fecha de asignación quedan visibles para el estudiante, la empresa y la coordinación.

Cuando el estudiante concluye su periodo de prácticas, tanto la empresa propietaria de la oferta como el coordinador pueden marcar la práctica `aceptada` como `finalizada`. Al finalizar una práctica: la vacante ocupada continúa contando como cubierta en la oferta original, el registro permanece en el historial académico del estudiante y el estudiante queda nuevamente habilitado para postular a futuras ofertas si lo necesita.

## Preguntas Frecuentes del Portal

**¿Por qué no puedo postular aunque ya registré más de 160 créditos?**
Porque mientras no exista integración directa con SIGA, el sistema exige que la coordinación verifique tus créditos a partir de tu reporte de notas en PDF. Debes subir tu reporte en PDF (máximo 2 MB) desde tu panel y esperar la validación de la coordinación.

**¿Qué pasa si cambio mis créditos después de estar verificado?**
Si modificas el número de créditos aprobados en tu perfil académico, tu verificación se invalida automáticamente y necesitarás una nueva revisión de la coordinación. Si actualizas únicamente tu carrera o ciclo manteniendo exactamente los mismos créditos, conservas tu verificación.

**¿Puedo postular a varias ofertas al mismo tiempo?**
Sí, puedes tener varias postulaciones en estado `pendiente` mientras no hayas sido aceptado en ninguna práctica. Sin embargo, solo puedes tener una práctica `aceptada` a la vez: en cuanto una empresa te acepta, tus demás postulaciones pendientes se retiran automáticamente.

**¿Puedo volver a postular a una oferta si retiré mi postulación?**
No. La postulación retirada permanece registrada como historial y la restricción única por oferta y estudiante impide crear una segunda postulación para la misma oferta.

**¿Cómo se crea una cuenta de coordinador?**
Por seguridad institucional, nadie puede autorregistrarse como coordinador desde el formulario web (el sistema responde 400). Las cuentas de coordinación solo se crean internamente mediante el script administrativo del backend.

**¿Por qué una oferta publicada por una empresa todavía no aparece en el buscador?**
Toda oferta nueva queda en estado `pendiente_revision`. Solo será visible para los estudiantes después de que el coordinador apruebe tanto a la empresa como a la oferta y siempre que su fecha límite esté vigente.
