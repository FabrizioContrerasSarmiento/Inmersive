# Configuración de Firebase

La aplicación ya está preparada para funcionar de dos maneras:

- Sin Firebase: entra directamente al juego y guarda una copia local por dispositivo.
- Con Firebase: conserva la sesión existente, crea un usuario anónimo cuando hace falta y sincroniza `users/{uid}/gameState/main`.

No hace falta Firebase Admin, una cuenta de servicio ni claves privadas en el frontend.

## 1. Crear o elegir el proyecto

1. Abrí [Firebase Console](https://console.firebase.google.com/).
2. Creá un proyecto o seleccioná uno existente.
3. En Configuración del proyecto, agregá una aplicación Web.
4. Copiá los valores del objeto `firebaseConfig`.

## 2. Completar `.env.local`

Copiá `.env.example` como `.env.local` y completá estas variables con la configuración de la aplicación Web:

```dotenv
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_USE_EMULATORS=false
NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS=false
```

No publiques `.env.local`. El archivo ya está ignorado por Git. Las variables `NEXT_PUBLIC_*` se incorporan al bundle durante `next build`; reiniciá desarrollo o recompilá después de cambiarlas.

## 3. Habilitar Authentication

En Firebase Console > Authentication > Sign-in method:

1. Habilitá **Anonymous**.
2. Habilitá **Email/Password** (no es necesario habilitar Email link).
3. Habilitá **Google** y elegí el email de soporte del proyecto.
4. En Authentication > Settings > Authorized domains, comprobá `localhost` y agregá el dominio real de producción.

La app no abre un login al entrar. La cuenta anónima se crea en segundo plano y el jugador decide si quiere vincularla desde **Guardar mi aventura** en el mapa.

Firebase usa sus plantillas de correo para recuperación de contraseña. Podés personalizarlas en Authentication > Templates.

## 4. Crear Cloud Firestore

1. En Firebase Console > Firestore Database, creá la base.
2. Elegí la región adecuada para el proyecto.
3. No uses reglas abiertas ni el modo de prueba como configuración final.

Cada usuario, incluso anónimo, guarda solamente este documento privado:

```text
users/{uid}/gameState/main
```

Contiene los siete IDs reales completados, piezas derivadas, checkpoints, estado del libro, versión de esquema, identificador de partida, versión de reinicio y fecha del servidor. El modo de prueba nunca escribe en Firestore.

## 5. Publicar las reglas

Revisá `firestore.rules`. Las reglas exigen autenticación, comparan el UID de la ruta, validan campos/tipos/límites y deniegan cualquier otra ruta por defecto.

Después de iniciar sesión en Firebase CLI, publicalas indicando tu proyecto real:

```powershell
npx firebase login
npx firebase deploy --only firestore:rules --project TU_PROJECT_ID
```

Alternativamente, copiá el contenido de `firestore.rules` en Firestore > Rules y publicalo desde la consola.

## 6. Configurar el hosting

En el proveedor donde publiques Next.js, cargá las mismas variables `NEXT_PUBLIC_FIREBASE_*` antes de compilar. Agregá el dominio resultante a Authentication > Authorized domains y ejecutá un build nuevo.

No se activó facturación, no se desplegó ningún recurso y no se modificó ningún proyecto remoto desde este repositorio.

## 7. Emuladores y pruebas locales

Requisitos: Node.js y Java 21 o compatible.

Las pruebas de reglas levantan un proyecto aislado `demo-shrek-pages`, nunca el proyecto real:

```powershell
npm run test:rules
```

Para probar manualmente Auth y Firestore locales:

1. Usá una configuración Web válida en `.env.local` o valores de demostración con `projectId=demo-shrek-pages`.
2. Cambiá `NEXT_PUBLIC_FIREBASE_USE_EMULATORS=true`.
3. En una terminal ejecutá `npm run emulators`.
4. En otra terminal reiniciá `npm run dev`.
5. Al terminar, volvé a `NEXT_PUBLIC_FIREBASE_USE_EMULATORS=false` antes de compilar producción.

La UI de Emulator Suite queda en `http://127.0.0.1:4000`.

## 8. Lista de verificación

Con Firebase configurado:

1. Abrí el juego en una ventana privada y verificá que no aparezca un login obligatorio.
2. Completá un checkpoint, recargá y comprobá que continúa.
3. En el mapa verificá **Invitado**, **Guardado en la nube** y **Guardar mi aventura**.
4. Vinculá Google o creá una cuenta de email y comprobá que el UID se conserva.
5. Abrí otro navegador, iniciá sesión y comprobá que recupera la partida.
6. Intentá ingresar a una cuenta existente: la combinación debe pedir confirmación.
7. Desconectá la red, completá un checkpoint y comprobá el indicador local; al reconectar debe pasar por **Guardando…** y luego **Guardado en la nube**.
8. Reiniciá la aventura y verificá que una pestaña vieja no restaure el progreso anterior.
9. Activá temporalmente `NEXT_PUBLIC_DEBUG_UNLOCK_LEVELS=true`: debe verse **MODO DE PRUEBA** y no deben aparecer escrituras de progreso en Firestore.
10. Confirmá que el final permanece cerrado con 6/7 y se abre solamente con los siete IDs reales.

## Qué puede probarse sin servicios reales

- `npm test`: modelo de progreso, aislamiento local, migración, reinicio, debug y final 7/7.
- `npm run test:rules`: aislamiento y validación de reglas en Firestore Emulator.
- `npm run lint` y `npm run build`.
- El flujo completo en modo local dejando vacías las variables Firebase.
- Auth/Firestore manuales contra Emulator Suite.

## Qué requiere tu configuración real

- Popup real de Google y dominios autorizados.
- Envío real del correo de recuperación.
- Persistencia y recuperación entre dispositivos contra tu Firestore.
- Publicación de reglas y variables del hosting.
