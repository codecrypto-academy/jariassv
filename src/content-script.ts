/**
 * content-script.ts - Relay de mensajes
 * Relaya mensajes entre la página web (inject.js) y el background script
 */

import { MESSAGE_TYPES } from '@config/constants'
import type {
  SafeWalletRequestMessage,
  SafeWalletResponseMessage,
  SafeWalletEventMessage
} from './types'

// Inyectar inject.js en la página
function injectScript() {
  try {
    // Verificar si ya existe
    if (document.querySelector('script[data-safewallet-inject]')) {
      console.log('[SafeWallet] Inject script ya existe')
      return
    }

    const script = document.createElement('script')
    script.src = chrome.runtime.getURL('inject.js')
    script.setAttribute('data-safewallet-inject', 'true')
    
    // Intentar inyectar en head, si no existe, usar documentElement
    if (document.head) {
      document.head.appendChild(script)
    } else if (document.documentElement) {
      document.documentElement.appendChild(script)
    } else {
      // Esperar a que el DOM esté listo
      document.addEventListener('DOMContentLoaded', () => {
        if (document.head) {
          document.head.appendChild(script)
        }
      })
    }
    
    console.log('[SafeWallet] Inject script inyectado')
  } catch (error) {
    console.error('[SafeWallet] Error inyectando script:', error)
  }
}

// Intentar inyectar inmediatamente
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', injectScript)
} else {
  injectScript()
}

// También intentar inyectar después de un breve delay por si acaso
setTimeout(injectScript, 100)

// Escuchar mensajes desde la página (inject.js)
window.addEventListener('message', async (event: MessageEvent) => {
  // Verificar origen (debe ser desde la misma ventana)
  if (event.source !== window) return

  if (event.data.type === MESSAGE_TYPES.SAFEWALLET_REQUEST) {
    const request = event.data as SafeWalletRequestMessage

    try {
      // Enviar al background
      const response = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.SAFEWALLET_RPC,
        method: request.method,
        params: request.params || []
      })

      // Devolver respuesta a la página
      window.postMessage(
        {
          type: MESSAGE_TYPES.SAFEWALLET_RESPONSE,
          id: request.id,
          result: response?.result,
          error: response?.error
        } as SafeWalletResponseMessage,
        '*'
      )
    } catch (error) {
      // Enviar error a la página
      window.postMessage(
        {
          type: MESSAGE_TYPES.SAFEWALLET_RESPONSE,
          id: request.id,
          error: error instanceof Error ? error.message : 'Unknown error'
        } as SafeWalletResponseMessage,
        '*'
      )
    }
  }
})

// Escuchar eventos desde background
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === MESSAGE_TYPES.SAFEWALLET_EVENT) {
    // Reenviar a la página
    window.postMessage(
      {
        type: MESSAGE_TYPES.SAFEWALLET_EVENT,
        eventName: message.eventName,
        data: message.data
      } as SafeWalletEventMessage,
      '*'
    )
  }
})

