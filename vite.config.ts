import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { writeFileSync, readFileSync } from 'fs'
import type { Plugin } from 'vite'

// Plugin para limpiar imports/exports de scripts de extensión
function cleanExtensionScriptsPlugin(): Plugin {
  return {
    name: 'clean-extension-scripts',
    writeBundle: async (options) => {
      const distDir = options.dir || 'dist'
      
      // Limpiar content-script.js
      const contentScriptPath = resolve(distDir, 'content-script.js')
      try {
        let content = readFileSync(contentScriptPath, 'utf-8')
        
        // Reemplazar imports con el contenido del archivo importado
        // Patrón para imports minificados: import{...}from"./assets/..."
        // También captura imports con espacios: import { ... } from "./assets/..."
        const importRegex = /import\s*\{([^}]+)\}\s*from\s*['"]\.\/assets\/([^'"]+)['"]\s*;?/g
        let match
        
        while ((match = importRegex.exec(content)) !== null) {
          const [fullMatch, imports, filePath] = match
          const importedFile = resolve(distDir, 'assets', filePath)
          
          try {
            let importedContent = readFileSync(importedFile, 'utf-8')
            
            // Extraer los nombres importados (pueden ser "M as M" o solo "M")
            const importNames = imports.split(',').map(s => {
              const parts = s.trim().split(/\s+as\s+/)
              const alias = parts[parts.length - 1].trim() // El último es el alias usado
              const original = parts[0].trim() // El primero es el nombre original
              return { original, alias }
            })
            
            // Limpiar exports del archivo importado
            // Remover exports al final primero
            importedContent = importedContent.replace(/export\s+\{[^}]+\}\s*;?\s*$/gm, '')
            
            // Limpiar exports del archivo importado
            importedContent = importedContent.replace(/export\s+\{[^}]+\}\s*;?\s*$/gm, '')
            importedContent = importedContent.replace(/export\s+const\s+/g, 'const ')
            importedContent = importedContent.replace(/export\s+default\s+/g, 'const ')
            importedContent = importedContent.replace(/export[^;]*;?\s*$/gm, '')
            
            // Reemplazar el import con el contenido
            content = content.replace(fullMatch, importedContent)
            
            // Reemplazar referencias del alias al nombre correcto después del inline
            importNames.forEach(({ original, alias }) => {
              if (alias && alias !== original) {
                // El archivo importado tiene las constantes como variables locales (_, E, etc.)
                // Necesitamos mapear el alias usado en el import al nombre correcto en el contenido inline
                
                // MESSAGE_TYPES está exportado como "M" pero se usa como alias "t" o "M"
                // En el contenido inline, MESSAGE_TYPES está como "_"
                if (original === 'M' || original === 'MESSAGE_TYPES') {
                  // Reemplazar todos los usos del alias con "_" (que es MESSAGE_TYPES en el inline)
                  const aliasRegex = new RegExp(`\\b${alias}\\b`, 'g')
                  content = content.replace(aliasRegex, '_')
                }
              }
            })
          } catch (err) {
            console.warn(`⚠️ No se pudo leer archivo importado: ${filePath}`, err)
          }
        }
        
        // Eliminar exports restantes
        content = content.replace(/export\s+\{[^}]*\}\s*;?\s*$/gm, '')
        content = content.replace(/export\s+[^;]*;?\s*$/gm, '')
        
        writeFileSync(contentScriptPath, content)
        console.log('✅ content-script.js limpiado (imports/exports removidos)')
      } catch (error) {
        console.warn('⚠️ No se pudo limpiar content-script.js:', error)
      }
      
      // Limpiar inject.js (mismo proceso)
      const injectScriptPath = resolve(distDir, 'inject.js')
      try {
        let injectContent = readFileSync(injectScriptPath, 'utf-8')
        
        // Reemplazar imports con el contenido del archivo importado
        const importRegex = /import\s*\{([^}]+)\}\s*from\s*['"]\.\/assets\/([^'"]+)['"]\s*;?/g
        let match
        
        while ((match = importRegex.exec(injectContent)) !== null) {
          const [fullMatch, imports, filePath] = match
          const importedFile = resolve(distDir, 'assets', filePath)
          
          try {
            let importedContent = readFileSync(importedFile, 'utf-8')
            
            // Extraer los nombres importados
            const importNames = imports.split(',').map(s => {
              const parts = s.trim().split(/\s+as\s+/)
              const alias = parts[parts.length - 1].trim()
              const original = parts[0].trim()
              return { original, alias }
            })
            
            // Limpiar exports del archivo importado
            importedContent = importedContent.replace(/export\s+\{[^}]+\}\s*;?\s*$/gm, '')
            importedContent = importedContent.replace(/export\s+const\s+/g, 'const ')
            importedContent = importedContent.replace(/export\s+default\s+/g, 'const ')
            importedContent = importedContent.replace(/export[^;]*;?\s*$/gm, '')
            
            // Reemplazar el import con el contenido
            injectContent = injectContent.replace(fullMatch, importedContent)
            
            // Reemplazar referencias del alias al nombre correcto
            importNames.forEach(({ original, alias }) => {
              // Mapear alias a nombres correctos en el contenido inline
              // En constants-Sd0U6y28.js:
              // - MESSAGE_TYPES está como "_"
              // - DEFAULT_CONFIG está como "e"
              // - PROVIDER_INFO está como "I"
              if (original === 'M' || original === 'MESSAGE_TYPES') {
                // Reemplazar alias (puede ser 'd', 'M', etc.) con '_'
                const aliasRegex = new RegExp(`\\b${alias}\\b`, 'g')
                injectContent = injectContent.replace(aliasRegex, '_')
              } else if (original === 'D' || original === 'DEFAULT_CONFIG') {
                // Reemplazar alias (puede ser 'w', 'D', etc.) con el objeto DEFAULT_CONFIG
                // PROBLEMA: DEFAULT_CONFIG se llama 'e' en el inline, pero 'e' también es un parámetro
                // SOLUCIÓN: Renombrar el objeto DEFAULT_CONFIG a 'cfg' para evitar colisión
                if (alias) {
                  // Primero, renombrar la definición del objeto 'e' (DEFAULT_CONFIG) a 'cfg'
                  // El objeto está definido como: e={CHAIN_ID:...
                  injectContent = injectContent.replace(/\be\s*=\{CHAIN_ID:/, 'cfg={CHAIN_ID:')
                  
                  // Luego reemplazar w.REQUEST_TIMEOUT con cfg.REQUEST_TIMEOUT
                  const aliasWithDot = new RegExp(`\\b${alias}\\.`, 'g')
                  injectContent = injectContent.replace(aliasWithDot, 'cfg.')
                }
              } else if (original === 'P' || original === 'PROVIDER_INFO') {
                // Reemplazar alias (puede ser 'o', 'P', etc.) con 'I' (PROVIDER_INFO)
                const aliasRegex = new RegExp(`\\b${alias}\\s*\\.`, 'g')
                injectContent = injectContent.replace(aliasRegex, 'I.')
              }
            })
          } catch (err) {
            console.warn(`⚠️ No se pudo leer archivo importado para inject.js: ${filePath}`, err)
          }
        }
        
        // Eliminar exports restantes
        injectContent = injectContent.replace(/export\s+\{[^}]*\}\s*;?\s*$/gm, '')
        injectContent = injectContent.replace(/export\s+[^;]*;?\s*$/gm, '')
        
        writeFileSync(injectScriptPath, injectContent)
        console.log('✅ inject.js limpiado (imports/exports removidos)')
      } catch (error) {
        console.warn('⚠️ No se pudo limpiar inject.js:', error)
      }
    }
  }
}

