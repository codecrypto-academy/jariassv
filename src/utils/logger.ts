/**
 * Utilidades para logging con colores y formato
 */

export type LogType = 'info' | 'success' | 'error' | 'warning'

/**
 * Logger con soporte para colores en consola
 */
export class Logger {
  private static colors = {
    info: '\x1b[34m', // Azul
    success: '\x1b[32m', // Verde
    error: '\x1b[31m', // Rojo
    warning: '\x1b[33m', // Amarillo
    reset: '\x1b[0m'
  }

  /**
   * Log con tipo y formato
   */
  static log(type: LogType, message: string, data?: unknown): void {
    const timestamp = new Date().toISOString()
    const color = this.colors[type]
    const icon = this.getIcon(type)
    
    const logMessage = `${color}${icon} [${timestamp}] ${message}${this.colors.reset}`
    
    if (data !== undefined) {
      console.log(logMessage, data)
    } else {
      console.log(logMessage)
    }
  }

  /**
   * Log de información
   */
  static info(message: string, data?: unknown): void {
    this.log('info', message, data)
  }

  /**
   * Log de éxito
   */
  static success(message: string, data?: unknown): void {
    this.log('success', message, data)
  }

  /**
   * Log de error
   */
  static error(message: string, error?: unknown): void {
    this.log('error', message, error)
  }

  /**
   * Log de advertencia
   */
  static warning(message: string, data?: unknown): void {
    this.log('warning', message, data)
  }

  /**
   * Obtiene el ícono según el tipo
   */
  private static getIcon(type: LogType): string {
    switch (type) {
      case 'info':
        return '🔵'
      case 'success':
        return '✅'
      case 'error':
        return '❌'
      case 'warning':
        return '⚠️'
      default:
        return 'ℹ️'
    }
  }
}

