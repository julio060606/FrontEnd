# 🛫 ChasquiFly - Frontend Web (React 18 + TypeScript + Vite)

Interfaz web oficial de la plataforma **ChasquiFly** para la búsqueda multicriterio, filtrado reactivo en tiempo real, comparación analítica, tablero FIDS y gestión de itinerarios de vuelos comerciales en el Perú.

---

## 🌐 Enlaces en Producción (Cloud)

- **Frontend (Vercel):** [https://chasky-fly.vercel.app](https://chasky-fly.vercel.app)
- **Backend API (Render):** [https://chasquifly-backend.onrender.com](https://chasquifly-backend.onrender.com)
- **Documentación Swagger UI:** [https://chasquifly-backend.onrender.com/swagger-ui/index.html](https://chasquifly-backend.onrender.com/swagger-ui/index.html)
- **Repositorio Backend:** [https://github.com/julio060606/BackEnd](https://github.com/julio060606/BackEnd)

---

## 🛠️ Stack Tecnológico

- **Core:** React 18 + TypeScript + Vite 5
- **Estilos e Iconos:** Tailwind CSS + Material UI (MUI) + Lucide Icons
- **Formularios y Validación:** React Hook Form + Zod
- **Cliente HTTP:** Axios (configurado con timeout de 45s para cold-start de Render)
- **Pruebas Unitarias:** Vitest + React Testing Library (18 pruebas pasando)

---

## 🚀 Instrucciones de Ejecución Local

### 1. Prerrequisitos
- **Node.js 18+** (recomendado v20 LTS)
- **npm 9+**

### 2. Instalación de Dependencias
Clona el repositorio e instala los módulos de Node desde la carpeta `FrontEnd/`:

```bash
git clone https://github.com/julio060606/FrontEnd.git
cd FrontEnd
npm install
```

### 3. Ubicación del Archivo `.env` (Importante)
> 📁 **¿Dónde colocar el archivo `.env`?**  
> El archivo `.env` entregado a través del aula virtual debe colocarse **directamente en la raíz del proyecto Frontend** (`FrontEnd/.env`), al mismo nivel que el archivo `package.json` y `vite.config.ts`.

Contenido de referencia de `FrontEnd/.env`:

```env
# Feature Toggle de Mocks: 'false' para conectar al Backend Spring Boot real
VITE_USE_MOCKS=false

# URL base de la API REST del Backend (local o producción en Render)
VITE_API_BASE_URL=http://localhost:8080/api/v1
# Para conectar directamente con Render en producción:
# VITE_API_BASE_URL=https://chasquifly-backend.onrender.com/api/v1

# Configuración de la Aplicación
VITE_APP_NAME=ChasquiFly
VITE_APP_VERSION=1.0.0
```

### 4. Ejecutar el Servidor de Desarrollo
```bash
npm run dev
```
La aplicación estará disponible en [http://localhost:5173](http://localhost:5173).

### 5. Ejecutar Pruebas Unitarias y Build de Producción
```bash
# Ejecutar las 18 pruebas automatizadas con Vitest
npx vitest run

# Generar compilación de producción (TypeScript + Vite)
npm run build
```

---

## ☁️ Despliegue en Vercel

El proyecto incluye el archivo `vercel.json` en la raíz con la regla de reescritura SPA (`rewrites` hacia `/index.html`) para garantizar el funcionamiento de React Router al recargar cualquier ruta directa (`/search`, `/status`, `/my-trips`).
