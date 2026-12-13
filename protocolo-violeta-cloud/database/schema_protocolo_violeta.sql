-- ============================================================================
-- BASE DE DATOS RELACIONAL: PROTOCOLO VIOLETA (PostgreSQL 15+)
-- Instituciones de referencia: HUN - UNAL | Normativa: Res. 0459/2012, Ley 1581/2012
-- 17 Entidades con integridad referencial, cifrado y auditoría inalterable
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ROLES
CREATE TABLE roles (
    id_rol SERIAL PRIMARY KEY,
    codigo_rol VARCHAR(40) UNIQUE NOT NULL,
    nombre_rol VARCHAR(100) NOT NULL,
    descripcion TEXT NOT NULL,
    acceso_clinico BOOLEAN NOT NULL DEFAULT FALSE,
    acceso_psicologico_sensible BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2. PERMISOS
CREATE TABLE permisos (
    id_permiso SERIAL PRIMARY KEY,
    codigo_permiso VARCHAR(60) UNIQUE NOT NULL,
    modulo VARCHAR(60) NOT NULL,
    descripcion TEXT NOT NULL
);

CREATE TABLE roles_permisos (
    id_rol INT REFERENCES roles(id_rol) ON DELETE RESTRICT,
    id_permiso INT REFERENCES permisos(id_permiso) ON DELETE RESTRICT,
    PRIMARY KEY (id_rol, id_permiso)
);

-- 3. USUARIOS
CREATE TABLE usuarios (
    id_usuario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(60) UNIQUE NOT NULL,
    correo_institucional VARCHAR(150) UNIQUE NOT NULL,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    tarjeta_profesional VARCHAR(60),
    servicio_asistencial VARCHAR(100) NOT NULL,
    id_rol INT NOT NULL REFERENCES roles(id_rol),
    password_hash TEXT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    intentos_fallidos INT NOT NULL DEFAULT 0,
    bloqueado_hasta TIMESTAMPTZ,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. SESIONES
CREATE TABLE sesiones (
    id_sesion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL REFERENCES usuarios(id_usuario),
    token_hash TEXT UNIQUE NOT NULL,
    inicio_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ultima_actividad TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expira_en TIMESTAMPTZ NOT NULL,
    revocada BOOLEAN NOT NULL DEFAULT FALSE,
    ip_origen INET
);

-- 5. PACIENTES (Separación lógica de datos identificativos)
CREATE TABLE pacientes (
    id_paciente UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo_documento VARCHAR(20) NOT NULL,
    numero_documento_cifrado BYTEA NOT NULL,
    hash_busqueda_documento VARCHAR(64) UNIQUE NOT NULL,
    nombres_cifrados BYTEA NOT NULL,
    apellidos_cifrados BYTEA NOT NULL,
    fecha_nacimiento DATE NOT NULL,
    sexo_registrado VARCHAR(30),
    identidad_genero VARCHAR(60),
    telefono_seguro_cifrado BYTEA,
    correo_cifrado BYTEA,
    direccion_cifrada BYTEA,
    contacto_autorizado_cifrado BYTEA,
    observaciones_administrativas TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. HISTORIAS CLÍNICAS
CREATE TABLE historias_clinicas (
    id_hc UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    numero_hc VARCHAR(30) UNIQUE NOT NULL,
    codigo_interno VARCHAR(30) UNIQUE NOT NULL,
    id_paciente UUID UNIQUE NOT NULL REFERENCES pacientes(id_paciente) ON DELETE RESTRICT,
    id_profesional_responsable UUID NOT NULL REFERENCES usuarios(id_usuario),
    institucion_sede VARCHAR(150) NOT NULL,
    estado_hc VARCHAR(30) NOT NULL DEFAULT 'ACTIVA',
    fecha_apertura DATE NOT NULL DEFAULT CURRENT_DATE,
    hora_apertura TIME NOT NULL DEFAULT CURRENT_TIME
);

-- 7. ANTECEDENTES
CREATE TABLE antecedentes (
    id_antecedente UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_hc UUID NOT NULL REFERENCES historias_clinicas(id_hc) ON DELETE RESTRICT,
    personales TEXT,
    patologicos TEXT,
    farmacologicos TEXT,
    alergias TEXT,
    ginecoobstetricos TEXT,
    psicologicos_protegidos BYTEA,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CONSENTIMIENTOS
CREATE TABLE consentimientos (
    id_consentimiento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_hc UUID NOT NULL REFERENCES historias_clinicas(id_hc) ON DELETE RESTRICT,
    tipo_consentimiento VARCHAR(100) NOT NULL,
    otorgado BOOLEAN NOT NULL,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    id_profesional UUID NOT NULL REFERENCES usuarios(id_usuario),
    observaciones TEXT
);

-- 9. ATENCIONES
CREATE TABLE atenciones (
    id_atencion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_hc UUID NOT NULL REFERENCES historias_clinicas(id_hc) ON DELETE RESTRICT,
    id_profesional UUID NOT NULL REFERENCES usuarios(id_usuario),
    servicio VARCHAR(80) NOT NULL,
    tipo_valoracion VARCHAR(100) NOT NULL,
    motivo_atencion TEXT NOT NULL,
    hallazgos_clinicos TEXT NOT NULL,
    plan_atencion TEXT NOT NULL,
    firma_electronica_hash TEXT NOT NULL,
    validada BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. EVOLUCIONES (Inalterables + Adendas auditables Res. 1995/1999)
CREATE TABLE evoluciones (
    id_evolucion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_atencion UUID NOT NULL REFERENCES atenciones(id_atencion) ON DELETE RESTRICT,
    nota_evolucion TEXT NOT NULL,
    es_adenda BOOLEAN NOT NULL DEFAULT FALSE,
    id_evolucion_padre UUID REFERENCES evoluciones(id_evolucion),
    justificacion_adenda TEXT,
    id_profesional UUID NOT NULL REFERENCES usuarios(id_usuario),
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. DIAGNÓSTICOS
CREATE TABLE diagnosticos (
    id_diagnostico UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_atencion UUID NOT NULL REFERENCES atenciones(id_atencion) ON DELETE RESTRICT,
    codigo_cie10 VARCHAR(15) NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    principal BOOLEAN NOT NULL DEFAULT FALSE
);

-- 12. MEDICAMENTOS
CREATE TABLE medicamentos (
    id_medicamento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_atencion UUID NOT NULL REFERENCES atenciones(id_atencion) ON DELETE RESTRICT,
    nombre_generico VARCHAR(150) NOT NULL,
    esquema_profilaxis BOOLEAN NOT NULL DEFAULT FALSE,
    posologia TEXT NOT NULL
);

-- 13. PROCEDIMIENTOS
CREATE TABLE procedimientos (
    id_procedimiento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_atencion UUID NOT NULL REFERENCES atenciones(id_atencion) ON DELETE RESTRICT,
    codigo_cups VARCHAR(20),
    descripcion TEXT NOT NULL,
    resultado_resumen TEXT
);

-- 14. IDENTIFICACIONES VIOLETA (Manilla discreta)
CREATE TABLE identificaciones_violeta (
    id_identificacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_hc UUID NOT NULL REFERENCES historias_clinicas(id_hc) ON DELETE RESTRICT,
    identificador_institucional_discreto VARCHAR(30) NOT NULL,
    codigo_verificacion VARCHAR(30) UNIQUE NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVA',
    emitida_por UUID NOT NULL REFERENCES usuarios(id_usuario),
    emitida_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    motivo_revocacion TEXT
);

-- 15. CÓDIGOS QR (Sin datos clínicos embebidos)
CREATE TABLE codigos_qr (
    id_qr UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_identificacion UUID UNIQUE NOT NULL REFERENCES identificaciones_violeta(id_identificacion),
    token_opaco VARCHAR(128) UNIQUE NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. SEGUIMIENTOS
CREATE TABLE seguimientos (
    id_seguimiento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_hc UUID NOT NULL REFERENCES historias_clinicas(id_hc) ON DELETE RESTRICT,
    servicio_destino VARCHAR(80) NOT NULL,
    necesidad_pendiente TEXT NOT NULL,
    fecha_programada DATE NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE'
);

-- 17. AUDITORÍAS (Tabla append-only sin UPDATE ni DELETE)
CREATE TABLE auditorias (
    id_auditoria BIGSERIAL PRIMARY KEY,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    id_usuario UUID REFERENCES usuarios(id_usuario),
    rol_usuario VARCHAR(40) NOT NULL,
    accion VARCHAR(80) NOT NULL,
    numero_hc_afectada VARCHAR(30),
    justificacion_asistencial TEXT NOT NULL,
    resultado VARCHAR(30) NOT NULL,
    ip_origen INET
);
