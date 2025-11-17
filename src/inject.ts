/**
 * inject.ts - Provider EIP-1193
 * Inyecta window.safewallet en el contexto de la página web
 * Implementa EIP-1193 y EIP-6963
 */

import { PROVIDER_INFO, DEFAULT_CONFIG, MESSAGE_TYPES } from '@config/constants'
import type { EthereumProvider, RequestArguments, EventName, EventListener } from './types'

let requestIdCounter = 0
const eventListeners: Record<EventName, EventListener[]> = {} as Record<
  EventName,
  EventListener[]
>

/**
 * Crea el provider EIP-1193
 */
function createProvider(): EthereumProvider {
  return {
    isSafeWallet: true,

    request: async ({ method, params }: RequestArguments): Promise<unknown> => {
      const id = ++requestIdCounter

      // Enviar solicitud al content script
      window.postMessage(
        {
          type: MESSAGE_TYPES.SAFEWALLET_REQUEST,
          id,
          method,
          params: params || []
        },
        '*'
      )

      // Esperar respuesta
      return new Promise((resolve, reject) => {
        const handler = (event: MessageEvent) => {
          if (
            event.data.type === MESSAGE_TYPES.SAFEWALLET_RESPONSE &&
            event.data.id === id
          ) {
            window.removeEventListener('message', handler)
            if (event.data.error) {
              reject(new Error(event.data.error))
            } else {
              resolve(event.data.result)
            }
          }
        }

        window.addEventListener('message', handler)

        // Timeout
        setTimeout(() => {
          window.removeEventListener('message', handler)
          reject(new Error('Request timeout'))
        }, DEFAULT_CONFIG.REQUEST_TIMEOUT)
      })
    },

    on: (eventName: EventName, callback: EventListener): void => {
      if (!eventListeners[eventName]) {
        eventListeners[eventName] = []
      }
      eventListeners[eventName].push(callback)
    },

    removeListener: (eventName: EventName, callback: EventListener): void => {
      if (eventListeners[eventName]) {
        const index = eventListeners[eventName].indexOf(callback)
        if (index > -1) {
          eventListeners[eventName].splice(index, 1)
        }
      }
    }
  }
}

/**
 * Inicializa el provider
 */
(function (): void {
  // Verificar que no existe ya
  if ((window as unknown as { safewallet?: EthereumProvider }).safewallet) {
    return
  }

  console.log('🚀 SafeWallet inject.js cargando...')

  // Crear provider
  const provider = createProvider()

  // Inyectar en window
  ;(window as unknown as { safewallet: EthereumProvider }).safewallet = provider

  // EIP-6963: Provider Discovery
  window.addEventListener('eip6963:requestProvider', () => {
    window.dispatchEvent(
      new CustomEvent('eip6963:announceProvider', {
        detail: {
          info: {
            uuid: PROVIDER_INFO.uuid,
            name: PROVIDER_INFO.name,
            icon: PROVIDER_INFO.icon,
            rdns: PROVIDER_INFO.rdns
          },
          provider: provider
        }
      })
    )
  })

  // Escuchar eventos desde background
  window.addEventListener('message', (event: MessageEvent) => {
    if (event.data.type === MESSAGE_TYPES.SAFEWALLET_EVENT) {
      const eventName = event.data.eventName as EventName
      const listeners = eventListeners[eventName] || []
      listeners.forEach((callback: EventListener) => callback(event.data.data))
    }
  })

  // Auto-anuncio al cargar
  window.dispatchEvent(new Event('eip6963:requestProvider'))

  console.log('✅ SafeWallet provider disponible en window.safewallet')
})()

