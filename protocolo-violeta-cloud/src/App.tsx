import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Shield,
  Lock,
  UserCheck,
  FilePlus,
  Search,
  QrCode,
  Users,
  Activity,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  FileText,
  Printer,
  RefreshCw,
  Ban,
  PlusCircle,
  History,
  Database,
  Scale,
  KeyRound,
  ChevronRight,
  Menu,
  X,
  HeartHandshake,
  Stethoscope,
  Brain,
  ClipboardCheck,
  ShieldAlert,
  Sparkles,
  Check,
  ArrowRight,
  Server,
  Camera,
} from 'lucide-react';

// ============================================================================
// CONFIGURACIÓN DESDE VARIABLES DE ENTORNO VITE_
// ============================================================================
export const ENV_CONFIG = {
  appName: import.meta.env.VITE_APP_NAME || 'PROTOCOLO VIOLETA',
  appEnv: import.meta.env.VITE_APP_ENV || 'prototype',
  institutionName:
    import.meta.env.VITE_INSTITUTION_NAME ||
    'Hospital Universitario Nacional de Colombia (HUN)',
  academicPartner:
    import.meta.env.VITE_ACADEMIC_PARTNER ||
    'Universidad Nacional de Colombia (UNAL)',
  hunLogoUrl: import.meta.env.VITE_HUN_LOGO_URL || '/images/hun.png',
  unalLogoUrl: import.meta.env.VITE_UNAL_LOGO_URL || '/images/UNAL1.png',
  apiBaseUrl:
    import.meta.env.VITE_API_BASE_URL ||
    'https://api-protocolo-violeta.institucional.local/v1',
  sessionTimeoutMinutes: Math.max(
    1,
    Number(import.meta.env.VITE_SESSION_TIMEOUT_MINUTES || 15)
  ),
  maxLoginAttempts: Math.max(
    1,
    Number(import.meta.env.VITE_MAX_LOGIN_ATTEMPTS || 3)
  ),
  lockoutSeconds: Math.max(
    5,
    Number(import.meta.env.VITE_LOCKOUT_SECONDS || 30)
  ),
  enableDemoCredentials:
    (import.meta.env.VITE_ENABLE_DEMO_CREDENTIALS ?? 'true').toLowerCase() ===
    'true',
};

// ============================================================================
// TIPOS DE DATOS (DOMINIO CLÍNICO, SEGURIDAD Y AUDITORÍA)
// ============================================================================
type UserRole =
  | 'ADMIN_SISTEMA'
  | 'MEDICO'
  | 'ENFERMERIA'
  | 'PSICOLOGIA'
  | 'PERSONAL_ASISTENCIAL';

interface UserAccount {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  service: string;
  professionalCard: string;
  passwordHash: string;
  active: boolean;
  failedAttempts: number;
  lockedUntil: number | null;
  lastLogin: string | null;
}

interface PatientRecord {
  id: string;
  hcNumber: string;
  internalCode: string;
  docType: string;
  docNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  age: number;
  registeredSex: string;
  genderIdentity: string;
  safePhone: string;
  email: string;
  address: string;
  authorizedContact: string;
  adminNotes: string;
  createdAt: string;
  createdTime: string;
  status: 'ACTIVA' | 'EN_SEGUIMIENTO' | 'CERRADA_ADMINISTRATIVA';
  responsibleProfessional: string;
  institution: string;
  clinicalSummary: {
    reasonForCare: string;
    personalHistory: string;
    pathologicalHistory: string;
    pharmacologicalHistory: string;
    allergies: string;
    gynecoObstetricHistory: string;
    psychologicalHistoryRestricted: string;
    currentDiagnoses: string[];
    currentMedications: string[];
    procedures: string[];
    examsAndResults: string;
    referrals: string;
    followUpPlan: string;
  };
  violetaProtection: {
    priorRecordsExist: boolean;
    informedConsentSigned: boolean;
    consentTimestamp: string;
    interventionsCompleted: string[];
    currentCareNeeds: string;
    interdisciplinaryFollowUp: string;
    narrativeDocumentedUnderConsent: boolean;
    protectedClinicalNote: string;
  };
  carePathway: {
    urgencias: { status: 'COMPLETADO' | 'PENDIENTE'; time?: string };
    enfermeria: { status: 'COMPLETADO' | 'PENDIENTE'; time?: string };
    psicologia: { status: 'COMPLETADO' | 'PENDIENTE'; time?: string };
    trabajoSocial: { status: 'COMPLETADO' | 'PENDIENTE'; time?: string };
  };
}

interface AddendumEntry {
  id: string;
  timestamp: string;
  authorName: string;
  authorRole: UserRole;
  reason: string;
  text: string;
  digitalSignature: string;
}

interface ClinicalEncounter {
  id: string;
  hcNumber: string;
  date: string;
  time: string;
  professionalName: string;
  professionalRole: UserRole;
  service: string;
  evaluationType: string;
  reason: string;
  assessment: string;
  clinicalFindings: string;
  diagnoses: string;
  interventions: string;
  procedures: string;
  medications: string;
  carePlan: string;
  followUp: string;
  observations: string;
  digitalSignature: string;
  locked: boolean;
  addenda: AddendumEntry[];
}

interface VioletaWristband {
  id: string;
  hcNumber: string;
  discreteInstitutionCode: string;
  verificationCode: string;
  qrToken: string;
  issuedAt: string;
  issuedBy: string;
  status: 'ACTIVA' | 'REVOCADA' | 'REPUESTA';
  revocationReason?: string;
}

interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  targetHc: string;
  justification: string;
  result: 'PERMITIDO' | 'DENEGADO' | 'ALERTA_SEGURIDAD';
  ipSimulated: string;
}

interface ActiveSession {
  sessionId: string;
  userId: string;
  userName: string;
  role: UserRole;
  startedAt: string;
  lastActivity: string;
  device: string;
  revoked: boolean;
}

