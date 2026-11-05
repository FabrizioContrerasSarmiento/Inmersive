export function persistenceText(syncState, firebaseConfigured, subject = "cambios") {
  return ({
    test: "Modo de prueba · solo esta sesión",
    connecting: "Conectando con el reino…",
    saving: "Guardando…",
    saved: "Guardado en la nube",
    offline: `Sin conexión · ${subject} guardados en este dispositivo`,
    error: "No se pudo sincronizar · reintentar",
    local: firebaseConfigured ? `Sin conexión · ${subject} guardados en este dispositivo` : "Modo local · Firebase sin configurar",
  })[syncState] || "Guardando…";
}