// Plugin para generar manifest.json desde manifest.ts
function manifestPlugin(): Plugin {
  return {
    name: 'manifest-generator',
    closeBundle: async () => {
      // Generar manifest.json directamente con la configuración correcta
      // Esto asegura que siempre se genere correctamente
      const manifest = {
        manifest_version: 3,
        name: 'SafeWallet',
        version: '1.0.0',
        description: 'Wallet extension para Ethereum con soporte EIP-1193, EIP-712 y EIP-6963',
        permissions: ['storage', 'activeTab', 'tabs', 'notifications'],
        host_permissions: [
          'http://localhost:8545/*', // Anvil local
          'https://rpc.sepolia.org/*' // Sepolia testnet
        ],
        action: {
          default_popup: 'index.html'
        },
        background: {
          service_worker: 'background.js',
          type: 'module'
        },
        content_scripts: [
          {
            matches: ['<all_urls>'],
            js: ['content-script.js'],
            run_at: 'document_start',
            all_frames: true
          }
        ],
        web_accessible_resources: [
          {
            resources: ['inject.js'],
            matches: ['<all_urls>']
          }
        ],
      }
      
      writeFileSync('dist/manifest.json', JSON.stringify(manifest, null, 2))
      console.log('✅ manifest.json generado en dist/')
    }
  }
}

export default defineConfig({
  plugins: [react(), cleanExtensionScriptsPlugin(), manifestPlugin()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@config': resolve(__dirname, './src/config'),
      '@utils': resolve(__dirname, './src/utils'),
      '@wallet-types': resolve(__dirname, './src/types')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: './index.html',
        notification: './notification.html',
        connect: './connect.html',
        background: './src/background.ts',
        'content-script': './src/content-script.ts',
        inject: './src/inject.ts'
      },
      output: {
        entryFileNames: (chunkInfo) => {
          // Scripts de extensión van a la raíz de dist/
          if (
            chunkInfo.name === 'background' ||
            chunkInfo.name === 'content-script' ||
            chunkInfo.name === 'inject'
          ) {
            return '[name].js'
          }
          // Bundles de React van a assets/
          return 'assets/[name]-[hash].js'
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
        // Para content-script: forzar inline de todas las dependencias
        manualChunks: (id) => {
          // Si es content-script o sus dependencias directas, no crear chunk separado
          if (id.includes('content-script.ts') || 
              id.includes('src/config/constants.ts')) {
            // Retornar undefined para que todo vaya inline en content-script.js
            return undefined
          }
          // Para otros archivos, mantener separación normal
          if (id.includes('node_modules')) {
            return 'vendor'
          }
          return undefined
        },
        // Inline dynamic imports para evitar chunks separados
        inlineDynamicImports: false,
        // Formato para content-script (debe ser IIFE, no ES modules)
      }
    },
    // Aumentar límite de warnings para bundles grandes
    chunkSizeWarningLimit: 1000
  }
})