// ============================================================================
// UTILIDADES CRIPTOGRÁFICAS Y DE FORMATO
// ============================================================================
async function sha256Hex(message: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const msgUint8 = new TextEncoder().encode(message);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let hash = 0;
  for (let i = 0; i < message.length; i++) {
    const chr = message.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(64, '0');
}

function calculateAgeFromBirthDate(birthDateStr: string): number {
  if (!birthDateStr) return 0;
  const today = new Date();
  const birth = new Date(birthDateStr);
  if (Number.isNaN(birth.getTime())) return 0;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

function formatNowDate(): string {
  return new Date().toISOString().split('T')[0];
}

function formatNowTime(): string {
  return new Date().toTimeString().slice(0, 5);
}

function formatFullTimestamp(): string {
  const now = new Date();
  return `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 8)}`;
}

// ============================================================================
// COMPONENTES DE LOGOTIPOS INSTITUCIONALES ORIGINALES (HUN Y UNAL)
// ============================================================================
const HunLogo: React.FC<{ className?: string }> = ({
  className = 'h-12 w-auto',
}) => {
  const [imgError, setImgError] = useState(false);
  if (!imgError) {
    return (
      <img
        src={ENV_CONFIG.hunLogoUrl}
        alt="Hospital Universitario Nacional de Colombia"
        className={`${className} object-contain select-none`}
        onError={() => setImgError(true)}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 380 110"
      className={className}
      role="img"
      aria-label="Hospital Universitario Nacional de Colombia"
    >
      <g transform="translate(8, 8)">
        <path
          d="M36 0 H48 V36 C48 44 42 48 34 48 H0 V36 H32 C35 36 36 35 36 32 Z"
          fill="#7FB7DC"
        />
        <path
          d="M0 36 H34 C38 36 40 39 40 43 C40 46 37 48 33 48 H0 Z"
          fill="#1D639B"
        />
        <path
          d="M54 0 H66 V32 C66 35 67 36 70 36 H102 V48 H68 C60 48 54 44 54 36 Z"
          fill="#1D639B"
        />
        <path
          d="M54 32 C54 37 58 41 64 41 H102 V48 H66 C58 48 54 43 54 36 Z"
          fill="#7FB7DC"
        />
        <path
          d="M0 54 H34 C42 54 48 58 48 66 V102 H36 V70 C36 67 35 66 32 66 H0 Z"
          fill="#7FB7DC"
        />
        <path d="M36 66 H48 V102 H36 Z" fill="#1D639B" />
        <path
          d="M68 54 H102 V66 H70 C67 66 66 67 66 70 V102 H54 V66 C54 58 60 54 68 54 Z"
          fill="#1D639B"
        />
        <path
          d="M54 66 C54 59 59 54 67 54 H72 C67 57 66 62 66 70 V102 H54 Z"
          fill="#7FB7DC"
        />
      </g>
      <g
        fill="#1D639B"
        fontFamily="Georgia, 'Times New Roman', serif"
        letterSpacing="0.5"
      >
        <text x="128" y="31" fontSize="19" fontWeight="600">
          HOSPITAL
        </text>
        <text x="128" y="52" fontSize="19" fontWeight="600">
          UNIVERSITARIO
        </text>
        <text x="128" y="79" fontSize="27" fontWeight="700">
          NACIONAL
        </text>
        <text x="128" y="99" fontSize="17" fontWeight="600">
          DE COLOMBIA
        </text>
      </g>
    </svg>
  );
};

const UnalLogo: React.FC<{ className?: string }> = ({
  className = 'h-12 w-auto',
}) => {
  const [imgError, setImgError] = useState(false);
  if (!imgError) {
    return (
      <div className="inline-flex items-center bg-[#09090B] px-2.5 py-1.5 rounded-xl border border-slate-800 shadow-sm">
        <img
          src={ENV_CONFIG.unalLogoUrl}
          alt="Universidad Nacional de Colombia"
          className={`${className} object-contain select-none`}
          onError={() => setImgError(true)}
        />
      </div>
    );
  }
  return (
    <svg
      viewBox="0 0 360 110"
      className={className}
      role="img"
      aria-label="Universidad Nacional de Colombia"
    >
      <g transform="translate(10, 6)">
        <path
          d="M44 4 C36 4 32 10 34 16 L24 22 L34 26 L44 22 L54 26 L64 22 L54 16 C56 10 52 4 44 4 Z"
          fill="#34313A"
        />
        <path
          d="M14 22 C6 34 6 58 14 74 C20 84 30 90 44 94 C58 90 68 84 74 74 C82 58 82 34 74 22 C68 30 66 44 68 58 C64 70 55 78 44 82 C33 78 24 70 20 58 C22 44 20 30 14 22 Z"
          fill="#8CC63F"
          stroke="#2E4A1B"
          strokeWidth="1.5"
        />
        <path d="M22 26 H44 V50 H22 Z" fill="#C1272D" />
        <path d="M44 26 H66 V50 H44 Z" fill="#6D6E71" />
        <path d="M22 50 H44 V74 L32 68 L22 50 Z" fill="#6D6E71" />
        <path d="M44 50 H66 L56 68 L44 74 Z" fill="#C1272D" />
        <circle
          cx="44"
          cy="50"
          r="9"
          fill="#397D34"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <text
          x="33"
          y="43"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="bold"
          textAnchor="middle"
        >
          ⚖
        </text>
        <text
          x="55"
          y="43"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="bold"
          textAnchor="middle"
        >
          ⚕
        </text>
        <text
          x="33"
          y="64"
          fill="#FFFFFF"
          fontSize="14"
          fontFamily="serif"
          fontWeight="bold"
          textAnchor="middle"
        >
          π
        </text>
        <text
          x="54"
          y="64"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="bold"
          textAnchor="middle"
        >
          ♬
        </text>
        <rect x="12" y="88" width="64" height="10" rx="4" fill="#231F20" />
        <text
          x="44"
          y="95"
          fill="#D1D3D4"
          fontSize="5.2"
          fontFamily="serif"
          textAnchor="middle"
        >
          INTER · AULAS · ACADEMIÆ · QUÆRE · VERUM
        </text>
      </g>
      <g
        fill="#4A4A4D"
        fontFamily="'Segoe UI', Arial, sans-serif"
        letterSpacing="0.8"
      >
        <text x="114" y="34" fontSize="17" fontWeight="600">
          UNIVERSIDAD
        </text>
        <text x="114" y="65" fontSize="29" fontWeight="700" fill="#34313A">
          NACIONAL
        </text>
        <text x="114" y="88" fontSize="17" fontWeight="600">
          DE COLOMBIA
        </text>
      </g>
    </svg>
  );
};

// ============================================================================
// GENERADOR DE CÓDIGO QR ESTÁNDAR ISO/IEC 18004 (SOLO URL + TOKEN OPACO)
// ============================================================================
const DeterministicQrSvg: React.FC<{ token: string; size?: number }> = ({
  token,
  size = 112,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : '';
    // El QR solo contiene el enlace con token opaco (cero datos clínicos ni nombres)
    const verificationUrl = origin
      ? `${origin}/?qr=${encodeURIComponent(token)}`
      : token;

    QRCode.toDataURL(verificationUrl, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#34313A',
        light: '#FFFFFF',
      },
    })
      .then((url: string) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [token, size]);

  if (!qrDataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="bg-white p-1.5 rounded-lg border border-slate-200 flex items-center justify-center text-[10px] text-slate-400"
      >
        QR...
      </div>
    );
  }

  return (
    <img
      src={qrDataUrl}
      alt="Código QR de verificación discreta"
      width={size}
      height={size}
      className="bg-white p-1.5 rounded-lg border border-slate-200 object-contain"
    />
  );
};

// ============================================================================
// LECTOR DE CÁMARA EN VIVO PARA ESCANEO DE MANILLA VIOLETA (getUserMedia + jsQR)
// ============================================================================
const LiveCameraQrScanner: React.FC<{
  onDetectedToken: (cleanToken: string) => void;
}> = ({ onDetectedToken }) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDetectedRef = useRef(onDetectedToken);
  onDetectedRef.current = onDetectedToken;

  useEffect(() => {
    if (!cameraActive) return;
    let stream: MediaStream | null = null;
    let intervalId: number | null = null;

    (async () => {
      try {
        setCameraError(null);
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        intervalId = window.setInterval(() => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
            return;
          }

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(
            imageData.data,
            imageData.width,
            imageData.height
          );

          if (decoded?.data) {
            let extracted = decoded.data.trim();
            try {
              const parsedUrl = new URL(extracted);
              const qrParam = parsedUrl.searchParams.get('qr');
              if (qrParam) extracted = qrParam.trim();
            } catch {
              // Si el QR contiene el token directo (ej. PVIO-QR-...), se conserva tal cual
            }
            setCameraActive(false);
            onDetectedRef.current(extracted);
          }
        }, 250);
      } catch {
        setCameraError(
          'No se pudo acceder a la cámara. Verifique permisos del navegador o que el sitio esté abierto por HTTPS.'
        );
        setCameraActive(false);
      }
    })();

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      if (stream) stream.getTracks().forEach((track) => track.stop());
    };
  }, [cameraActive]);

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => setCameraActive((prev) => !prev)}
        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
          cameraActive
            ? 'bg-rose-600 text-white hover:bg-rose-700'
            : 'bg-[#24669B] text-white hover:opacity-95'
        }`}
      >
        <Camera className="w-4 h-4" />
        <span>
          {cameraActive
            ? 'Detener Cámara'
            : 'Escanear Manilla con Cámara del Dispositivo'}
        </span>
      </button>

      {cameraError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
          {cameraError}
        </div>
      )}

      {cameraActive && (
        <div className="relative rounded-2xl overflow-hidden border-2 border-[#713B8F] bg-black aspect-video">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute inset-0 border-[24px] border-black/35 pointer-events-none flex items-center justify-center">
            <div className="w-40 h-40 border-2 border-[#91C3DF] rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// DATOS SINTÉTICOS DE PRUEBA (FICTICIOS - NO REALES)
// ============================================================================
const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN_SISTEMA: 'Administrador del Sistema',
  MEDICO: 'Médico Especialista / Urgencias',
  ENFERMERIA: 'Enfermería Profesional',
  PSICOLOGIA: 'Psicología Clínica',
  PERSONAL_ASISTENCIAL: 'Personal Asistencial Autorizado',
};

const ROLE_PERMISSIONS: Record<
  UserRole,
  {
    canRegisterPatient: boolean;
    canConsultClinical: boolean;
    canCreateEncounter: boolean;
    canViewSensitivePsych: boolean;
    canManageWristbands: boolean;
    canManageCredentials: boolean;
    canViewAudit: boolean;
    canExportClinicalSummary: boolean;
  }
> = {
  ADMIN_SISTEMA: {
    canRegisterPatient: false,
    canConsultClinical: false,
    canCreateEncounter: false,
    canViewSensitivePsych: false,
    canManageWristbands: false,
    canManageCredentials: true,
    canViewAudit: true,
    canExportClinicalSummary: false,
  },
  MEDICO: {
    canRegisterPatient: true,
    canConsultClinical: true,
    canCreateEncounter: true,
    canViewSensitivePsych: true,
    canManageWristbands: true,
    canManageCredentials: false,
    canViewAudit: false,
    canExportClinicalSummary: true,
  },
  ENFERMERIA: {
    canRegisterPatient: true,
    canConsultClinical: true,
    canCreateEncounter: true,
    canViewSensitivePsych: false,
    canManageWristbands: true,
    canManageCredentials: false,
    canViewAudit: false,
    canExportClinicalSummary: false,
  },
  PSICOLOGIA: {
    canRegisterPatient: false,
    canConsultClinical: true,
    canCreateEncounter: true,
    canViewSensitivePsych: true,
    canManageWristbands: false,
    canManageCredentials: false,
    canViewAudit: false,
    canExportClinicalSummary: true,
  },
  PERSONAL_ASISTENCIAL: {
    canRegisterPatient: true,
    canConsultClinical: true,
    canCreateEncounter: false,
    canViewSensitivePsych: false,
    canManageWristbands: true,
    canManageCredentials: false,
    canViewAudit: false,
    canExportClinicalSummary: false,
  },
};

const INITIAL_USERS_RAW: Array<
  Omit<UserAccount, 'passwordHash'> & { plainPassForSeed: string }
> = [
  {
    id: 'USR-001',
    username: 'm.restrepo',
    email: 'm.restrepo@hun-simulacion.edu.co',
    fullName: 'Dra. María Camila Restrepo',
    role: 'MEDICO',
    service: 'Urgencias / Ginecología',
    professionalCard: 'RM-1029384 (Simulado)',
    plainPassForSeed: 'VioletaMed2026*',
    active: true,
    failedAttempts: 0,
    lockedUntil: null,
    lastLogin: '2026-12-12 08:15:00',
  },
  {
    id: 'USR-002',
    username: 'c.gomez',
    email: 'c.gomez@hun-simulacion.edu.co',
    fullName: 'Enf. Carlos Andrés Gómez',
    role: 'ENFERMERIA',
    service: 'Enfermería Urgencias',
    professionalCard: 'ENF-884120 (Simulado)',
    plainPassForSeed: 'VioletaEnf2026*',
    active: true,
    failedAttempts: 0,
    lockedUntil: null,
    lastLogin: '2026-12-12 09:02:14',
  },
  {
    id: 'USR-003',
    username: 'a.perez',
    email: 'a.perez@hun-simulacion.edu.co',
    fullName: 'Psic. Laura Valentina Pérez',
    role: 'PSICOLOGIA',
    service: 'Salud Mental e Intervención en Crisis',
    professionalCard: 'PSI-551920 (Simulado)',
    plainPassForSeed: 'VioletaPsi2026*',
    active: true,
    failedAttempts: 0,
    lockedUntil: null,
    lastLogin: '2026-12-12 10:30:45',
  },
  {
    id: 'USR-004',
    username: 'j.torres',
    email: 'j.torres@hun-simulacion.edu.co',
    fullName: 'Ing. Julián David Torres',
    role: 'ADMIN_SISTEMA',
    service: 'Seguridad de la Información TI',
    professionalCard: 'TI-SEC-01 (Simulado)',
    plainPassForSeed: 'VioletaAdm2026*',
    active: true,
    failedAttempts: 0,
    lockedUntil: null,
    lastLogin: '2026-12-12 07:45:10',
  },
  {
    id: 'USR-005',
    username: 's.martinez',
    email: 's.martinez@hun-simulacion.edu.co',
    fullName: 'T.S. Sofía Alejandra Martínez',
    role: 'PERSONAL_ASISTENCIAL',
    service: 'Trabajo Social y Ruta Intersectorial',
    professionalCard: 'TS-339012 (Simulado)',
    plainPassForSeed: 'VioletaAsis2026*',
    active: true,
    failedAttempts: 0,
    lockedUntil: null,
    lastLogin: '2026-12-11 16:20:00',
  },
];

const INITIAL_PATIENTS: PatientRecord[] = [
  {
    id: 'PAC-SIM-001',
    hcNumber: 'HC-VIO-2026-0841',
    internalCode: 'INT-HUN-9041A',
    docType: 'CC',
    docNumber: '1000000001',
    firstName: 'Paciente Simulada Uno',
    lastName: 'Prueba Protocolo',
    birthDate: '2000-05-14',
    age: 26,
    registeredSex: 'Femenino',
    genderIdentity: 'Mujer cisgénero',
    safePhone: '3000000001 (Contacto seguro)',
    email: 'contacto.seguro1@ejemplo.test',
    address: 'Dirección reservada en custodia',
    authorizedContact: 'Hermana mayor - Tel: 3000000099',
    adminNotes: 'Priorizar atención en consultorio privado sin sala de espera común.',
    createdAt: '2026-12-12',
    createdTime: '10:15',
    status: 'EN_SEGUIMIENTO',
    responsibleProfessional: 'Dra. María Camila Restrepo',
    institution: 'Hospital Universitario Nacional de Colombia (HUN) - Sede Bogotá',
    clinicalSummary: {
      reasonForCare:
        'Valoración integral bajo Protocolo de Atención en Salud (Resolución 0459 de 2012). Continuidad interdisciplinaria activa.',
      personalHistory: 'Sin antecedentes quirúrgicos relevantes.',
      pathologicalHistory: 'Rinitis alérgica estacional.',
      pharmacologicalHistory: 'Loratadina 10 mg ocasional.',
      allergies: 'Penicilina (Reacción cutánea moderada documentada).',
      gynecoObstetricHistory: 'FUM: 2026-11-28. Prueba rápida de embarazo: Negativa.',
      psychologicalHistoryRestricted:
        'CONTENIDO PROTEGIDO (PSICOLOGÍA/MEDICINA): Paciente orientada, con respuesta emocional aguda esperada. Se realizó contención emocional inicial y activación de red de apoyo familiar segura. NO re-interrogar sobre hechos.',
      currentDiagnoses: [
        'T74.2 - Atención integral en salud bajo protocolo de protección (Res. 0459/2012)',
        'Z71.8 - Consejería y seguimiento interdisciplinario',
      ],
      currentMedications: [
        'Profilaxis antirretroviral (Esquema institucional iniciado 10:45)',
        'Profilaxis ITS según guía clínica vigente',
        'Anticoncepción de emergencia administrada',
      ],
      procedures: [
        'Toma de muestras paraclínicas basales (VIH, Hepatitis B/C, VDRL, Prueba de embarazo)',
        'Preservación de evidencia médico-legal bajo cadena de custodia y consentimiento',
      ],
      examsAndResults:
        'Tamizaje basal tomado a las 10:35. Resultados preliminares no reactivos; control serológico programado a las 4 semanas.',
      referrals:
        'Valoración por Psicología Clínica (Completada) · Trabajo Social (En curso) · Seguimiento Infectología (Programado).',
      followUpPlan:
        'Control médico y de adherencia a profilaxis en 72 horas. Seguimiento psicológico semanal.',
    },
    violetaProtection: {
      priorRecordsExist: true,
      informedConsentSigned: true,
      consentTimestamp: '2026-12-12 10:20:00',
      interventionsCompleted: [
        'Acogida digna y triaje prioritario sin barreras administrativas',
        'Consentimiento informado escrito y explicado',
        'Profilaxis VIH / ITS / Anticoncepción de emergencia',
        'Contención psicológica inicial',
        'Activación de ruta intersectorial (Salud - Protección - Justicia según voluntad)',
      ],
      currentCareNeeds:
        'Completar valoración de Trabajo Social y entrega de kit de seguimiento ambulatorio.',
      interdisciplinaryFollowUp:
        'Equipo interdisciplinario HUN activo: Urgencias + Enfermería + Psicología + Trabajo Social.',
      narrativeDocumentedUnderConsent: true,
      protectedClinicalNote:
        'Relato clínico inicial documentado en nota protegida de ingreso bajo consentimiento informado. TODO EL PERSONAL ASISTENCIAL DEBE CONSULTAR ESTE RESUMEN Y ABSTENERSE DE SOLICITAR REPETICIÓN DEL RELATO.',
    },
    carePathway: {
      urgencias: { status: 'COMPLETADO', time: '10:15' },
      enfermeria: { status: 'COMPLETADO', time: '11:30' },
      psicologia: { status: 'COMPLETADO', time: '14:30' },
      trabajoSocial: { status: 'PENDIENTE' },
    },
  },
  {
    id: 'PAC-SIM-002',
    hcNumber: 'HC-VIO-2026-0839',
    internalCode: 'INT-HUN-9039B',
    docType: 'TI',
    docNumber: '1000000002',
    firstName: 'Paciente Simulado Dos',
    lastName: 'Prueba Continuidad',
    birthDate: '2009-09-22',
    age: 17,
    registeredSex: 'Masculino',
    genderIdentity: 'Hombre',
    safePhone: '3000000002 (Acudiente autorizado)',
    email: 'acudiente.seguro2@ejemplo.test',
    address: 'Custodia confidencial Trabajo Social',
    authorizedContact: 'Madre - Tel: 3000000088',
    adminNotes: 'Adolescente. Garantizar enfoque diferencial y acompañamiento permanente de representante legal.',
    createdAt: '2026-12-11',
    createdTime: '18:40',
    status: 'ACTIVA',
    responsibleProfessional: 'Dra. María Camila Restrepo',
    institution: 'Hospital Universitario Nacional de Colombia (HUN) - Sede Bogotá',
    clinicalSummary: {
      reasonForCare:
        'Control ambulatorio de 24 horas y articulación de protección integral.',
      personalHistory: 'Asma leve controlada en infancia.',
      pathologicalHistory: 'Ninguno activo.',
      pharmacologicalHistory: 'Ninguno.',
      allergies: 'Niega alergias medicamentosas conocidas.',
      gynecoObstetricHistory: 'No aplica.',
      psychologicalHistoryRestricted:
        'CONTENIDO PROTEGIDO (PSICOLOGÍA/MEDICINA): Se realizó intervención en crisis con enfoque diferencial adolescente y orientación a madre protectora.',
      currentDiagnoses: [
        'T74.2 - Atención integral bajo Protocolo Violeta (Res. 0459/2012)',
      ],
      currentMedications: [
        'Esquema profiláctico completo iniciado en urgencias',
      ],
      procedures: ['Paraclínicos basales completos'],
      examsAndResults: 'Paraclínicos basales en rango normal.',
      referrals: 'Pediatría / Medicina del Adolescente · Psicología · ICBF (Activación obligatoria menor de edad).',
      followUpPlan: 'Control en 7 días por consulta externa prioritaria.',
    },
    violetaProtection: {
      priorRecordsExist: true,
      informedConsentSigned: true,
      consentTimestamp: '2026-12-11 18:45:00',
      interventionsCompleted: [
        'Atención prioritaria urgente',
        'Consentimiento y asentimiento informado',
        'Esquema profiláctico completo',
        'Notificación y activación de restablecimiento de derechos',
      ],
      currentCareNeeds: 'Seguimiento psicológico y verificación de tolerancia a medicación.',
      interdisciplinaryFollowUp: 'Coordinación con Trabajo Social y Pediatría.',
      narrativeDocumentedUnderConsent: true,
      protectedClinicalNote:
        'Información documentada en ingreso. Prohibida la revictimización secundaria mediante interrogatorios repetitivos.',
    },
    carePathway: {
      urgencias: { status: 'COMPLETADO', time: '18:40' },
      enfermeria: { status: 'COMPLETADO', time: '19:15' },
      psicologia: { status: 'COMPLETADO', time: '20:00' },
      trabajoSocial: { status: 'COMPLETADO', time: '20:45' },
    },
  },
];

const INITIAL_ENCOUNTERS: ClinicalEncounter[] = [
  {
    id: 'ATN-2026-1001',
    hcNumber: 'HC-VIO-2026-0841',
    date: '2026-12-12',
    time: '10:15',
    professionalName: 'Dra. María Camila Restrepo',
    professionalRole: 'MEDICO',
    service: 'Urgencias',
    evaluationType: 'Valoración Médica Inicial (Res. 0459/2012)',
    reason: 'Ingreso prioritario por ruta Protocolo Violeta.',
    assessment:
      'Paciente hemodinámicamente estable, alerta, colaboradora. Se activa ruta sin barreras.',
    clinicalFindings:
      'Signos vitales estables (TA 114/72, FC 78 lpm, FR 16 rpm, SatO2 98%). Examen físico documentado según protocolo clínico.',
    diagnoses: 'T74.2 - Atención integral bajo Protocolo Violeta',
    interventions:
      'Consentimiento informado, orden de paraclínicos basales, inicio de profilaxis antirretroviral y anticoncepción de emergencia.',
    procedures: 'Toma de muestras paraclínicas y custodia.',
    medications: 'Esquema profiláctico institucional completo.',
    carePlan: 'Continuar con valoración por Enfermería y Psicología sin repetir anamnesis del evento.',
    followUp: 'Control médico en 72 horas.',
    observations: 'Paciente acepta manilla discreta Violeta #MV-74029-X.',
    digitalSignature: 'FIRMADO-ELECTRONICAMENTE::USR-001::SHA256-9F82C1',
    locked: true,
    addenda: [],
  },
  {
    id: 'ATN-2026-1002',
    hcNumber: 'HC-VIO-2026-0841',
    date: '2026-12-12',
    time: '11:30',
    professionalName: 'Enf. Carlos Andrés Gómez',
    professionalRole: 'ENFERMERIA',
    service: 'Enfermería Urgencias',
    evaluationType: 'Nota y Administración de Esquema de Enfermería',
    reason: 'Administración de profilaxis y educación en autocuidado.',
    assessment:
      'Se revisa historia clínica previa; no se solicita relato. Paciente comprende esquema medicamentoso.',
    clinicalFindings: 'Buena tolerancia oral inicial. Sin signos de reacción adversa.',
    diagnoses: 'Gestión del cuidado integral en salud',
    interventions:
      'Administración supervisada de primera dosis profiláctica, toma de muestras sanguíneas y entrega de guía escrita de signos de alarma.',
    procedures: 'Venopunción y canalización de muestras.',
    medications: 'Primera dosis administrada y tolerada.',
    carePlan: 'Traslado acompañado a consultorio de Psicología.',
    followUp: 'Llamada de seguimiento de adherencia a las 48h.',
    observations: 'Manilla Violeta verificada correctamente.',
    digitalSignature: 'FIRMADO-ELECTRONICAMENTE::USR-002::SHA256-4A71E0',
    locked: true,
    addenda: [],
  },
  {
    id: 'ATN-2026-1003',
    hcNumber: 'HC-VIO-2026-0841',
    date: '2026-12-12',
    time: '14:30',
    professionalName: 'Psic. Laura Valentina Pérez',
    professionalRole: 'PSICOLOGIA',
    service: 'Psicología Clínica',
    evaluationType: 'Primeros Auxilios Psicológicos e Intervención en Crisis',
    reason: 'Contención emocional y valoración de red de apoyo.',
    assessment:
      'Consulta basada en resumen previo sin revictimización. Paciente logra regulación emocional progresiva.',
    clinicalFindings:
      'Sin ideación autolítica. Cuenta con red de apoyo familiar protectora activada.',
    diagnoses: 'Z71.8 - Intervención psicológica en crisis',
    interventions:
      'Primeros auxilios psicológicos, psicoeducación sobre reacciones agudas al estrés y validación emocional.',
    procedures: 'Sesión individual de contención (50 min).',
    medications: 'No requiere psicofármacos en el momento.',
    carePlan: 'Articulación con Trabajo Social para ruta intersectorial y cita ambulatoria.',
    followUp: 'Cita de control psicológico programada en 5 días.',
    observations: 'Nota detallada protegida bajo confidencialidad psicológica.',
    digitalSignature: 'FIRMADO-ELECTRONICAMENTE::USR-003::SHA256-7D19B4',
    locked: true,
    addenda: [],
  },
];

const INITIAL_WRISTBANDS: VioletaWristband[] = [
  {
    id: 'MAN-001',
    hcNumber: 'HC-VIO-2026-0841',
    discreteInstitutionCode: 'HUN-VIO',
    verificationCode: 'MV-74029-X',
    qrToken: 'PVIO-QR-8F92A17C-0841',
    issuedAt: '2026-12-12 10:22',
    issuedBy: 'Enf. Carlos Andrés Gómez',
    status: 'ACTIVA',
  },
  {
    id: 'MAN-002',
    hcNumber: 'HC-VIO-2026-0839',
    discreteInstitutionCode: 'HUN-VIO',
    verificationCode: 'MV-61904-K',
    qrToken: 'PVIO-QR-3C41E90B-0839',
    issuedAt: '2026-12-11 18:50',
    issuedBy: 'Enf. Carlos Andrés Gómez',
    status: 'ACTIVA',
  },
];

const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'AUD-9001',
    timestamp: '2026-12-12 14:30:12',
    userId: 'USR-003',
    userName: 'Psic. Laura Valentina Pérez',
    userRole: 'PSICOLOGIA',
    action: 'REGISTRO_NUEVA_ATENCION',
    targetHc: 'HC-VIO-2026-0841',
    justification: 'Intervención psicológica en crisis - Continuidad asistencial',
    result: 'PERMITIDO',
    ipSimulated: '10.24.18.42 (Red Interna HUN)',
  },
  {
    id: 'AUD-9002',
    timestamp: '2026-12-12 11:30:05',
    userId: 'USR-002',
    userName: 'Enf. Carlos Andrés Gómez',
    userRole: 'ENFERMERIA',
    action: 'VERIFICACION_MANILLA_QR',
    targetHc: 'HC-VIO-2026-0841',
    justification: 'Administración de esquema profiláctico ordenado en urgencias',
    result: 'PERMITIDO',
    ipSimulated: '10.24.18.19 (Red Interna HUN)',
  },
  {
    id: 'AUD-9003',
    timestamp: '2026-12-12 09:48:33',
    userId: 'USR-004',
    userName: 'Ing. Julián David Torres',
    userRole: 'ADMIN_SISTEMA',
    action: 'INTENTO_ACCESO_HISTORIA_CLINICA',
    targetHc: 'HC-VIO-2026-0841',
    justification: 'Bloqueado automáticamente por política de mínimo privilegio (Rol TI)',
    result: 'DENEGADO',
    ipSimulated: '10.24.10.5 (Subred Administración TI)',
  },
];

// ============================================================================
// PANTALLA DE INICIO DE SESIÓN INSTITUCIONAL (MÓDULO 1)
// ============================================================================
interface LoginScreenProps {
  users: UserAccount[];
  pendingQrToken: string | null;
  onLoginSuccess: (user: UserAccount) => void;
  onUpdateUsers: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  onAddAudit: (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'ipSimulated'>) => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({
  users,
  pendingQrToken,
  onLoginSuccess,
  onUpdateUsers,
  onAddAudit,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());

  // Modal de recuperación segura de credenciales
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<1 | 2>(1);
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [generatedToken, setGeneratedToken] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId || !password) {
      setErrorMsg('Ingrese su usuario o correo institucional y su contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      const targetUser = users.find(
        (u) =>
          u.username.toLowerCase() === cleanId ||
          u.email.toLowerCase() === cleanId
      );

      if (!targetUser) {
        onAddAudit({
          userId: 'ANONIMO',
          userName: cleanId,
          userRole: 'PERSONAL_ASISTENCIAL',
          action: 'INICIO_SESION_FALLIDO_USUARIO_INEXISTENTE',
          targetHc: 'N/A',
          justification: 'Credencial no registrada en directorio institucional',
          result: 'ALERTA_SEGURIDAD',
        });
        setErrorMsg(
          'Credenciales inválidas. Verifique su usuario institucional o contacte al Administrador del Sistema.'
        );
        return;
      }

      if (!targetUser.active) {
        onAddAudit({
          userId: targetUser.id,
          userName: targetUser.fullName,
          userRole: targetUser.role,
          action: 'INICIO_SESION_CUENTA_DESACTIVADA',
          targetHc: 'N/A',
          justification: 'Intento de acceso con cuenta inactiva',
          result: 'DENEGADO',
        });
        setErrorMsg(
          'Esta cuenta institucional se encuentra desactivada. Solicite activación al Administrador.'
        );
        return;
      }

      if (targetUser.lockedUntil && targetUser.lockedUntil > Date.now()) {
        const remaining = Math.ceil((targetUser.lockedUntil - Date.now()) / 1000);
        setErrorMsg(
          `Cuenta bloqueada temporalmente por seguridad tras múltiples intentos fallidos. Reintente en ${remaining} segundos.`
        );
        return;
      }

      const computedHash = await sha256Hex(password);
      if (computedHash !== targetUser.passwordHash) {
        const nextAttempts = targetUser.failedAttempts + 1;
        const shouldLock = nextAttempts >= ENV_CONFIG.maxLoginAttempts;
        const lockTimestamp = shouldLock
          ? Date.now() + ENV_CONFIG.lockoutSeconds * 1000
          : null;

        onUpdateUsers((prev) =>
          prev.map((u) =>
            u.id === targetUser.id
              ? {
                  ...u,
                  failedAttempts: shouldLock ? 0 : nextAttempts,
                  lockedUntil: lockTimestamp,
                }
              : u
          )
        );

        onAddAudit({
          userId: targetUser.id,
          userName: targetUser.fullName,
          userRole: targetUser.role,
          action: shouldLock
            ? 'BLOQUEO_POR_INTENTOS_FALLIDOS'
            : 'CONTRASEÑA_INCORRECTA',
          targetHc: 'N/A',
          justification: `Intento fallido ${nextAttempts}/${ENV_CONFIG.maxLoginAttempts}`,
          result: 'ALERTA_SEGURIDAD',
        });

        if (shouldLock) {
          setErrorMsg(
            `Se alcanzó el límite de ${ENV_CONFIG.maxLoginAttempts} intentos fallidos. Acceso bloqueado por ${ENV_CONFIG.lockoutSeconds} segundos.`
          );
        } else {
          setErrorMsg(
            `Contraseña incorrecta. Intento ${nextAttempts} de ${ENV_CONFIG.maxLoginAttempts} antes de bloqueo preventivo.`
          );
        }
        return;
      }

      // Éxito de autenticación
      const updatedUser: UserAccount = {
        ...targetUser,
        failedAttempts: 0,
        lockedUntil: null,
        lastLogin: formatFullTimestamp(),
      };
      onUpdateUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? updatedUser : u))
      );
      onLoginSuccess(updatedUser);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (u: UserAccount) => {
    const raw = INITIAL_USERS_RAW.find((item) => item.id === u.id);
    setIdentifier(u.username);
    setPassword(raw?.plainPassForSeed || '');
    setErrorMsg(null);
    setInfoMsg(
      `Credenciales de prueba cargadas para ${u.fullName} (${ROLE_LABELS[u.role]}).`
    );
  };

  const handleRequestRecoveryToken = (e: React.FormEvent) => {
    e.preventDefault();
    const found = users.find(
      (u) => u.email.toLowerCase() === recoveryEmail.trim().toLowerCase()
    );
    if (!found) {
      setErrorMsg('No se encontró una cuenta institucional activa con ese correo.');
      return;
    }
    const token = `VIO-${Math.floor(100000 + Math.random() * 900000)}`;
    setGeneratedToken(token);
    setRecoveryStep(2);
    setErrorMsg(null);
    onAddAudit({
      userId: found.id,
      userName: found.fullName,
      userRole: found.role,
      action: 'SOLICITUD_RECUPERACION_CREDENCIALES',
      targetHc: 'N/A',
      justification: 'Generación de código temporal de verificación',
      result: 'PERMITIDO',
    });
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recoveryCodeInput.trim().toUpperCase() !== generatedToken) {
      setErrorMsg('El código de verificación institucional no coincide.');
      return;
    }
    if (newPasswordInput.length < 10) {
      setErrorMsg('La nueva contraseña debe tener mínimo 10 caracteres alfanuméricos.');
      return;
    }
    const newHash = await sha256Hex(newPasswordInput);
    onUpdateUsers((prev) =>
      prev.map((u) =>
        u.email.toLowerCase() === recoveryEmail.trim().toLowerCase()
          ? { ...u, passwordHash: newHash, failedAttempts: 0, lockedUntil: null }
          : u
      )
    );
    setShowRecovery(false);
    setRecoveryStep(1);
    setRecoveryEmail('');
    setRecoveryCodeInput('');
    setNewPasswordInput('');
    setErrorMsg(null);
    setInfoMsg(
      'Contraseña actualizada mediante hash SHA-256. Ya puede iniciar sesión con su nueva clave.'
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F2EAF6] via-[#FFFFFF] to-[#EBF4FA] flex flex-col justify-between p-4 sm:p-6">
      {/* Banner superior institucional */}
      <header className="max-w-6xl w-full mx-auto bg-white/95 backdrop-blur border border-[#713B8F]/15 rounded-2xl px-5 py-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <HunLogo className="h-11 sm:h-12 w-auto" />
          <div className="hidden sm:block h-9 w-px bg-slate-200" />
          <UnalLogo className="h-10 sm:h-11 w-auto" />
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-[#24669B] bg-[#24669B]/10 px-3.5 py-2 rounded-full border border-[#24669B]/20">
          <Lock className="w-3.5 h-3.5 text-[#713B8F]" />
          <span>Conexión Cifrada · RBAC · Res. 0459/2012</span>
        </div>
      </header>

      {/* Contenedor central de autenticación */}
      <main className="max-w-5xl w-full mx-auto my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Panel informativo clínico */}
        <div className="lg:col-span-6 bg-gradient-to-br from-[#713B8F] via-[#5D2E78] to-[#24669B] text-white rounded-3xl p-7 sm:p-9 shadow-xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-12 w-48 h-48 rounded-full bg-[#91C3DF]/20 blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold tracking-wide uppercase mb-5">
              <HeartHandshake className="w-4 h-4 text-[#91C3DF]" />
              <span>Continuidad Asistencial Protegida</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {ENV_CONFIG.appName}
            </h1>
            <p className="mt-3 text-base sm:text-lg font-medium text-[#F2EAF6]">
              Una historia clínica, múltiples atenciones, cero revictimización innecesaria.
            </p>
            <p className="mt-4 text-sm text-white/85 leading-relaxed">
              Sistema clínico diseñado para garantizar la atención integral, digna y confidencial de personas sobrevivientes de violencia sexual, evitando la repetición innecesaria del relato traumático entre servicios asistenciales.
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-3 pt-6 border-t border-white/15 text-xs text-white/90">
            <div className="flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-[#91C3DF] shrink-0 mt-0.5" />
              <span>
                <strong>Confidencialidad y Trazabilidad:</strong> Cada consulta requiere justificación asistencial y queda registrada en auditoría inalterable (Ley 1581 de 2012 y Res. 1995 de 1999).
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <QrCode className="w-4 h-4 text-[#91C3DF] shrink-0 mt-0.5" />
              <span>
                <strong>Identificación Discreta Violeta:</strong> Manilla con código QR sin diagnósticos ni datos sensibles expuestos.
              </span>
            </div>
          </div>
        </div>

        {/* Formulario de acceso institucional */}
        <div className="lg:col-span-6 bg-white rounded-3xl p-7 sm:p-9 shadow-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-[#34313A]">
                  Acceso al Sistema Clínico
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Autenticación individual obligatoria para personal autorizado
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                SHA-256 Activo
              </span>
            </div>

            {pendingQrToken && (
              <div className="mb-4 p-3.5 rounded-xl bg-[#F2EAF6] border border-[#713B8F]/35 text-[#34313A] text-xs flex items-start gap-2.5">
                <QrCode className="w-4 h-4 text-[#713B8F] shrink-0 mt-0.5" />
                <span>
                  <strong>Manilla Violeta detectada</strong> (
                  <span className="font-mono text-[#713B8F]">
                    {pendingQrToken}
                  </span>
                  ). Inicie sesión con sus credenciales institucionales para validar sus permisos asistenciales y abrir la historia clínica.
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 p-3.5 rounded-xl bg-[#F2EAF6] border border-[#713B8F]/25 text-[#713B8F] text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#34313A] mb-1.5">
                  Usuario o Correo Institucional
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="ej. m.restrepo o m.restrepo@hun-simulacion.edu.co"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#713B8F] focus:ring-2 focus:ring-[#713B8F]/20 outline-none transition"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#34313A]">
                    Contraseña Institucional
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRecovery(true);
                      setErrorMsg(null);
                    }}
                    className="text-xs font-semibold text-[#24669B] hover:text-[#713B8F] transition"
                  >
                    ¿Olvidó su contraseña?
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#713B8F] focus:ring-2 focus:ring-[#713B8F]/20 outline-none transition"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Mostrar u ocultar contraseña"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#713B8F] to-[#24669B] hover:opacity-95 text-white font-semibold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Verificando credenciales...'
                    : 'Iniciar Sesión Segura'}
                </span>
              </button>
            </form>
          </div>

          {/* Accesos rápidos de simulación si VITE_ENABLE_DEMO_CREDENTIALS=true */}
          {ENV_CONFIG.enableDemoCredentials && (
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#713B8F]" />
                <span>Perfiles Simulados de Prueba (1 clic para autocompletar)</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {users.map((u) => {
                  const isLocked = u.lockedUntil && u.lockedUntil > nowTick;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleQuickFill(u)}
                      className="text-left p-2 rounded-xl border border-slate-200 hover:border-[#713B8F] hover:bg-[#F2EAF6]/50 transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#34313A] truncate">
                          {u.fullName}
                        </div>
                        <div className="text-[10px] text-[#713B8F] font-medium truncate">
                          {ROLE_LABELS[u.role]}
                        </div>
                      </div>
                      {isLocked ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-semibold">
                          Bloqueado
                        </span>
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Pie institucional con descargo normativo */}
      <footer className="max-w-6xl w-full mx-auto text-center text-[11px] text-slate-500 py-2">
        Prototipo académico-clínico de arquitectura modular · No emplear con datos reales de pacientes sin validación institucional, jurídica y de seguridad de la información (HUN - UNAL).
      </footer>

      {/* Modal de Recuperación Segura de Contraseña */}
      {showRecovery && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#34313A] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#713B8F]" />
                <span>Recuperación Segura de Credenciales</span>
              </h3>
              <button
                onClick={() => {
                  setShowRecovery(false);
                  setRecoveryStep(1);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {recoveryStep === 1 ? (
              <form onSubmit={handleRequestRecoveryToken} className="space-y-4">
                <p className="text-xs text-slate-600">
                  Ingrese su correo institucional registrado. Se emitirá un código temporal auditado de un solo uso.
                </p>
                <input
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="usuario@hun-simulacion.edu.co"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#713B8F] outline-none"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#713B8F] text-white text-sm font-semibold hover:opacity-95"
                >
                  Generar Código de Verificación
                </button>
              </form>
            ) : (
              <form onSubmit={handleCompleteRecovery} className="space-y-4">
                <div className="p-3 rounded-xl bg-[#F2EAF6] border border-[#713B8F]/30 text-xs text-[#34313A]">
                  Código temporal simulado enviado a correo institucional:{' '}
                  <strong className="font-mono text-[#713B8F]">
                    {generatedToken}
                  </strong>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Código recibido
                  </label>
                  <input
                    type="text"
                    required
                    value={recoveryCodeInput}
                    onChange={(e) => setRecoveryCodeInput(e.target.value)}
                    placeholder="VIO-XXXXXX"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nueva contraseña (mín. 10 caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="NuevaClaveSegura2026*"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#24669B] text-white text-sm font-semibold hover:opacity-95"
                >
                  Actualizar Contraseña con SHA-256
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// ESQUEMA POSTGRESQL (17 ENTIDADES) Y MATRIZ NORMATIVA COLOMBIANA
// ============================================================================
const POSTGRES_DDL_SCRIPT = `-- ============================================================================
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
`;

// ============================================================================
// APLICACIÓN PRINCIPAL PROTOCOLO VIOLETA
// ============================================================================
type ActiveModule =
  | 'DASHBOARD'
  | 'REGISTER'
  | 'CONSULT'
  | 'NEW_ENCOUNTER'
  | 'WRISTBAND'
  | 'CREDENTIALS'
  | 'AUDIT'
  | 'ARCHITECTURE';

export default function App() {
  // Inicialización de usuarios con hashes SHA-256 reales
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeModule, setActiveModule] = useState<ActiveModule>('DASHBOARD');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Captura de token QR cuando el usuario abre la app desde la cámara del teléfono (?qr=...)
  const [pendingQrToken, setPendingQrToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const qrParam = params.get('qr');
    return qrParam ? qrParam.trim() : null;
  });

  // Datos clínicos simulados (en memoria, NUNCA en localStorage)
  const [patients, setPatients] = useState<PatientRecord[]>(INITIAL_PATIENTS);
  const [encounters, setEncounters] =
    useState<ClinicalEncounter[]>(INITIAL_ENCOUNTERS);
  const [wristbands, setWristbands] =
    useState<VioletaWristband[]>(INITIAL_WRISTBANDS);
  const [auditLogs, setAuditLogs] =
    useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);

  // Control de historia clínica seleccionada y justificación asistencial obligatoria
  const [selectedHcNumber, setSelectedHcNumber] = useState<string>(
    'HC-VIO-2026-0841'
  );
  const [authorizedHcJustifications, setAuthorizedHcJustifications] = useState<
    Record<string, string>
  >({});

  // Temporizador de cierre automático por inactividad
  const timeoutTotalSec = ENV_CONFIG.sessionTimeoutMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState<number>(timeoutTotalSec);

  // Notificaciones globales
  const [toast, setToast] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const showToast = (
    type: 'success' | 'warning' | 'error',
    text: string
  ) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  // Limpiar parámetro ?qr= de la barra de direcciones tras capturarlo
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.location.search.includes('qr=')
    ) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Sembrar hashes SHA-256 al cargar
  useEffect(() => {
    let mounted = true;
    (async () => {
      const seeded: UserAccount[] = await Promise.all(
        INITIAL_USERS_RAW.map(async ({ plainPassForSeed, ...rest }) => ({
          ...rest,
          passwordHash: await sha256Hex(plainPassForSeed),
        }))
      );
      if (mounted) setUsers(seeded);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const addAudit = (
    entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'ipSimulated'>
  ) => {
    const newEntry: AuditLogEntry = {
      ...entry,
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: formatFullTimestamp(),
      ipSimulated: '10.24.18.42 (Red Interna HUN)',
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
  };

  // Procesar automáticamente el QR escaneado con el teléfono tras autenticar sesión
  useEffect(() => {
    if (!currentUser || !pendingQrToken) return;
    const tokenToVerify = pendingQrToken;
    setPendingQrToken(null);

    const permissions = ROLE_PERMISSIONS[currentUser.role];
    if (!permissions.canConsultClinical) {
      addAudit({
        userId: currentUser.id,
        userName: currentUser.fullName,
        userRole: currentUser.role,
        action: 'ESCANEO_QR_DENEGADO_POR_ROL',
        targetHc: 'N/A',
        justification: `Intento de lectura QR móvil (${tokenToVerify}) bloqueado por mínimo privilegio`,
        result: 'DENEGADO',
      });
      showToast(
        'error',
        'Su rol administrativo no tiene permisos para abrir historias clínicas mediante QR.'
      );
      return;
    }

    const foundBand = wristbands.find(
      (w) =>
        w.qrToken.toUpperCase() === tokenToVerify.toUpperCase() ||
        w.verificationCode.toUpperCase() === tokenToVerify.toUpperCase()
    );

    if (!foundBand || foundBand.status !== 'ACTIVA') {
      addAudit({
        userId: currentUser.id,
        userName: currentUser.fullName,
        userRole: currentUser.role,
        action: 'ESCANEO_QR_INVALIDO_O_REVOCADO',
        targetHc: foundBand?.hcNumber || 'DESCONOCIDA',
        justification: `Token móvil inválido o revocado: ${tokenToVerify}`,
        result: 'ALERTA_SEGURIDAD',
      });
      showToast(
        'error',
        'El código QR escaneado no corresponde a una manilla Violeta activa.'
      );
      return;
    }

    setSelectedHcNumber(foundBand.hcNumber);
    setAuthorizedHcJustifications((prev) => ({
      ...prev,
      [foundBand.hcNumber]: `Verificación presencial mediante escaneo QR desde teléfono (${foundBand.qrToken})`,
    }));
    addAudit({
      userId: currentUser.id,
      userName: currentUser.fullName,
      userRole: currentUser.role,
      action: 'ESCANEO_QR_TELEFONO_VERIFICADO',
      targetHc: foundBand.hcNumber,
      justification: `Lectura móvil verificada (${foundBand.qrToken})`,
      result: 'PERMITIDO',
    });
    setActiveModule('CONSULT');
    showToast(
      'success',
      `Manilla verificada. Abriendo historia clínica ${foundBand.hcNumber}.`
    );
  }, [currentUser, pendingQrToken, wristbands]);

  // Gestión de inactividad de sesión
  useEffect(() => {
    if (!currentUser) return;
    setSecondsLeft(timeoutTotalSec);

    const resetTimer = () => setSecondsLeft(timeoutTotalSec);
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          addAudit({
            userId: currentUser.id,
            userName: currentUser.fullName,
            userRole: currentUser.role,
            action: 'CIERRE_AUTOMATICO_INACTIVIDAD',
            targetHc: 'N/A',
            justification: `Expiración automática tras ${ENV_CONFIG.sessionTimeoutMinutes} min de inactividad`,
            result: 'ALERTA_SEGURIDAD',
          });
          setCurrentUser(null);
          setAuthorizedHcJustifications({});
          return timeoutTotalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      clearInterval(interval);
    };
  }, [currentUser, timeoutTotalSec]);

  const handleLoginSuccess = (user: UserAccount) => {
    setCurrentUser(user);
    setActiveModule(user.role === 'ADMIN_SISTEMA' ? 'CREDENTIALS' : 'DASHBOARD');
    const newSess: ActiveSession = {
      sessionId: `SES-${Math.floor(10000 + Math.random() * 90000)}`,
      userId: user.id,
      userName: user.fullName,
      role: user.role,
      startedAt: formatFullTimestamp(),
      lastActivity: formatFullTimestamp(),
      device: navigator.userAgent.includes('Mobile')
        ? 'Dispositivo Móvil Institucional'
        : 'Estación Clínica Web TLS',
      revoked: false,
    };
    setActiveSessions((prev) => [newSess, ...prev]);
    addAudit({
      userId: user.id,
      userName: user.fullName,
      userRole: user.role,
      action: 'INICIO_SESION_EXITOSO',
      targetHc: 'N/A',
      justification: 'Autenticación individual verificada',
      result: 'PERMITIDO',
    });
    showToast(
      'success',
      `Bienvenido/a, ${user.fullName}. Sesión protegida activa.`
    );
  };

  const handleLogout = (reason = 'Cierre de sesión manual por el usuario') => {
    if (currentUser) {
      addAudit({
        userId: currentUser.id,
        userName: currentUser.fullName,
        userRole: currentUser.role,
        action: 'CIERRE_SESION',
        targetHc: 'N/A',
        justification: reason,
        result: 'PERMITIDO',
      });
    }
    setCurrentUser(null);
    setAuthorizedHcJustifications({});
  };

  // Si no hay sesión autenticada, bloquear todo acceso clínico y mostrar Login
  if (!currentUser) {
    return (
      <LoginScreen
        users={users}
        pendingQrToken={pendingQrToken}
        onLoginSuccess={handleLoginSuccess}
        onUpdateUsers={setUsers}
        onAddAudit={addAudit}
      />
    );
  }

  const permissions = ROLE_PERMISSIONS[currentUser.role];
  const formattedCountdown = `${String(Math.floor(secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(secondsLeft % 60).padStart(2, '0')}`;

  const navItems: Array<{
    id: ActiveModule;
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      id: 'DASHBOARD',
      label: 'Panel Principal (Dashboard)',
      icon: <Activity className="w-4 h-4" />,
      visible: true,
    },
    {
      id: 'REGISTER',
      label: 'Registro de Paciente & HC',
      icon: <FilePlus className="w-4 h-4" />,
      visible: permissions.canRegisterPatient,
    },
    {
      id: 'CONSULT',
      label: 'Consulta de Historia Clínica',
      icon: <Search className="w-4 h-4" />,
      visible: permissions.canConsultClinical,
    },
    {
      id: 'NEW_ENCOUNTER',
      label: 'Registrar Nueva Atención',
      icon: <ClipboardCheck className="w-4 h-4" />,
      visible: permissions.canCreateEncounter,
    },
    {
      id: 'WRISTBAND',
      label: 'Módulo Manilla Violeta',
      icon: <QrCode className="w-4 h-4" />,
      visible: permissions.canManageWristbands,
    },
    {
      id: 'CREDENTIALS',
      label: 'Gestión de Credenciales',
      icon: <Users className="w-4 h-4" />,
      visible: permissions.canManageCredentials,
    },
    {
      id: 'AUDIT',
      label: 'Auditoría & Trazabilidad',
      icon: <ShieldAlert className="w-4 h-4" />,
      visible: permissions.canViewAudit || permissions.canConsultClinical,
    },
    {
      id: 'ARCHITECTURE',
      label: 'BD PostgreSQL & Normativa',
      icon: <Database className="w-4 h-4" />,
      visible: true,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F3F6] text-[#34313A]">
      {/* ENCABEZADO INSTITUCIONAL */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#713B8F] hover:bg-[#F2EAF6]"
              aria-label="Abrir menú de navegación"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <div className="flex items-center gap-3">
              <UnalLogo className="h-9 sm:h-10 w-auto hidden sm:block" />
              <HunLogo className="h-9 sm:h-11 w-auto" />
            </div>

            <div className="hidden md:block h-8 w-px bg-slate-200 mx-1" />

            <div className="hidden md:block">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[#713B8F]">
                  {ENV_CONFIG.appName}
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#F2EAF6] text-[#713B8F] border border-[#713B8F]/20">
                  Res. 0459/2012
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Continuidad Asistencial · Cero Revictimización
              </p>
            </div>
          </div>

          {/* Perfil activo + Temporizador de sesión */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end bg-[#F4F3F6] px-3 py-1.5 rounded-xl border border-slate-200">
              <div className="text-xs font-bold text-[#34313A]">
                {currentUser.fullName}
              </div>
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="font-semibold text-[#713B8F]">
                  {ROLE_LABELS[currentUser.role]}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-[#24669B] font-medium">
                  {currentUser.service}
                </span>
              </div>
            </div>

            <div
              title="Cierre automático por inactividad"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold border ${
                secondsLeft < 120
                  ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[#713B8F]" />
              <span>{formattedCountdown}</span>
            </div>

            <button
              type="button"
              onClick={() => handleLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-200 text-xs font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </header>

      {/* Notificación flotante */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md no-print">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border text-xs font-medium flex items-center gap-2.5 ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'warning'
                ? 'bg-amber-900 text-white border-amber-700'
                : 'bg-rose-900 text-white border-rose-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* CUERPO PRINCIPAL: MENÚ LATERAL + ÁREA DE TRABAJO */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Sidebar Desktop & Mobile */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 z-40 w-72 pt-16' : 'hidden'
          } lg:flex lg:w-64 lg:shrink-0 flex-col justify-between bg-gradient-to-b from-[#713B8F] via-[#5E2F79] to-[#47215E] text-white p-4 shadow-lg no-print`}
        >
          <div>
            <div className="px-3 py-2 mb-2 text-[10px] font-bold uppercase tracking-widest text-[#F2EAF6]/70">
              Menú Principal
            </div>
            <nav className="space-y-1">
              {navItems
                .filter((item) => item.visible)
                .map((item) => {
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveModule(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                        active
                          ? 'bg-white text-[#713B8F] shadow-md'
                          : 'text-white/90 hover:bg-white/10'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </nav>
          </div>

          <div className="mt-6 p-3.5 rounded-2xl bg-black/20 border border-white/10 text-[11px] space-y-1.5">
            <div className="font-semibold text-[#91C3DF] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Nivel de Acceso RBAC</span>
            </div>
            <p className="text-white/85 leading-snug">
              {ROLE_LABELS[currentUser.role]}
            </p>
            <p className="text-[10px] text-white/60">
              Auditoría activa · HUN - UNAL
            </p>
          </div>
        </aside>

        {/* Contenido dinámico del módulo activo */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          {activeModule === 'DASHBOARD' && (
            <DashboardModule
              currentUser={currentUser}
              patients={patients}
              encounters={encounters}
              wristbands={wristbands}
              auditLogs={auditLogs}
              users={users}
              onNavigate={(mod, hc) => {
                if (hc) setSelectedHcNumber(hc);
                setActiveModule(mod);
              }}
              onAddAudit={addAudit}
            />
          )}

          {activeModule === 'REGISTER' && (
            <PatientRegistrationModule
              currentUser={currentUser}
              patients={patients}
              onRegisterSuccess={(newPatient, newEncounter, newBand) => {
                setPatients((prev) => [newPatient, ...prev]);
                setEncounters((prev) => [newEncounter, ...prev]);
                setWristbands((prev) => [newBand, ...prev]);
                setSelectedHcNumber(newPatient.hcNumber);
                setAuthorizedHcJustifications((prev) => ({
                  ...prev,
                  [newPatient.hcNumber]:
                    'Apertura inicial de historia clínica por profesional tratante',
                }));
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'CREACION_HISTORIA_CLINICA_Y_MANILLA',
                  targetHc: newPatient.hcNumber,
                  justification:
                    'Registro inicial bajo Protocolo Violeta (Res. 0459/2012)',
                  result: 'PERMITIDO',
                });
                showToast(
                  'success',
                  `Historia Clínica ${newPatient.hcNumber} y Manilla ${newBand.verificationCode} generadas.`
                );
                setActiveModule('WRISTBAND');
              }}
            />
          )}

          {activeModule === 'CONSULT' && (
            <ClinicalConsultationModule
              currentUser={currentUser}
              patients={patients}
              encounters={encounters}
              wristbands={wristbands}
              selectedHcNumber={selectedHcNumber}
              onSelectHc={setSelectedHcNumber}
              authorizedJustifications={authorizedHcJustifications}
              onAuthorizeHc={(hc, justification) => {
                setAuthorizedHcJustifications((prev) => ({
                  ...prev,
                  [hc]: justification,
                }));
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'CONSULTA_HISTORIA_CLINICA_AUTORIZADA',
                  targetHc: hc,
                  justification,
                  result: 'PERMITIDO',
                });
              }}
              onAddAddendum={(encounterId, reason, text) => {
                const newAddendum: AddendumEntry = {
                  id: `ADN-${Math.floor(1000 + Math.random() * 9000)}`,
                  timestamp: formatFullTimestamp(),
                  authorName: currentUser.fullName,
                  authorRole: currentUser.role,
                  reason,
                  text,
                  digitalSignature: `ADENDA-FIRMADA::${currentUser.id}::${Date.now()}`,
                };
                setEncounters((prev) =>
                  prev.map((enc) =>
                    enc.id === encounterId
                      ? { ...enc, addenda: [...enc.addenda, newAddendum] }
                      : enc
                  )
                );
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'ADENDA_CLINICA_AUDITADA',
                  targetHc: selectedHcNumber,
                  justification: `Adenda sobre evolución ${encounterId}: ${reason}`,
                  result: 'PERMITIDO',
                });
                showToast(
                  'success',
                  'Adenda clínica firmada y anexada sin alterar el registro original.'
                );
              }}
              onGoToNewEncounter={() => setActiveModule('NEW_ENCOUNTER')}
              onGoToWristband={() => setActiveModule('WRISTBAND')}
            />
          )}

          {activeModule === 'NEW_ENCOUNTER' && (
            <NewEncounterModule
              currentUser={currentUser}
              patients={patients}
              selectedHcNumber={selectedHcNumber}
              onSelectHc={setSelectedHcNumber}
              onSaveEncounter={(newEnc, pathwayUpdate) => {
                setEncounters((prev) => [newEnc, ...prev]);
                setPatients((prev) =>
                  prev.map((p) =>
                    p.hcNumber === newEnc.hcNumber
                      ? {
                          ...p,
                          carePathway: {
                            ...p.carePathway,
                            ...pathwayUpdate,
                          },
                        }
                      : p
                  )
                );
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'REGISTRO_NUEVA_ATENCION',
                  targetHc: newEnc.hcNumber,
                  justification: `${newEnc.service} - ${newEnc.evaluationType}`,
                  result: 'PERMITIDO',
                });
                showToast(
                  'success',
                  `Atención ${newEnc.id} firmada y agregada cronológicamente a ${newEnc.hcNumber}.`
                );
                setActiveModule('CONSULT');
              }}
            />
          )}

          {activeModule === 'WRISTBAND' && (
            <WristbandModule
              currentUser={currentUser}
              patients={patients}
              wristbands={wristbands}
              selectedHcNumber={selectedHcNumber}
              onSelectHc={setSelectedHcNumber}
              onIssueOrReissue={(hcNumber, reason) => {
                const code = `MV-${Math.floor(10000 + Math.random() * 89999)}-V`;
                const token = `PVIO-QR-${Math.random()
                  .toString(36)
                  .substring(2, 10)
                  .toUpperCase()}-${hcNumber.slice(-4)}`;
                const newBand: VioletaWristband = {
                  id: `MAN-${Date.now().toString().slice(-4)}`,
                  hcNumber,
                  discreteInstitutionCode: 'HUN-VIO',
                  verificationCode: code,
                  qrToken: token,
                  issuedAt: `${formatNowDate()} ${formatNowTime()}`,
                  issuedBy: currentUser.fullName,
                  status: 'ACTIVA',
                };
                setWristbands((prev) => [
                  newBand,
                  ...prev.map((w) =>
                    w.hcNumber === hcNumber && w.status === 'ACTIVA'
                      ? {
                          ...w,
                          status: 'REPUESTA' as const,
                          revocationReason: reason || 'Reposición institucional',
                        }
                      : w
                  ),
                ]);
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'EMISION_REPOSICION_MANILLA_VIOLETA',
                  targetHc: hcNumber,
                  justification: reason || 'Emisión de manilla discreta Violeta',
                  result: 'PERMITIDO',
                });
                showToast(
                  'success',
                  `Manilla discreta ${code} generada correctamente.`
                );
              }}
              onRevokeWristband={(bandId, hcNumber, reason) => {
                setWristbands((prev) =>
                  prev.map((w) =>
                    w.id === bandId
                      ? { ...w, status: 'REVOCADA', revocationReason: reason }
                      : w
                  )
                );
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'REVOCACION_MANILLA_VIOLETA',
                  targetHc: hcNumber,
                  justification: reason,
                  result: 'ALERTA_SEGURIDAD',
                });
                showToast(
                  'warning',
                  'Código de manilla revocado e invalidado inmediatamente.'
                );
              }}
              onVerifiedQrOpenHc={(hcNumber, token) => {
                setSelectedHcNumber(hcNumber);
                setAuthorizedHcJustifications((prev) => ({
                  ...prev,
                  [hcNumber]: `Verificación presencial mediante escaneo de Manilla Violeta (${token})`,
                }));
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'ESCANEO_QR_MANILLA_VERIFICADO',
                  targetHc: hcNumber,
                  justification: `Validación exitosa de token ${token}`,
                  result: 'PERMITIDO',
                });
                setActiveModule('CONSULT');
              }}
            />
          )}

          {activeModule === 'CREDENTIALS' && (
            <CredentialsAdminModule
              currentUser={currentUser}
              users={users}
              activeSessions={activeSessions}
              onCreateUser={async (data) => {
                const hash = await sha256Hex(data.plainPassword);
                const newUser: UserAccount = {
                  id: `USR-${Math.floor(100 + Math.random() * 900)}`,
                  username: data.username,
                  email: data.email,
                  fullName: data.fullName,
                  role: data.role,
                  service: data.service,
                  professionalCard: data.professionalCard,
                  passwordHash: hash,
                  active: true,
                  failedAttempts: 0,
                  lockedUntil: null,
                  lastLogin: null,
                };
                setUsers((prev) => [newUser, ...prev]);
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'CREACION_USUARIO_INSTITUCIONAL',
                  targetHc: 'N/A',
                  justification: `Alta de cuenta ${newUser.username} (${ROLE_LABELS[newUser.role]})`,
                  result: 'PERMITIDO',
                });
                showToast('success', `Usuario ${newUser.fullName} creado.`);
              }}
              onToggleUserStatus={(userId) => {
                setUsers((prev) =>
                  prev.map((u) =>
                    u.id === userId ? { ...u, active: !u.active } : u
                  )
                );
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'CAMBIO_ESTADO_CUENTA',
                  targetHc: 'N/A',
                  justification: `Actualización de estado activo/inactivo para ID ${userId}`,
                  result: 'PERMITIDO',
                });
              }}
              onResetUserPassword={async (userId, newPlain) => {
                const hash = await sha256Hex(newPlain);
                setUsers((prev) =>
                  prev.map((u) =>
                    u.id === userId
                      ? {
                          ...u,
                          passwordHash: hash,
                          failedAttempts: 0,
                          lockedUntil: null,
                        }
                      : u
                  )
                );
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'RESTABLECIMIENTO_CONTRASEÑA_ADMIN',
                  targetHc: 'N/A',
                  justification: `Restablecimiento seguro para usuario ${userId}`,
                  result: 'PERMITIDO',
                });
                showToast('success', 'Contraseña restablecida y cifrada.');
              }}
              onRevokeSession={(sessionId) => {
                setActiveSessions((prev) =>
                  prev.map((s) =>
                    s.sessionId === sessionId ? { ...s, revoked: true } : s
                  )
                );
                addAudit({
                  userId: currentUser.id,
                  userName: currentUser.fullName,
                  userRole: currentUser.role,
                  action: 'REVOCACION_SESION',
                  targetHc: 'N/A',
                  justification: `Revocación remota de sesión ${sessionId}`,
                  result: 'ALERTA_SEGURIDAD',
                });
                showToast('warning', `Sesión ${sessionId} revocada.`);
              }}
            />
          )}

          {activeModule === 'AUDIT' && (
            <AuditLogModule auditLogs={auditLogs} currentUser={currentUser} />
          )}

          {activeModule === 'ARCHITECTURE' && <ArchitectureDocsModule />}
        </main>
      </div>
    </div>
  );
}

