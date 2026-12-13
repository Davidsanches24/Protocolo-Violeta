# PROTOCOLO VIOLETA — Plataforma Web de Continuidad Asistencial (HUN - UNAL)

**Concepto central:** *Una historia clínica, múltiples atenciones, cero revictimización innecesaria.*

---

## 1. Estructura del Proyecto Listo para Despliegue

```text
protocolo-violeta-cloud/
├── index.html                        # Entrada HTML5 institucional
├── package.json                      # Dependencias React 18 + Vite 6 + Tailwind + Lucide
├── vite.config.ts                    # Configuración Vite con soporte de variables VITE_
├── tsconfig.json                     # Configuración TypeScript estricta
├── tailwind.config.js                # Paleta oficial Protocolo Violeta (#713B8F, #24669B, etc.)
├── vercel.json                       # Reglas de enrutamiento SPA y cabeceras HTTP de seguridad (Vercel)
├── netlify.toml                      # Reglas de despliegue y seguridad (Netlify)
├── .env                              # Variables de entorno VITE_ preconfiguradas
├── .env.example                      # Plantilla documentada de variables de entorno
├── public/
│   └── images/
│       ├── hun.png                   # Logotipo original Hospital Universitario Nacional
│       └── unal.jpg                  # Escudo original Universidad Nacional de Colombia
├── database/
│   └── schema_protocolo_violeta.sql  # Esquema PostgreSQL (17 entidades + auditoría inalterable)
└── src/
    ├── main.tsx                      # Punto de montaje React
    ├── index.css                     # Estilos Tailwind + reglas @media print para Manilla y Resumen
    ├── vite-env.d.ts                 # Tipado de import.meta.env.VITE_*
    └── App.tsx                       # Aplicación completa con todos los módulos funcionales
```

---

## 2. Cómo Subirlo a la Nube Manteniendo Todas sus Funciones

### Opción A: Subir a Vercel (Recomendado — Gratuito y con HTTPS automático)
1. **Descomprima** este archivo `.zip` en su computador.
2. Cree un repositorio privado en **GitHub** (por ejemplo: `protocolo-violeta-hun`) y suba todos los archivos de la carpeta `protocolo-violeta-cloud/`.
3. Ingrese a [vercel.com](https://vercel.com), haga clic en **Add New → Project** y seleccione su repositorio.
4. Vercel detectará automáticamente **Vite**:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. En la sección **Environment Variables** de Vercel, agregue las variables del archivo `.env`:
   - `VITE_APP_NAME` = `PROTOCOLO VIOLETA`
   - `VITE_HUN_LOGO_URL` = `/images/hun.png`
   - `VITE_UNAL_LOGO_URL` = `/images/unal.jpg`
   - `VITE_SESSION_TIMEOUT_MINUTES` = `15`
   - `VITE_MAX_LOGIN_ATTEMPTS` = `3`
   - `VITE_LOCKOUT_SECONDS` = `30`
   - `VITE_ENABLE_DEMO_CREDENTIALS` = `true`
6. Presione **Deploy**. En ~40 segundos tendrá su URL pública con certificado SSL (`https://...vercel.app`).

### Opción B: Subir a Netlify (Sin usar terminal — Arrastrar y Soltar o GitHub)
1. Puede conectar el repositorio de GitHub en [app.netlify.com](https://app.netlify.com) (detectará `netlify.toml` automáticamente), **o** ejecutar localmente:
   ```bash
   npm install
   npm run build
   ```
   y arrastrar la carpeta `dist/` generada directamente en **Netlify Drop**.

---

## 3. Ejecución Local (Desarrollo)

```bash
npm install
npm run dev
```
Abra `http://localhost:5173` en su navegador.

---

## 4. Credenciales de Prueba Preconfiguradas (Datos Ficticios)

- **Médico Especialista:** `m.restrepo` / `VioletaMed2026*`
- **Enfermería:** `c.gomez` / `VioletaEnf2026*`
- **Psicología Clínica:** `a.perez` / `VioletaPsi2026*`
- **Administrador TI (Sin acceso clínico):** `j.torres` / `VioletaAdm2026*`
- **Trabajo Social / Asistencial:** `s.martinez` / `VioletaAsis2026*`

> **Aviso de Seguridad:** Este prototipo utiliza datos simulados. Antes de almacenar historias clínicas reales, debe conectarse el backend API REST con PostgreSQL (`database/schema_protocolo_violeta.sql`) y superar la auditoría clínica, jurídica y de seguridad de la información del HUN y la UNAL.
