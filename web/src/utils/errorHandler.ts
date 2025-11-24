/**
 * @file errorHandler.ts
 * @description Utilidades para manejo de errores
 */

export interface AppError {
  message: string;
  code?: string;
  details?: any;
}

/**
 * Convierte un error en un mensaje amigable para el usuario
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message;

    // Errores comunes de Web3
    if (message.includes('user rejected') || message.includes('User denied')) {
      return 'Transacción rechazada por el usuario';
    }

    if (message.includes('insufficient funds') || message.includes('insufficient balance')) {
      return 'Balance insuficiente';
    }

    if (message.includes('network') || message.includes('connection')) {
      return 'Error de conexión con la red. Por favor verifica tu conexión.';
    }

    if (message.includes('nonce') || message.includes('replacement')) {
      return 'Error con la transacción. Por favor intenta de nuevo.';
    }

    if (message.includes('revert') || message.includes('execution reverted')) {
      return 'La transacción fue revertida. Verifica los parámetros.';
    }

    if (message.includes('already exists')) {
      return 'Este recurso ya existe';
    }

    if (message.includes('not found')) {
      return 'Recurso no encontrado';
    }

    // Retornar el mensaje original si no hay match
    return message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'Ha ocurrido un error inesperado';
}

/**
 * Extrae el código de error si está disponible
 */
export function getErrorCode(error: unknown): string | undefined {
  if (error instanceof Error && 'code' in error) {
    return (error as any).code;
  }
  return undefined;
}

/**
 * Logs el error de forma estructurada
 */
export function logError(error: unknown, context?: string) {
  const errorMessage = getErrorMessage(error);
  const errorCode = getErrorCode(error);

  console.error('Error:', {
    message: errorMessage,
    code: errorCode,
    context,
    originalError: error,
  });
}