// ============================================================================
// MÓDULO: DASHBOARD PRINCIPAL
// ============================================================================
const DashboardModule: React.FC<{
  currentUser: UserAccount;
  patients: PatientRecord[];
  encounters: ClinicalEncounter[];
  wristbands: VioletaWristband[];
  auditLogs: AuditLogEntry[];
  users: UserAccount[];
  onNavigate: (mod: ActiveModule, hc?: string) => void;
  onAddAudit: (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'ipSimulated'>) => void;
}> = ({
  currentUser,
  patients,
  encounters,
  wristbands,
  auditLogs,
  users,
  onNavigate,
  onAddAudit,
}) => {
  const [quickQuery, setQuickQuery] = useState('');
  const permissions = ROLE_PERMISSIONS[currentUser.role];

  const activeWristbandsCount = wristbands.filter(
    (w) => w.status === 'ACTIVA'
  ).length;
  const pendingFollowUpsCount = patients.filter(
    (p) =>
      p.carePathway.trabajoSocial.status === 'PENDIENTE' ||
      p.carePathway.psicologia.status === 'PENDIENTE'
  ).length;
  const activeUsersCount = users.filter((u) => u.active).length;

  const featuredPatient = patients[0];

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canConsultClinical) {
      onAddAudit({
        userId: currentUser.id,
        userName: currentUser.fullName,
        userRole: currentUser.role,
        action: 'INTENTO_BUSQUEDA_CLINICA_SIN_PERMISOS',
        targetHc: quickQuery || 'N/A',
        justification: 'Rol sin permisos asistenciales (Mínimo Privilegio)',
        result: 'DENEGADO',
      });
      return;
    }
    const q = quickQuery.trim().toLowerCase();
    const byBand = wristbands.find(
      (w) =>
        w.verificationCode.toLowerCase() === q || w.qrToken.toLowerCase() === q
    );
    const byPat = patients.find(
      (p) =>
        p.hcNumber.toLowerCase() === q ||
        p.docNumber.toLowerCase() === q ||
        p.internalCode.toLowerCase() === q
    );
    const targetHc = byBand?.hcNumber || byPat?.hcNumber || patients[0]?.hcNumber;
    onNavigate('CONSULT', targetHc);
  };

  return (
    <div className="space-y-6">
      {/* Banner superior del Dashboard */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-[#713B8F] to-[#24669B]" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#34313A] tracking-tight">
              PROTOCOLO VIOLETA — PANEL DE CONTROL ASISTENCIAL
            </h1>
            <p className="text-sm italic text-[#713B8F] font-medium mt-1">
              Una historia clínica, múltiples atenciones, cero revictimización innecesaria.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {permissions.canRegisterPatient && (
              <button
                type="button"
                onClick={() => onNavigate('REGISTER')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#713B8F] hover:opacity-95 text-white text-xs font-semibold shadow-sm transition"
              >
                <FilePlus className="w-4 h-4" />
                <span>Registrar Paciente</span>
              </button>
            )}
            {permissions.canConsultClinical && (
              <button
                type="button"
                onClick={() => onNavigate('CONSULT')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#24669B] hover:opacity-95 text-white text-xs font-semibold shadow-sm transition"
              >
                <Search className="w-4 h-4" />
                <span>Consultar Historia</span>
              </button>
            )}
            {permissions.canManageWristbands && (
              <button
                type="button"
                onClick={() => onNavigate('WRISTBAND')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F2EAF6] text-[#713B8F] border border-[#713B8F]/30 text-xs font-semibold transition"
              >
                <QrCode className="w-4 h-4" />
                <span>Verificar Manilla</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPIs sin exposición de datos clínicos sensibles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Historias Clínicas Registradas</span>
            <FileText className="w-4 h-4 text-[#713B8F]" />
          </div>
          <div className="text-3xl font-extrabold text-[#34313A] mt-2">
            {patients.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Confidencial · Res. 1995/1999 (Simulado)
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Atenciones Documentadas</span>
            <Stethoscope className="w-4 h-4 text-[#24669B]" />
          </div>
          <div className="text-3xl font-extrabold text-[#34313A] mt-2">
            {encounters.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Urgencias · Enfermería · Psicología
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Manillas Violeta Activas</span>
            <QrCode className="w-4 h-4 text-[#713B8F]" />
          </div>
          <div className="text-3xl font-extrabold text-[#34313A] mt-2">
            {activeWristbandsCount} activas
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Discretas, sin diagnósticos ni relatos
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Seguimientos & Usuarios Activos</span>
            <Users className="w-4 h-4 text-[#24669B]" />
          </div>
          <div className="text-3xl font-extrabold text-[#34313A] mt-2">
            {pendingFollowUpsCount} / {activeUsersCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Seguimientos pendientes / Usuarios activos
          </div>
        </div>
      </div>

      {/* Buscador rápido de HC o Manilla Violeta */}
      {permissions.canConsultClinical ? (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#34313A]">
            Búsqueda y Verificación Rápida de Historia Clínica
          </h2>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Ingrese Número de Historia Clínica (ej. HC-VIO-2026-0841), Documento o Código de Manilla (ej. MV-74029-X)
          </p>
          <form
            onSubmit={handleQuickSearch}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Buscar por HC, documento o código de verificación de manilla..."
              className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#713B8F] outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#713B8F] hover:opacity-95 text-white text-xs font-semibold transition"
            >
              <Search className="w-4 h-4" />
              <span>Buscar Historia Clínica</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('WRISTBAND')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#24669B] hover:opacity-95 text-white text-xs font-semibold transition"
            >
              <QrCode className="w-4 h-4" />
              <span>Escanear Manilla QR</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <strong>Principio de Mínimo Privilegio Activo:</strong> Su perfil de{' '}
            <strong>{ROLE_LABELS[currentUser.role]}</strong> administra cuentas, credenciales y auditorías técnicas, pero no posee acceso automático al contenido de las historias clínicas (Ley 1581 de 2012).
          </div>
        </div>
      )}

      {/* Alerta Anti-Revictimización */}
      <div className="bg-[#F2EAF6] border border-[#713B8F]/30 rounded-2xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#713B8F] shrink-0 mt-0.5" />
        <div className="text-xs text-[#34313A] leading-relaxed">
          <strong className="text-[#713B8F]">
            ALERTA PROTOCOLO VIOLETA — NO REVICTIMIZACIÓN:
          </strong>{' '}
          Antes de iniciar cualquier valoración, verifique si existen antecedentes ya documentados en el sistema.{' '}
          <strong>NO SOLICITAR REPETICIÓN DEL RELATO TRAUMÁTICO.</strong> Consulte la línea de tiempo interdisciplinaria para garantizar continuidad asistencial digna.
        </div>
      </div>

      {/* Tarjeta de continuidad asistencial del caso activo */}
      {permissions.canConsultClinical && featuredPatient && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-base font-bold text-[#34313A]">
              Caso Activo en Ruta Interdisciplinaria (Simulado)
            </h3>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#F2EAF6] text-[#713B8F]">
              Estado: {featuredPatient.status}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-600 mb-4">
            <span>
              <strong>HC:</strong> {featuredPatient.hcNumber}
            </span>
            <span>
              <strong>Edad:</strong> {featuredPatient.age} años
            </span>
            <span>
              <strong>Responsable:</strong>{' '}
              {featuredPatient.responsibleProfessional}
            </span>
          </div>

          {/* Flujo visual de ruta asistencial */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                featuredPatient.carePathway.urgencias.status === 'COMPLETADO'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Urgencias ({featuredPatient.carePathway.urgencias.time || 'Pendiente'})
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                featuredPatient.carePathway.enfermeria.status === 'COMPLETADO'
                  ? 'bg-sky-100 text-sky-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Enfermería ({featuredPatient.carePathway.enfermeria.time || 'Pendiente'})
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                featuredPatient.carePathway.psicologia.status === 'COMPLETADO'
                  ? 'bg-[#F2EAF6] text-[#713B8F]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Psicología ({featuredPatient.carePathway.psicologia.time || 'Pendiente'})
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                featuredPatient.carePathway.trabajoSocial.status ===
                'COMPLETADO'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              Trabajo Social (
              {featuredPatient.carePathway.trabajoSocial.status === 'COMPLETADO'
                ? featuredPatient.carePathway.trabajoSocial.time
                : 'En espera'}
              )
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            {permissions.canCreateEncounter && (
              <button
                type="button"
                onClick={() =>
                  onNavigate('NEW_ENCOUNTER', featuredPatient.hcNumber)
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#713B8F] text-white text-xs font-semibold hover:opacity-95"
              >
                <PlusCircle className="w-4 h-4" />
                <span>REGISTRAR NUEVA ATENCIÓN</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('CONSULT', featuredPatient.hcNumber)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#24669B] text-white text-xs font-semibold hover:opacity-95"
            >
              <FileText className="w-4 h-4" />
              <span>Ver Resumen Clínico</span>
            </button>
            {permissions.canManageWristbands && (
              <button
                type="button"
                onClick={() => onNavigate('WRISTBAND', featuredPatient.hcNumber)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" />
                <span>Generar / Imprimir Manilla</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Actividad reciente */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-[#34313A]">
            Actividad Reciente Registrada en Auditoría
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('AUDIT')}
            className="text-xs font-semibold text-[#24669B] hover:underline"
          >
            Ver auditoría completa
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {auditLogs.slice(0, 4).map((log) => (
            <div
              key={log.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-semibold text-[#34313A]">
                  {log.userName}
                </span>{' '}
                <span className="text-slate-500">· {log.action}</span>
                {log.targetHc !== 'N/A' && (
                  <span className="ml-2 font-mono text-[11px] px-2 py-0.5 rounded bg-[#F2EAF6] text-[#713B8F]">
                    {log.targetHc}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    log.result === 'PERMITIDO'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {log.result}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {log.timestamp}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MÓDULO 6: REGISTRO DE PACIENTES Y CREACIÓN DE HISTORIA CLÍNICA
// ============================================================================
const PatientRegistrationModule: React.FC<{
  currentUser: UserAccount;
  patients: PatientRecord[];
  onRegisterSuccess: (
    patient: PatientRecord,
    encounter: ClinicalEncounter,
    wristband: VioletaWristband
  ) => void;
}> = ({ currentUser, patients, onRegisterSuccess }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [formError, setFormError] = useState<string | null>(null);

  // 6.1 Datos personales
  const [docType, setDocType] = useState('CC');
  const [docNumber, setDocNumber] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [registeredSex, setRegisteredSex] = useState('Femenino');
  const [genderIdentity, setGenderIdentity] = useState('');
  const [safePhone, setSafePhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [authorizedContact, setAuthorizedContact] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  // 6.3 Información clínica
  const [reasonForCare, setReasonForCare] = useState(
    'Atención integral en salud bajo Protocolo Violeta (Resolución 0459 de 2012).'
  );
  const [personalHistory, setPersonalHistory] = useState('');
  const [pathologicalHistory, setPathologicalHistory] = useState('');
  const [pharmacologicalHistory, setPharmacologicalHistory] = useState('');
  const [allergies, setAllergies] = useState('Niega alergias conocidas');
  const [gynecoObstetricHistory, setGynecoObstetricHistory] = useState('');
  const [psychologicalHistoryRestricted, setPsychologicalHistoryRestricted] =
    useState('');
  const [diagnosesText, setDiagnosesText] = useState(
    'T74.2 - Atención integral en salud bajo protocolo de protección'
  );
  const [medicationsText, setMedicationsText] = useState('');
  const [proceduresText, setProceduresText] = useState('');
  const [examsAndResults, setExamsAndResults] = useState('');
  const [referrals, setReferrals] = useState('Psicología Clínica · Trabajo Social');
  const [followUpPlan, setFollowUpPlan] = useState(
    'Control médico en 72 horas y seguimiento interdisciplinario.'
  );

  // 6.4 Documentación especialmente protegida (sin interrogatorio revictimizante)
  const [priorRecordsExist, setPriorRecordsExist] = useState(false);
  const [informedConsentSigned, setInformedConsentSigned] = useState(true);
  const [selectedInterventions, setSelectedInterventions] = useState<string[]>([
    'Acogida digna y atención sin barreras administrativas',
    'Consentimiento informado explicado y firmado',
  ]);
  const [currentCareNeeds, setCurrentCareNeeds] = useState('');
  const [interdisciplinaryFollowUp, setInterdisciplinaryFollowUp] =
    useState('');
  const [narrativeDocumentedUnderConsent, setNarrativeDocumentedUnderConsent] =
    useState(false);
  const [protectedClinicalNote, setProtectedClinicalNote] = useState('');

  const computedAge = useMemo(
    () => calculateAgeFromBirthDate(birthDate),
    [birthDate]
  );

  const generatedHcNumber = useMemo(
    () => `HC-VIO-2026-${String(842 + patients.length).padStart(4, '0')}`,
    [patients.length]
  );
  const generatedInternalCode = useMemo(
    () => `INT-HUN-${Math.floor(1000 + Math.random() * 8999)}V`,
    []
  );

  const availableChecklist = [
    'Acogida digna y atención sin barreras administrativas',
    'Consentimiento informado explicado y firmado',
    'Profilaxis VIH / ITS / Anticoncepción de emergencia',
    'Toma de paraclínicos basales y cadena de custodia (si aplica)',
    'Primeros auxilios psicológicos / contención en crisis',
    'Activación de ruta intersectorial (Salud - Protección - Justicia)',
  ];

  const toggleChecklistItem = (item: string) => {
    setSelectedInterventions((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const validateStep1 = () => {
    if (!docNumber.trim() || !firstName.trim() || !lastName.trim() || !birthDate) {
      setFormError(
        'Complete los campos obligatorios: Tipo y número de documento, nombres, apellidos y fecha de nacimiento.'
      );
      return false;
    }
    const duplicate = patients.find(
      (p) =>
        p.docType === docType &&
        p.docNumber.trim().toLowerCase() === docNumber.trim().toLowerCase()
    );
    if (duplicate) {
      setFormError(
        `Prevención de duplicados: Ya existe una historia clínica activa (${duplicate.hcNumber}) asociada a este documento. Utilice el módulo de Consulta para evitar revictimización.`
      );
      return false;
    }
    setFormError(null);
    return true;
  };

  const handleCreateFullRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!informedConsentSigned) {
      setFormError(
        'Debe registrar el estado del consentimiento informado para continuar (Resolución 0459 de 2012).'
      );
      return;
    }

    const nowDate = formatNowDate();
    const nowTime = formatNowTime();

    const newPatient: PatientRecord = {
      id: `PAC-SIM-${Date.now().toString().slice(-4)}`,
      hcNumber: generatedHcNumber,
      internalCode: generatedInternalCode,
      docType,
      docNumber: docNumber.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      birthDate,
      age: computedAge,
      registeredSex,
      genderIdentity: genderIdentity.trim() || 'No especificado',
      safePhone: safePhone.trim() || 'No suministrado',
      email: email.trim() || 'No suministrado',
      address: address.trim() || 'Custodia confidencial',
      authorizedContact: authorizedContact.trim() || 'No registrado',
      adminNotes: adminNotes.trim(),
      createdAt: nowDate,
      createdTime: nowTime,
      status: 'ACTIVA',
      responsibleProfessional: currentUser.fullName,
      institution: ENV_CONFIG.institutionName,
      clinicalSummary: {
        reasonForCare,
        personalHistory: personalHistory || 'Sin datos adicionales registrados',
        pathologicalHistory: pathologicalHistory || 'Ninguno referido',
        pharmacologicalHistory: pharmacologicalHistory || 'Ninguno referido',
        allergies: allergies || 'Niega',
        gynecoObstetricHistory: gynecoObstetricHistory || 'No aplica / No referido',
        psychologicalHistoryRestricted:
          psychologicalHistoryRestricted ||
          'Valoración psicológica protegida en curso.',
        currentDiagnoses: diagnosesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        currentMedications: medicationsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        procedures: proceduresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        examsAndResults: examsAndResults || 'Pendiente de resultados',
        referrals,
        followUpPlan,
      },
      violetaProtection: {
        priorRecordsExist,
        informedConsentSigned,
        consentTimestamp: `${nowDate} ${nowTime}:00`,
        interventionsCompleted: selectedInterventions,
        currentCareNeeds:
          currentCareNeeds || 'Continuidad interdisciplinaria según protocolo.',
        interdisciplinaryFollowUp:
          interdisciplinaryFollowUp || 'Seguimiento conjunto HUN.',
        narrativeDocumentedUnderConsent,
        protectedClinicalNote:
          protectedClinicalNote ||
          'Atención registrada bajo consentimiento. Abstenerse de solicitar repetición del relato.',
      },
      carePathway: {
        urgencias: { status: 'COMPLETADO', time: nowTime },
        enfermeria: { status: 'PENDIENTE' },
        psicologia: { status: 'PENDIENTE' },
        trabajoSocial: { status: 'PENDIENTE' },
      },
    };

    const initialEncounter: ClinicalEncounter = {
      id: `ATN-2026-${Math.floor(2000 + Math.random() * 7000)}`,
      hcNumber: generatedHcNumber,
      date: nowDate,
      time: nowTime,
      professionalName: currentUser.fullName,
      professionalRole: currentUser.role,
      service: currentUser.service,
      evaluationType: 'Apertura de Historia Clínica Integral (Protocolo Violeta)',
      reason: reasonForCare,
      assessment:
        'Ingreso inicial documentado respetando dignidad, autonomía y no revictimización.',
      clinicalFindings:
        examsAndResults || 'Valoración inicial registrada en apertura.',
      diagnoses: diagnosesText,
      interventions: selectedInterventions.join(' · '),
      procedures: proceduresText || 'Según guía institucional',
      medications: medicationsText || 'Según orden médica',
      carePlan: followUpPlan,
      followUp: interdisciplinaryFollowUp || followUpPlan,
      observations:
        'Registro inicial inalterable. Se emite manilla discreta Violeta.',
      digitalSignature: `FIRMADO-ELECTRONICAMENTE::${currentUser.id}::${Date.now()}`,
      locked: true,
      addenda: [],
    };

    const verificationCode = `MV-${Math.floor(10000 + Math.random() * 89999)}-V`;
    const newBand: VioletaWristband = {
      id: `MAN-${Date.now().toString().slice(-4)}`,
      hcNumber: generatedHcNumber,
      discreteInstitutionCode: 'HUN-VIO',
      verificationCode,
      qrToken: `PVIO-QR-${Math.random()
        .toString(36)
        .substring(2, 10)
        .toUpperCase()}-${generatedHcNumber.slice(-4)}`,
      issuedAt: `${nowDate} ${nowTime}`,
      issuedBy: currentUser.fullName,
      status: 'ACTIVA',
    };

    onRegisterSuccess(newPatient, initialEncounter, newBand);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#34313A]">
            Registro de Paciente y Apertura de Historia Clínica
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Generación automática de identificador único independiente del documento de identidad
          </p>
        </div>
        <div className="bg-[#F2EAF6] px-4 py-2 rounded-xl border border-[#713B8F]/25 text-xs">
          <span className="text-slate-600">HC Asignada: </span>
          <strong className="font-mono text-[#713B8F]">{generatedHcNumber}</strong>
          <span className="mx-2 text-slate-300">|</span>
          <span className="text-slate-600">Código Interno: </span>
          <strong className="font-mono text-[#24669B]">
            {generatedInternalCode}
          </strong>
        </div>
      </div>

      {/* Stepper visual */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { n: 1, label: '1. Datos Personales e Identificación' },
          { n: 2, label: '2. Información Clínica Basal' },
          { n: 3, label: '3. Protección Violeta y Consentimiento' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(s.n as 1 | 2 | 3)}
            className={`p-3 rounded-xl text-xs font-bold border text-left transition ${
              step === s.n
                ? 'bg-[#713B8F] text-white border-[#713B8F] shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {formError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <form
        onSubmit={handleCreateFullRecord}
        className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6"
      >
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#713B8F] uppercase tracking-wide">
              6.1 Datos Personales y 6.2 Identificación Clínica Automática
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Tipo de Documento *
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                >
                  <option value="CC">Cédula de Ciudadanía (CC)</option>
                  <option value="TI">Tarjeta de Identidad (TI)</option>
                  <option value="CE">Cédula de Extranjería (CE)</option>
                  <option value="PPT">Permiso por Protección Temporal (PPT)</option>
                  <option value="PA">Pasaporte</option>
                  <option value="SD">Sin Documento / Ruta Urgente</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Número de Documento *
                </label>
                <input
                  type="text"
                  required
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder="Ej. 1000000099 (Simulado)"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Fecha de Nacimiento * (Edad automática)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300"
                  />
                  <span className="px-3 py-2 rounded-xl bg-[#F2EAF6] text-[#713B8F] text-xs font-bold whitespace-nowrap">
                    {computedAge} años
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nombres *
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Nombres completos"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Apellidos *
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Apellidos completos"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Sexo Registrado (si es pertinente)
                </label>
                <select
                  value={registeredSex}
                  onChange={(e) => setRegisteredSex(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                >
                  <option value="Femenino">Femenino</option>
                  <option value="Masculino">Masculino</option>
                  <option value="Intersexual">Intersexual</option>
                  <option value="No suministrado">No suministrado</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Identidad de Género (voluntaria)
                </label>
                <input
                  type="text"
                  value={genderIdentity}
                  onChange={(e) => setGenderIdentity(e.target.value)}
                  placeholder="Opcional, según autoreconocimiento"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Teléfono de Contacto Seguro
                </label>
                <input
                  type="text"
                  value={safePhone}
                  onChange={(e) => setSafePhone(e.target.value)}
                  placeholder="Teléfono seguro verificado"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="correo.seguro@ejemplo.test"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Dirección (solo si es necesaria)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Opcional / Custodia confidencial"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  Persona de Contacto Autorizada
                </label>
                <input
                  type="text"
                  value={authorizedContact}
                  onChange={(e) => setAuthorizedContact(e.target.value)}
                  placeholder="Nombre, parentesco y teléfono autorizado por la persona"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold mb-1">
                  Observaciones Administrativas de Protección
                </label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Ej. Atención en espacio privado, acompañamiento permanente..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#713B8F] text-white text-xs font-semibold hover:opacity-95"
              >
                Continuar a Información Clínica →
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#24669B] uppercase tracking-wide">
              6.3 Información Clínica Integral
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold mb-1">
                  Motivo de Atención
                </label>
                <input
                  type="text"
                  value={reasonForCare}
                  onChange={(e) => setReasonForCare(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Antecedentes Personales
                </label>
                <textarea
                  rows={2}
                  value={personalHistory}
                  onChange={(e) => setPersonalHistory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Antecedentes Patológicos
                </label>
                <textarea
                  rows={2}
                  value={pathologicalHistory}
                  onChange={(e) => setPathologicalHistory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Antecedentes Farmacológicos
                </label>
                <textarea
                  rows={2}
                  value={pharmacologicalHistory}
                  onChange={(e) => setPharmacologicalHistory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Alergias (Destacadas en resumen clínico)
                </label>
                <textarea
                  rows={2}
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Antecedentes Ginecoobstétricos (si corresponden)
                </label>
                <textarea
                  rows={2}
                  value={gynecoObstetricHistory}
                  onChange={(e) => setGynecoObstetricHistory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Antecedentes Psicológicos Pertinentes (Acceso Restringido)
                </label>
                <textarea
                  rows={2}
                  value={psychologicalHistoryRestricted}
                  onChange={(e) =>
                    setPsychologicalHistoryRestricted(e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Diagnósticos (uno por línea)
                </label>
                <textarea
                  rows={2}
                  value={diagnosesText}
                  onChange={(e) => setDiagnosesText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Medicamentos y Profilaxis (uno por línea)
                </label>
                <textarea
                  rows={2}
                  value={medicationsText}
                  onChange={(e) => setMedicationsText(e.target.value)}
                  placeholder="Esquema profiláctico iniciado..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Procedimientos y Exámenes Solicitados
                </label>
                <textarea
                  rows={2}
                  value={proceduresText}
                  onChange={(e) => setProceduresText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Resultados / Remisiones / Plan de Seguimiento
                </label>
                <textarea
                  rows={2}
                  value={followUpPlan}
                  onChange={(e) => setFollowUpPlan(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                ← Anterior
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-5 py-2.5 rounded-xl bg-[#713B8F] text-white text-xs font-semibold"
              >
                Continuar a Sección Protegida Violeta →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-[#F2EAF6] border border-[#713B8F]/30">
              <h2 className="text-sm font-bold text-[#713B8F] flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span>
                  6.4 Sección Especialmente Protegida — Cero Revictimización
                </span>
              </h2>
              <p className="text-xs text-[#34313A] mt-1">
                Documente únicamente la información clínicamente pertinente para la continuidad asistencial. No exija reconstrucciones narrativas innecesarias.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={informedConsentSigned}
                  onChange={(e) => setInformedConsentSigned(e.target.checked)}
                  className="accent-[#713B8F] w-4 h-4"
                />
                <span>
                  Consentimiento informado explicado y firmado (Obligatorio)
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={priorRecordsExist}
                  onChange={(e) => setPriorRecordsExist(e.target.checked)}
                  className="accent-[#713B8F] w-4 h-4"
                />
                <span>
                  Existen valoraciones previas en red de salud (evitar duplicar relato)
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#34313A] mb-2">
                Intervenciones Realizadas bajo Resolución 0459 de 2012:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableChecklist.map((item) => (
                  <label
                    key={item}
                    className="flex items-start gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedInterventions.includes(item)}
                      onChange={() => toggleChecklistItem(item)}
                      className="accent-[#713B8F] mt-0.5"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Necesidades de Atención Actuales
                </label>
                <textarea
                  rows={2}
                  value={currentCareNeeds}
                  onChange={(e) => setCurrentCareNeeds(e.target.value)}
                  placeholder="Ej. Valoración por psicología y trabajo social..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Seguimiento Interdisciplinario y Remisiones
                </label>
                <textarea
                  rows={2}
                  value={interdisciplinaryFollowUp}
                  onChange={(e) =>
                    setInterdisciplinaryFollowUp(e.target.value)
                  }
                  placeholder="Coordinación entre servicios..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-semibold mb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={narrativeDocumentedUnderConsent}
                  onChange={(e) =>
                    setNarrativeDocumentedUnderConsent(e.target.checked)
                  }
                  className="accent-[#713B8F]"
                />
                <span>
                  Documentar nota clínica protegida inicial bajo consentimiento (para que ningún otro servicio vuelva a preguntar)
                </span>
              </label>
              <textarea
                rows={3}
                value={protectedClinicalNote}
                onChange={(e) => setProtectedClinicalNote(e.target.value)}
                placeholder="Síntesis clínica pertinente bajo consentimiento informado..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                ← Anterior
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#713B8F] to-[#24669B] text-white text-xs font-bold shadow-md hover:opacity-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Guardar Historia Clínica y Generar Manilla Violeta</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

// ============================================================================
// MÓDULO 8: CONSULTA DE HISTORIA CLÍNICA Y CONTINUIDAD ASISTENCIAL
// ============================================================================
const ClinicalConsultationModule: React.FC<{
  currentUser: UserAccount;
  patients: PatientRecord[];
  encounters: ClinicalEncounter[];
  wristbands: VioletaWristband[];
  selectedHcNumber: string;
  onSelectHc: (hc: string) => void;
  authorizedJustifications: Record<string, string>;
  onAuthorizeHc: (hc: string, justification: string) => void;
  onAddAddendum: (encounterId: string, reason: string, text: string) => void;
  onGoToNewEncounter: () => void;
  onGoToWristband: () => void;
}> = ({
  currentUser,
  patients,
  encounters,
  wristbands,
  selectedHcNumber,
  onSelectHc,
  authorizedJustifications,
  onAuthorizeHc,
  onAddAddendum,
  onGoToNewEncounter,
  onGoToWristband,
}) => {
  const [searchTerm, setSearchTerm] = useState(selectedHcNumber);
  const [justificationInput, setJustificationInput] = useState(
    'Valoración asistencial directa en turno activo'
  );
  const [addendumTargetId, setAddendumTargetId] = useState<string | null>(null);
  const [addendumReason, setAddendumReason] = useState('');
  const [addendumText, setAddendumText] = useState('');

  useEffect(() => {
    setSearchTerm(selectedHcNumber);
  }, [selectedHcNumber]);

  const permissions = ROLE_PERMISSIONS[currentUser.role];

  const matchedPatient = useMemo(() => {
    const q = selectedHcNumber.trim().toLowerCase();
    const band = wristbands.find(
      (w) =>
        w.verificationCode.toLowerCase() === q || w.qrToken.toLowerCase() === q
    );
    const hcToFind = band ? band.hcNumber.toLowerCase() : q;
    return patients.find(
      (p) =>
        p.hcNumber.toLowerCase() === hcToFind ||
        p.docNumber.toLowerCase() === hcToFind
    );
  }, [selectedHcNumber, patients, wristbands]);

  const patientEncounters = useMemo(
    () =>
      matchedPatient
        ? encounters.filter((e) => e.hcNumber === matchedPatient.hcNumber)
        : [],
    [encounters, matchedPatient]
  );

  const isAuthorizedForCurrent = matchedPatient
    ? Boolean(authorizedJustifications[matchedPatient.hcNumber])
    : false;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      onSelectHc(searchTerm.trim());
    }
  };

  return (
    <div className="space-y-6">
      {/* Barra de búsqueda */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h1 className="text-xl font-extrabold text-[#34313A]">
              Consulta de Historia Clínica y Continuidad Asistencial
            </h1>
            <p className="text-xs text-slate-500">
              Acceso auditado con justificación asistencial obligatoria (Ley 1581 de 2012)
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {patients.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSearchTerm(p.hcNumber);
                  onSelectHc(p.hcNumber);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border ${
                  matchedPatient?.hcNumber === p.hcNumber
                    ? 'bg-[#713B8F] text-white border-[#713B8F]'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                {p.hcNumber}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Ingrese Número de HC, Código de Manilla (MV-...) o Token QR..."
            className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#713B8F] outline-none"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#713B8F] text-white text-xs font-semibold hover:opacity-95"
          >
            Localizar Historia
          </button>
          <button
            type="button"
            onClick={onGoToWristband}
            className="px-4 py-2.5 rounded-xl bg-[#24669B] text-white text-xs font-semibold hover:opacity-95 inline-flex items-center gap-1.5"
          >
            <QrCode className="w-4 h-4" />
            <span>Escanear QR</span>
          </button>
        </form>
      </div>

      {!matchedPatient ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-sm text-slate-500">
          No se encontró una historia clínica con el criterio ingresado. Verifique el número de historia o código de manilla.
        </div>
      ) : !isAuthorizedForCurrent ? (
        /* Compuerta de Justificación Asistencial Obligatoria */
        <div className="bg-white rounded-2xl p-7 border-2 border-[#713B8F]/40 shadow-md max-w-2xl mx-auto">
          <div className="flex items-center gap-3 text-[#713B8F] mb-3">
            <Lock className="w-6 h-6" />
            <h2 className="text-base font-extrabold">
              Declaración de Justificación Asistencial Requerida
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mb-4">
            Está solicitando apertura de la historia clínica{' '}
            <strong className="font-mono text-[#34313A]">
              {matchedPatient.hcNumber}
            </strong>
            . De acuerdo con la Ley 1581 de 2012 y los protocolos institucionales HUN-UNAL, está prohibido consultar historias clínicas sin relación asistencial directa. Este acceso quedará firmado en auditoría.
          </p>
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[#34313A]">
              Motivo / Justificación Asistencial:
            </label>
            <select
              value={justificationInput}
              onChange={(e) => setJustificationInput(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
            >
              <option value="Valoración asistencial directa en turno activo">
                Valoración asistencial directa en turno activo
              </option>
              <option value="Continuidad de atención interdisciplinaria (Protocolo Violeta)">
                Continuidad de atención interdisciplinaria (Protocolo Violeta)
              </option>
              <option value="Administración de profilaxis / seguimiento clínico">
                Administración de profilaxis / seguimiento clínico
              </option>
              <option value="Interconsulta urgente solicitada por servicio tratante">
                Interconsulta urgente solicitada por servicio tratante
              </option>
            </select>
            <button
              type="button"
              onClick={() =>
                onAuthorizeHc(matchedPatient.hcNumber, justificationInput)
              }
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#713B8F] to-[#24669B] text-white text-xs font-bold shadow"
            >
              Confirmar Relación Asistencial y Abrir Historia Clínica
            </button>
          </div>
        </div>
      ) : (
        /* Vista completa autorizada de la Historia Clínica */
        <div id="printable-continuity-sheet" className="space-y-6">
          {/* Encabezado visible solo al imprimir resumen institucional */}
          <div className="hidden print:flex items-center justify-between border-b-2 border-[#713B8F] pb-4 mb-4">
            <div className="flex items-center gap-4">
              <HunLogo className="h-12 w-auto" />
              <UnalLogo className="h-10 w-auto" />
            </div>
            <div className="text-right text-xs">
              <div className="font-bold text-[#713B8F]">
                PROTOCOLO VIOLETA — RESUMEN DE CONTINUIDAD ASISTENCIAL
              </div>
              <div>Documento Confidencial · Emitido por: {currentUser.fullName}</div>
            </div>
          </div>

          {/* Alerta permanente de no revictimización */}
          <div className="bg-gradient-to-r from-[#713B8F] to-[#24669B] text-white rounded-2xl p-5 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <HeartHandshake className="w-6 h-6 text-[#91C3DF] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#91C3DF]">
                  Directriz de Continuidad Asistencial · Cero Revictimización
                </div>
                <p className="text-sm font-semibold mt-0.5">
                  {matchedPatient.violetaProtection.protectedClinicalNote}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0 no-print">
              {permissions.canCreateEncounter && (
                <button
                  type="button"
                  onClick={onGoToNewEncounter}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#713B8F] text-xs font-extrabold shadow hover:bg-[#F2EAF6]"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>REGISTRAR NUEVA ATENCIÓN</span>
                </button>
              )}
              {permissions.canExportClinicalSummary && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/30"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir Resumen Autorizado</span>
                </button>
              )}
            </div>
          </div>

          {/* A. Identificación */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#713B8F] mb-4">
              A. Identificación del Paciente y Custodia
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block">Historia Clínica</span>
                <strong className="font-mono text-sm text-[#713B8F]">
                  {matchedPatient.hcNumber}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Nombre Completo</span>
                <strong className="text-[#34313A]">
                  {matchedPatient.firstName} {matchedPatient.lastName}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Documento / Edad</span>
                <strong>
                  {matchedPatient.docType} {matchedPatient.docNumber} ·{' '}
                  {matchedPatient.age} años
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">
                  Identificador Institucional
                </span>
                <strong className="font-mono">
                  {matchedPatient.internalCode}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Estado HC</span>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                  {matchedPatient.status}
                </span>
              </div>
            </div>
          </div>

          {/* B. Resumen Clínico y D. Continuidad Asistencial */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#24669B]">
                B. Resumen Clínico Pertinente
              </h2>

              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                <strong>Alergias registradas:</strong>{' '}
                {matchedPatient.clinicalSummary.allergies}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="font-bold text-slate-700 block mb-1">
                    Antecedentes Personales y Patológicos
                  </span>
                  <p className="text-slate-600">
                    {matchedPatient.clinicalSummary.personalHistory} ·{' '}
                    {matchedPatient.clinicalSummary.pathologicalHistory}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <span className="font-bold text-slate-700 block mb-1">
                    Ginecoobstétricos / Farmacológicos
                  </span>
                  <p className="text-slate-600">
                    {matchedPatient.clinicalSummary.gynecoObstetricHistory} ·{' '}
                    {matchedPatient.clinicalSummary.pharmacologicalHistory}
                  </p>
                </div>
              </div>

              <div className="text-xs space-y-2">
                <div>
                  <strong className="text-[#34313A]">Diagnósticos Activos:</strong>
                  <ul className="list-disc list-inside text-slate-600 mt-1">
                    {matchedPatient.clinicalSummary.currentDiagnoses.map(
                      (d, i) => (
                        <li key={i}>{d}</li>
                      )
                    )}
                  </ul>
                </div>
                <div>
                  <strong className="text-[#34313A]">
                    Medicamentos y Esquemas Profilácticos:
                  </strong>
                  <ul className="list-disc list-inside text-slate-600 mt-1">
                    {matchedPatient.clinicalSummary.currentMedications.map(
                      (m, i) => (
                        <li key={i}>{m}</li>
                      )
                    )}
                  </ul>
                </div>
                <div>
                  <strong className="text-[#34313A]">
                    Exámenes y Resultados:
                  </strong>
                  <p className="text-slate-600 mt-0.5">
                    {matchedPatient.clinicalSummary.examsAndResults}
                  </p>
                </div>
              </div>

              {/* Sección Psicológica Restringida según rol */}
              <div className="p-3.5 rounded-xl bg-[#F2EAF6] border border-[#713B8F]/30 text-xs">
                <div className="font-bold text-[#713B8F] flex items-center gap-1.5 mb-1">
                  <Brain className="w-4 h-4" />
                  <span>Nota Psicológica Protegida (Acceso Diferencial)</span>
                </div>
                {permissions.canViewSensitivePsych ? (
                  <p className="text-[#34313A]">
                    {
                      matchedPatient.clinicalSummary
                        .psychologicalHistoryRestricted
                    }
                  </p>
                ) : (
                  <p className="text-slate-600 italic">
                    Contenido reservado exclusivamente para Psicología Clínica y Medicina tratante (Principio de confidencialidad reforzada).
                  </p>
                )}
              </div>
            </div>

            {/* D. Continuidad Asistencial */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#713B8F]">
                D. Estado de Continuidad Asistencial (Res. 0459/2012)
              </h2>

              <div>
                <span className="text-xs font-bold text-slate-700 block mb-2">
                  Intervenciones Ya Efectuadas (No repetir):
                </span>
                <div className="space-y-1.5">
                  {matchedPatient.violetaProtection.interventionsCompleted.map(
                    (item, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50/80 px-3 py-2 rounded-xl"
                      >
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                <span className="font-bold text-amber-900 block mb-1">
                  Necesidades Pendientes de Atención:
                </span>
                <p className="text-amber-800">
                  {matchedPatient.violetaProtection.currentCareNeeds}
                </p>
              </div>

              <div className="text-xs space-y-1.5 pt-2 border-t border-slate-100">
                <div>
                  <strong>Remisiones:</strong>{' '}
                  <span className="text-slate-600">
                    {matchedPatient.clinicalSummary.referrals}
                  </span>
                </div>
                <div>
                  <strong>Plan de Seguimiento:</strong>{' '}
                  <span className="text-slate-600">
                    {matchedPatient.clinicalSummary.followUpPlan}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* C. Historial Cronológico Inalterable + Adendas */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#34313A] flex items-center gap-2">
                <History className="w-4 h-4 text-[#713B8F]" />
                <span>
                  C. Línea de Tiempo Cronológica de Atenciones (Inalterable · Res. 1995/1999)
                </span>
              </h2>
              <span className="text-[11px] text-slate-500">
                {patientEncounters.length} evoluciones registradas
              </span>
            </div>

            <div className="space-y-4">
              {patientEncounters.map((enc) => (
                <div
                  key={enc.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#713B8F] text-white text-[11px] font-bold">
                        {enc.service}
                      </span>
                      <span className="text-xs font-bold text-[#34313A]">
                        {enc.evaluationType}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {enc.date} · {enc.time} · {enc.professionalName}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <strong>Valoración y Hallazgos:</strong>
                      <p className="text-slate-600 mt-0.5">
                        {enc.assessment} {enc.clinicalFindings}
                      </p>
                    </div>
                    <div>
                      <strong>Intervenciones y Plan:</strong>
                      <p className="text-slate-600 mt-0.5">
                        {enc.interventions} · Plan: {enc.carePlan}
                      </p>
                    </div>
                  </div>

                  {/* Adendas existentes */}
                  {enc.addenda.length > 0 && (
                    <div className="mt-2 pl-3 border-l-2 border-[#24669B] space-y-2">
                      {enc.addenda.map((adn) => (
                        <div
                          key={adn.id}
                          className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs"
                        >
                          <div className="font-bold text-[#24669B]">
                            ADENDA AUDITADA ({adn.timestamp}) — {adn.authorName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Motivo: {adn.reason}
                          </div>
                          <p className="text-slate-700 mt-1">{adn.text}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-slate-400">
                    <span className="font-mono">{enc.digitalSignature}</span>
                    {permissions.canCreateEncounter && (
                      <button
                        type="button"
                        onClick={() => setAddendumTargetId(enc.id)}
                        className="text-[#24669B] font-semibold hover:underline no-print"
                      >
                        + Agregar Adenda Aclaratoria
                      </button>
                    )}
                  </div>

                  {addendumTargetId === enc.id && (
                    <div className="mt-2 p-3 rounded-xl bg-white border border-[#24669B]/30 space-y-2 no-print">
                      <div className="text-xs font-bold text-[#24669B]">
                        Nueva Adenda Auditable (El registro original permanece intacto)
                      </div>
                      <input
                        type="text"
                        value={addendumReason}
                        onChange={(e) => setAddendumReason(e.target.value)}
                        placeholder="Justificación de la adenda (ej. Resultado de laboratorio recibido)"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300"
                      />
                      <textarea
                        rows={2}
                        value={addendumText}
                        onChange={(e) => setAddendumText(e.target.value)}
                        placeholder="Texto aclaratorio..."
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAddendumTargetId(null)}
                          className="px-3 py-1 text-xs text-slate-500"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (addendumReason.trim() && addendumText.trim()) {
                              onAddAddendum(
                                enc.id,
                                addendumReason.trim(),
                                addendumText.trim()
                              );
                              setAddendumTargetId(null);
                              setAddendumReason('');
                              setAddendumText('');
                            }
                          }}
                          className="px-3 py-1 rounded-lg bg-[#24669B] text-white text-xs font-semibold"
                        >
                          Firmar Adenda
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// MÓDULO 9: REGISTRO DE NUEVA ATENCIÓN ASISTENCIAL
// ============================================================================
const NewEncounterModule: React.FC<{
  currentUser: UserAccount;
  patients: PatientRecord[];
  selectedHcNumber: string;
  onSelectHc: (hc: string) => void;
  onSaveEncounter: (
    encounter: ClinicalEncounter,
    pathwayUpdate: Partial<PatientRecord['carePathway']>
  ) => void;
}> = ({
  currentUser,
  patients,
  selectedHcNumber,
  onSelectHc,
  onSaveEncounter,
}) => {
  const [service, setService] = useState(currentUser.service);
  const [evaluationType, setEvaluationType] = useState(
    'Evolución y Seguimiento Interdisciplinario'
  );
  const [reason, setReason] = useState(
    'Continuidad asistencial sin repetición del relato'
  );
  const [assessment, setAssessment] = useState('');
  const [clinicalFindings, setClinicalFindings] = useState('');
  const [diagnoses, setDiagnoses] = useState(
    'T74.2 - Continuidad integral Protocolo Violeta'
  );
  const [interventions, setInterventions] = useState('');
  const [procedures, setProcedures] = useState('');
  const [medications, setMedications] = useState('');
  const [carePlan, setCarePlan] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [observations, setObservations] = useState('');
  const [signedConfirmed, setSignedConfirmed] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessment.trim() || !interventions.trim()) return;

    const nowDate = formatNowDate();
    const nowTime = formatNowTime();

    const newEnc: ClinicalEncounter = {
      id: `ATN-2026-${Math.floor(3000 + Math.random() * 6000)}`,
      hcNumber: selectedHcNumber,
      date: nowDate,
      time: nowTime,
      professionalName: currentUser.fullName,
      professionalRole: currentUser.role,
      service,
      evaluationType,
      reason,
      assessment: assessment.trim(),
      clinicalFindings: clinicalFindings.trim() || 'Sin hallazgos adicionales.',
      diagnoses: diagnoses.trim(),
      interventions: interventions.trim(),
      procedures: procedures.trim() || 'Ninguno adicional',
      medications: medications.trim() || 'Continúa esquema vigente',
      carePlan: carePlan.trim() || 'Continuidad interdisciplinaria',
      followUp: followUp.trim() || 'Según evolución',
      observations: observations.trim(),
      digitalSignature: `FIRMADO-ELECTRONICAMENTE::${currentUser.id}::${Date.now()}`,
      locked: true,
      addenda: [],
    };

    const pathwayUpdate: Partial<PatientRecord['carePathway']> = {};
    if (currentUser.role === 'ENFERMERIA') {
      pathwayUpdate.enfermeria = { status: 'COMPLETADO', time: nowTime };
    } else if (currentUser.role === 'PSICOLOGIA') {
      pathwayUpdate.psicologia = { status: 'COMPLETADO', time: nowTime };
    } else if (service.toLowerCase().includes('social')) {
      pathwayUpdate.trabajoSocial = { status: 'COMPLETADO', time: nowTime };
    } else {
      pathwayUpdate.urgencias = { status: 'COMPLETADO', time: nowTime };
    }

    onSaveEncounter(newEnc, pathwayUpdate);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#34313A]">
            Registrar Nueva Atención Asistencial
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Evolución cronológica inalterable asociada a la Historia Clínica
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold">Historia Clínica:</label>
          <select
            value={selectedHcNumber}
            onChange={(e) => onSelectHc(e.target.value)}
            className="px-3 py-2 text-xs font-mono font-bold rounded-xl border border-[#713B8F]/40 bg-[#F2EAF6] text-[#713B8F]"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.hcNumber}>
                {p.hcNumber} — {p.firstName} {p.lastName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs bg-slate-50 p-3.5 rounded-xl">
          <div>
            <span className="text-slate-500 block">Profesional Responsable</span>
            <strong>{currentUser.fullName}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">Rol / Registro</span>
            <strong>
              {ROLE_LABELS[currentUser.role]} · {currentUser.professionalCard}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 block">Fecha y Hora Automáticas</span>
            <strong className="font-mono">
              {formatNowDate()} {formatNowTime()}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Servicio Asistencial
            </label>
            <input
              type="text"
              required
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Tipo de Valoración
            </label>
            <input
              type="text"
              required
              value={evaluationType}
              onChange={(e) => setEvaluationType(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">
              Motivo de Atención (Basado en continuidad, sin re-interrogatorio)
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Valoración Clínica / Psicológica *
            </label>
            <textarea
              rows={3}
              required
              value={assessment}
              onChange={(e) => setAssessment(e.target.value)}
              placeholder="Describa la valoración actual..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Hallazgos Clínicos Pertinentes
            </label>
            <textarea
              rows={3}
              value={clinicalFindings}
              onChange={(e) => setClinicalFindings(e.target.value)}
              placeholder="Signos vitales, estado general, hallazgos..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Intervenciones Realizadas *
            </label>
            <textarea
              rows={2}
              required
              value={interventions}
              onChange={(e) => setInterventions(e.target.value)}
              placeholder="Intervenciones efectuadas en esta atención..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Diagnósticos / Procedimientos / Medicamentos
            </label>
            <textarea
              rows={2}
              value={diagnoses}
              onChange={(e) => setDiagnoses(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Plan de Atención y Seguimiento
            </label>
            <textarea
              rows={2}
              value={carePlan}
              onChange={(e) => setCarePlan(e.target.value)}
              placeholder="Indicaciones para el siguiente servicio o control..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Observaciones de Continuidad
            </label>
            <textarea
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F2EAF6] border border-[#713B8F]/30 text-xs font-semibold text-[#34313A] cursor-pointer">
          <input
            type="checkbox"
            required
            checked={signedConfirmed}
            onChange={(e) => setSignedConfirmed(e.target.checked)}
            className="accent-[#713B8F] w-4 h-4"
          />
          <span>
            Valido y firmo electrónicamente esta atención. Comprendo que una vez guardada será inalterable y solo admitirá adendas auditables.
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#713B8F] text-white text-xs font-bold shadow hover:opacity-95"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Validar, Firmar y Guardar Atención</span>
          </button>
        </div>
      </form>
    </div>
  );
};

// ============================================================================
// MÓDULO 7: MANILLA VIOLETA DISCRETA Y VERIFICACIÓN QR
// ============================================================================
const WristbandModule: React.FC<{
  currentUser: UserAccount;
  patients: PatientRecord[];
  wristbands: VioletaWristband[];
  selectedHcNumber: string;
  onSelectHc: (hc: string) => void;
  onIssueOrReissue: (hcNumber: string, reason: string) => void;
  onRevokeWristband: (bandId: string, hcNumber: string, reason: string) => void;
  onVerifiedQrOpenHc: (hcNumber: string, token: string) => void;
}> = ({
  currentUser,
  patients,
  wristbands,
  selectedHcNumber,
  onSelectHc,
  onIssueOrReissue,
  onRevokeWristband,
  onVerifiedQrOpenHc,
}) => {
  const [scanInput, setScanInput] = useState('');
  const [scanStatus, setScanStatus] = useState<{
    ok: boolean;
    msg: string;
    hc?: string;
    token?: string;
  } | null>(null);
  const [reissueReason, setReissueReason] = useState(
    'Reposición por desgaste físico de manilla'
  );

  const activeBand = wristbands.find(
    (w) => w.hcNumber === selectedHcNumber && w.status === 'ACTIVA'
  );

  const validateTokenString = (rawInput: string) => {
    const q = rawInput.trim().toUpperCase();
    const found = wristbands.find(
      (w) =>
        w.qrToken.toUpperCase() === q ||
        w.verificationCode.toUpperCase() === q
    );
    if (!found) {
      setScanStatus({
        ok: false,
        msg: 'Código QR o identificador no reconocido en el registro institucional.',
      });
      return;
    }
    if (found.status !== 'ACTIVA') {
      setScanStatus({
        ok: false,
        msg: `ALERTA: Esta manilla se encuentra en estado ${found.status} (${
          found.revocationReason || 'Inválida'
        }). No utilizar.`,
      });
      return;
    }
    setScanStatus({
      ok: true,
      msg: `Identificación válida verificada para ${found.hcNumber}. Permisos de ${currentUser.fullName} comprobados.`,
      hc: found.hcNumber,
      token: found.qrToken,
    });
  };

  const handleVerifyQr = (e: React.FormEvent) => {
    e.preventDefault();
    validateTokenString(scanInput);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-extrabold text-[#34313A]">
            Módulo de Manilla Violeta — Identificación Complementaria Discreta
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Sin logotipos institucionales visibles, sin diagnósticos y sin referencias a violencia sexual
          </p>
        </div>
        <select
          value={selectedHcNumber}
          onChange={(e) => onSelectHc(e.target.value)}
          className="px-3 py-2 text-xs font-mono font-bold rounded-xl border border-[#713B8F]/40 bg-[#F2EAF6] text-[#713B8F]"
        >
          {patients.map((p) => (
            <option key={p.id} value={p.hcNumber}>
              {p.hcNumber} — {p.firstName}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Vista previa imprimible de la Manilla Discreta */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-5">
          <div className="flex items-center justify-between no-print">
            <h2 className="text-sm font-bold text-[#34313A]">
              Vista Previa de Manilla Imprimible (Diseño Discreto)
            </h2>
            {activeBand && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#713B8F] text-white text-xs font-semibold hover:opacity-95"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Manilla</span>
              </button>
            )}
          </div>

          {activeBand ? (
            <div
              id="printable-wristband"
              className="border-2 border-dashed border-[#713B8F]/50 rounded-2xl p-5 bg-gradient-to-r from-[#F2EAF6] via-white to-[#F2EAF6] flex flex-col sm:flex-row items-center justify-between gap-4"
            >
              <div className="space-y-1.5 text-center sm:text-left">
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-[#713B8F] text-white text-[10px] font-bold tracking-widest uppercase">
                  ID DISCRETO: {activeBand.discreteInstitutionCode}
                </div>
                <div className="text-2xl font-mono font-extrabold text-[#34313A] tracking-wider">
                  {activeBand.verificationCode}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  Emisión: {activeBand.issuedAt}
                </div>
                <p className="text-[10px] text-slate-400 max-w-xs">
                  Identificador interno de continuidad asistencial. Requiere autenticación profesional para lectura.
                </p>
              </div>

              <div className="flex flex-col items-center">
                <DeterministicQrSvg token={activeBand.qrToken} size={112} />
                <span className="text-[9px] font-mono text-slate-500 mt-1">
                  {activeBand.qrToken}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600">
              No hay una manilla activa para {selectedHcNumber}. Puede emitir una nueva manilla a continuación.
            </div>
          )}

          {/* Controles de emisión, reposición y revocación */}
          <div className="pt-4 border-t border-slate-100 space-y-3 no-print">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={reissueReason}
                onChange={(e) => setReissueReason(e.target.value)}
                placeholder="Motivo de emisión o reposición..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300"
              />
              <button
                type="button"
                onClick={() =>
                  onIssueOrReissue(selectedHcNumber, reissueReason)
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#24669B] text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {activeBand ? 'Reponer Manilla' : 'Generar Manilla'}
                </span>
              </button>
              {activeBand && (
                <button
                  type="button"
                  onClick={() =>
                    onRevokeWristband(
                      activeBand.id,
                      selectedHcNumber,
                      'Revocación manual por pérdida o egreso'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Revocar Código</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Escáner de Cámara en Vivo y Verificación QR */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4 no-print">
          <h2 className="text-sm font-bold text-[#24669B] flex items-center gap-2">
            <QrCode className="w-4 h-4" />
            <span>Verificación de Código QR de Manilla</span>
          </h2>
          <p className="text-xs text-slate-500">
            El QR solo contiene la URL de verificación con un token opaco. Al escanearlo con el teléfono o con la cámara del dispositivo, se validan permisos y se registra auditoría.
          </p>

          <LiveCameraQrScanner
            onDetectedToken={(detected) => {
              setScanInput(detected);
              validateTokenString(detected);
            }}
          />

          <form onSubmit={handleVerifyQr} className="space-y-3 pt-2 border-t border-slate-100">
            <input
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="O ingrese manual: MV-74029-X o PVIO-QR-8F92A17C-0841"
              className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-300"
            />
            <div className="flex flex-wrap gap-1.5">
              {wristbands
                .filter((w) => w.status === 'ACTIVA')
                .map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setScanInput(w.qrToken)}
                    className="text-[10px] font-mono px-2 py-1 rounded bg-slate-100 hover:bg-[#F2EAF6] text-slate-700"
                  >
                    Cargar {w.verificationCode}
                  </button>
                ))}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#713B8F] text-white text-xs font-semibold"
            >
              Validar Token y Permisos
            </button>
          </form>

          {scanStatus && (
            <div
              className={`p-3.5 rounded-xl text-xs border ${
                scanStatus.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <p className="font-semibold">{scanStatus.msg}</p>
              {scanStatus.ok && scanStatus.hc && scanStatus.token && (
                <button
                  type="button"
                  onClick={() =>
                    onVerifiedQrOpenHc(scanStatus.hc!, scanStatus.token!)
                  }
                  className="mt-2.5 w-full py-2 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800"
                >
                  Abrir Historia Clínica {scanStatus.hc} →
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Historial de emisiones y revocaciones */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm no-print">
        <h3 className="text-sm font-bold text-[#34313A] mb-3">
          Historial de Emisiones y Estado de Manillas
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Código Verificación</th>
                <th className="py-2 pr-4">HC Asociada</th>
                <th className="py-2 pr-4">Fecha Emisión</th>
                <th className="py-2 pr-4">Emitida Por</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wristbands.map((w) => (
                <tr key={w.id}>
                  <td className="py-2.5 pr-4 font-mono font-bold text-[#713B8F]">
                    {w.verificationCode}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">{w.hcNumber}</td>
                  <td className="py-2.5 pr-4">{w.issuedAt}</td>
                  <td className="py-2.5 pr-4">{w.issuedBy}</td>
                  <td className="py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        w.status === 'ACTIVA'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {w.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MÓDULO 10: ADMINISTRACIÓN DE CREDENCIALES Y SESIONES
// ============================================================================
const CredentialsAdminModule: React.FC<{
  currentUser: UserAccount;
  users: UserAccount[];
  activeSessions: ActiveSession[];
  onCreateUser: (data: {
    username: string;
    email: string;
    fullName: string;
    role: UserRole;
    service: string;
    professionalCard: string;
    plainPassword: string;
  }) => Promise<void>;
  onToggleUserStatus: (userId: string) => void;
  onResetUserPassword: (userId: string, newPlain: string) => Promise<void>;
  onRevokeSession: (sessionId: string) => void;
}> = ({
  users,
  activeSessions,
  onCreateUser,
  onToggleUserStatus,
  onResetUserPassword,
  onRevokeSession,
}) => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('MEDICO');
  const [service, setService] = useState('');
  const [professionalCard, setProfessionalCard] = useState('');
  const [plainPassword, setPlainPassword] = useState('');

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim() || !email.trim() || !plainPassword)
      return;
    await onCreateUser({
      fullName: fullName.trim(),
      username: username.trim(),
      email: email.trim(),
      role,
      service: service.trim() || 'Servicio Asistencial',
      professionalCard: professionalCard.trim() || 'REG-PENDIENTE',
      plainPassword,
    });
    setFullName('');
    setUsername('');
    setEmail('');
    setService('');
    setProfessionalCard('');
    setPlainPassword('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h1 className="text-xl font-extrabold text-[#34313A]">
          Administración de Credenciales, Roles y Sesiones
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Control de acceso basado en roles (RBAC) y segregación de funciones (Administrador TI sin acceso clínico)
        </p>
      </div>

      {/* Formulario crear usuario */}
      <form
        onSubmit={handleAddUser}
        className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-bold text-[#713B8F]">
          Registrar Nueva Cuenta Institucional
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nombres y Apellidos completos"
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Usuario institucional (ej. l.rodriguez)"
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="correo@hun-simulacion.edu.co"
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          >
            <option value="MEDICO">Médico</option>
            <option value="ENFERMERIA">Enfermería</option>
            <option value="PSICOLOGIA">Psicología</option>
            <option value="PERSONAL_ASISTENCIAL">
              Personal Asistencial Autorizado
            </option>
            <option value="ADMIN_SISTEMA">
              Administrador del Sistema (Sin acceso clínico)
            </option>
          </select>
          <input
            type="text"
            value={service}
            onChange={(e) => setService(e.target.value)}
            placeholder="Servicio (ej. Urgencias)"
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
          <input
            type="password"
            required
            value={plainPassword}
            onChange={(e) => setPlainPassword(e.target.value)}
            placeholder="Contraseña inicial segura"
            className="px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#713B8F] text-white text-xs font-semibold hover:opacity-95"
        >
          Crear Usuario con Hash SHA-256
        </button>
      </form>

      {/* Tabla de usuarios */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm overflow-x-auto">
        <h2 className="text-sm font-bold text-[#34313A] mb-3">
          Directorio de Usuarios y Permisos RBAC
        </h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3">Profesional</th>
              <th className="py-2 pr-3">Usuario / Correo</th>
              <th className="py-2 pr-3">Rol Asignado</th>
              <th className="py-2 pr-3">Acceso Clínico</th>
              <th className="py-2 pr-3">Estado</th>
              <th className="py-2">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 pr-3 font-semibold">{u.fullName}</td>
                <td className="py-2.5 pr-3">
                  <div className="font-mono">{u.username}</div>
                  <div className="text-[11px] text-slate-400">{u.email}</div>
                </td>
                <td className="py-2.5 pr-3 text-[#713B8F] font-semibold">
                  {ROLE_LABELS[u.role]}
                </td>
                <td className="py-2.5 pr-3">
                  {ROLE_PERMISSIONS[u.role].canConsultClinical ? (
                    <span className="text-emerald-700 font-semibold">
                      Sí (Auditado)
                    </span>
                  ) : (
                    <span className="text-rose-700 font-semibold">
                      Restringido (TI)
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      u.active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {u.active ? 'ACTIVA' : 'INACTIVA'}
                  </span>
                </td>
                <td className="py-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleUserStatus(u.id)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-[11px] font-semibold"
                  >
                    {u.active ? 'Desactivar' : 'Activar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onResetUserPassword(u.id, 'VioletaReset2026*')
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#24669B]/10 text-[#24669B] text-[11px] font-semibold"
                  >
                    Reset Clave
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sesiones activas */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h2 className="text-sm font-bold text-[#34313A] mb-3">
          Sesiones Activas y Revocación Remota
        </h2>
        <div className="space-y-2 text-xs">
          {activeSessions.map((s) => (
            <div
              key={s.sessionId}
              className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="font-mono font-bold">{s.sessionId}</span> ·{' '}
                <strong>{s.userName}</strong> ({s.device}) · Inicio:{' '}
                {s.startedAt}
              </div>
              {s.revoked ? (
                <span className="text-rose-700 font-bold">REVOCADA</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onRevokeSession(s.sessionId)}
                  className="px-3 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-semibold"
                >
                  Revocar Sesión
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MÓDULO 12: AUDITORÍA INALTERABLE
// ============================================================================
const AuditLogModule: React.FC<{
  auditLogs: AuditLogEntry[];
  currentUser: UserAccount;
}> = ({ auditLogs }) => {
  const [filterText, setFilterText] = useState('');
  const filtered = auditLogs.filter(
    (a) =>
      a.userName.toLowerCase().includes(filterText.toLowerCase()) ||
      a.action.toLowerCase().includes(filterText.toLowerCase()) ||
      a.targetHc.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#34313A]">
            Bitácora de Auditoría y Trazabilidad Inalterable
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Registro permanente de accesos, verificaciones QR, evoluciones, adendas y bloqueos de seguridad
          </p>
        </div>
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filtrar por usuario, acción o HC..."
          className="px-3.5 py-2 text-xs rounded-xl border border-slate-300 w-64"
        />
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3">Fecha y Hora</th>
              <th className="py-2 pr-3">Usuario / Rol</th>
              <th className="py-2 pr-3">Acción Auditada</th>
              <th className="py-2 pr-3">HC Afectada</th>
              <th className="py-2 pr-3">Justificación Asistencial / Técnica</th>
              <th className="py-2">Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((log) => (
              <tr key={log.id}>
                <td className="py-2.5 pr-3 font-mono text-[11px] whitespace-nowrap">
                  {log.timestamp}
                </td>
                <td className="py-2.5 pr-3">
                  <div className="font-semibold">{log.userName}</div>
                  <div className="text-[10px] text-slate-400">{log.userRole}</div>
                </td>
                <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[#713B8F]">
                  {log.action}
                </td>
                <td className="py-2.5 pr-3 font-mono">{log.targetHc}</td>
                <td className="py-2.5 pr-3 text-slate-600">
                  {log.justification}
                </td>
                <td className="py-2.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      log.result === 'PERMITIDO'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {log.result}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// MÓDULO 13 Y 15: ESQUEMA POSTGRESQL (17 ENTIDADES) Y NORMATIVA COLOMBIANA
// ============================================================================
const ArchitectureDocsModule: React.FC = () => {
  const [copiedSql, setCopiedSql] = useState(false);

  const handleCopySql = () => {
    navigator.clipboard.writeText(POSTGRES_DDL_SCRIPT);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  const norms = [
    {
      norm: 'Resolución 0459 de 2012',
      scope: 'Protocolo de Atención Integral en Salud para Víctimas de Violencia Sexual',
      implementation:
        'Ruta prioritaria sin barreras, consentimiento informado, profilaxis VIH/ITS/anticoncepción, cadena de custodia y prevención de revictimización.',
    },
    {
      norm: 'Ley 1581 de 2012',
      scope: 'Protección de Datos Personales y Datos Sensibles',
      implementation:
        'Separación lógica de datos identificativos y clínicos, control RBAC por mínimo privilegio, justificación asistencial obligatoria y prohibición de localStorage.',
    },
    {
      norm: 'Resolución 1995 de 1999',
      scope: 'Normas para el Manejo de la Historia Clínica',
      implementation:
        'Secuencialidad cronológica inalterable, firma electrónica por atención y correcciones exclusivamente mediante adendas auditadas.',
    },
    {
      norm: 'Resolución 839 de 2017',
      scope: 'Custodia, Conservación y Disposición de Historias Clínicas',
      implementation:
        'Prohibición de eliminación arbitraria de registros clínicos (ON DELETE RESTRICT en PostgreSQL) y retención documental auditada.',
    },
    {
      norm: 'Ley 23 de 1981',
      scope: 'Normas en Materia de Ética Médica',
      implementation:
        'Reserva profesional estricta, secreto médico y protección reforzada de notas psicológicas sensibles.',
    },
    {
      norm: 'Ley 2015 de 2020',
      scope: 'Historia Clínica Electrónica Interoperable (IHCE)',
      implementation:
        'Codificación diagnóstica estandarizada (CIE-10 / CUPS), identificador único independiente del documento y arquitectura API REST desacoplada.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h1 className="text-xl font-extrabold text-[#34313A]">
          Arquitectura de Base de Datos PostgreSQL (17 Entidades) y Marco Normativo
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Especificación técnica y jurídica lista para integración institucional en {ENV_CONFIG.institutionName}
        </p>
      </div>

      {/* Matriz Normativa Colombiana */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h2 className="text-sm font-bold text-[#713B8F] flex items-center gap-2 mb-4">
          <Scale className="w-4 h-4" />
          <span>Cumplimiento Normativo Sanitario y de Privacidad (Colombia)</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {norms.map((n) => (
            <div
              key={n.norm}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1"
            >
              <div className="font-extrabold text-[#24669B]">{n.norm}</div>
              <div className="font-semibold text-[#34313A]">{n.scope}</div>
              <p className="text-slate-600 leading-relaxed">
                {n.implementation}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* DDL PostgreSQL */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#34313A] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#24669B]" />
            <span>Script SQL Relacional PostgreSQL (17 Tablas Principales)</span>
          </h2>
          <button
            type="button"
            onClick={handleCopySql}
            className="px-3.5 py-1.5 rounded-xl bg-[#713B8F] text-white text-xs font-semibold hover:opacity-95"
          >
            {copiedSql ? '¡SQL Copiado!' : 'Copiar DDL PostgreSQL'}
          </button>
        </div>
        <pre className="p-4 rounded-xl bg-[#1E1C24] text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-96 leading-relaxed">
          {POSTGRES_DDL_SCRIPT}
        </pre>
      </div>
    </div>
  );
};
