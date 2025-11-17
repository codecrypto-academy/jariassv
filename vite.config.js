var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { writeFileSync, readFileSync } from 'fs';
// Plugin para limpiar imports/exports de scripts de extensión
function cleanExtensionScriptsPlugin() {
    var _this = this;
    return {
        name: 'clean-extension-scripts',
        writeBundle: function (options) { return __awaiter(_this, void 0, void 0, function () {
            var distDir, contentScriptPath, content_1, importRegex, match, fullMatch, imports, filePath, importedFile, importedContent, importNames, injectScriptPath, injectContent_1, importRegex, match, fullMatch, imports, filePath, importedFile, importedContent, importNames;
            return __generator(this, function (_a) {
                distDir = options.dir || 'dist';
                contentScriptPath = resolve(distDir, 'content-script.js');
                try {
                    content_1 = readFileSync(contentScriptPath, 'utf-8');
                    importRegex = /import\s*\{([^}]+)\}\s*from\s*['"]\.\/assets\/([^'"]+)['"]\s*;?/g;
                    match = void 0;
                    while ((match = importRegex.exec(content_1)) !== null) {
                        fullMatch = match[0], imports = match[1], filePath = match[2];
                        importedFile = resolve(distDir, 'assets', filePath);
                        try {
                            importedContent = readFileSync(importedFile, 'utf-8');
                            importNames = imports.split(',').map(function (s) {
                                var parts = s.trim().split(/\s+as\s+/);
                                var alias = parts[parts.length - 1].trim(); // El último es el alias usado
                                var original = parts[0].trim(); // El primero es el nombre original
                                return { original: original, alias: alias };
                            });
                            // Limpiar exports del archivo importado
                            // Remover exports al final primero
                            importedContent = importedContent.replace(/export\s+\{[^}]+\}\s*;?\s*$/gm, '');
                            // Limpiar exports del archivo importado
                            importedContent = importedContent.replace(/export\s+\{[^}]+\}\s*;?\s*$/gm, '');
                            importedContent = importedContent.replace(/export\s+const\s+/g, 'const ');
                            importedContent = importedContent.replace(/export\s+default\s+/g, 'const ');
                            importedContent = importedContent.replace(/export[^;]*;?\s*$/gm, '');
                            // Reemplazar el import con el contenido
                            content_1 = content_1.replace(fullMatch, importedContent);
                            // Reemplazar referencias del alias al nombre correcto después del inline
                            importNames.forEach(function (_a) {
                                var original = _a.original, alias = _a.alias;
                                if (alias && alias !== original) {
                                    // El archivo importado tiene las constantes como variables locales (_, E, etc.)
                                    // Necesitamos mapear el alias usado en el import al nombre correcto en el contenido inline
                                    // MESSAGE_TYPES está exportado como "M" pero se usa como alias "t" o "M"
                                    // En el contenido inline, MESSAGE_TYPES está como "_"
                                    if (original === 'M' || original === 'MESSAGE_TYPES') {
                                        // Reemplazar todos los usos del alias con "_" (que es MESSAGE_TYPES en el inline)
                                        var aliasRegex = new RegExp("\\b".concat(alias, "\\b"), 'g');
                                        content_1 = content_1.replace(aliasRegex, '_');
                                    }
                                }
                            });
                        }
                        catch (err) {
                            console.warn("\u26A0\uFE0F No se pudo leer archivo importado: ".concat(filePath), err);
                        }
                    }
                    // Eliminar exports restantes
                    content_1 = content_1.replace(/export\s+\{[^}]*\}\s*;?\s*$/gm, '');
                    content_1 = content_1.replace(/export\s+[^;]*;?\s*$/gm, '');
                    writeFileSync(contentScriptPath, content_1);
                    console.log('✅ content-script.js limpiado (imports/exports removidos)');
                }
                catch (error) {
                    console.warn('⚠️ No se pudo limpiar content-script.js:', error);
                }
                injectScriptPath = resolve(distDir, 'inject.js');
                try {
                    injectContent_1 = readFileSync(injectScriptPath, 'utf-8');
                    importRegex = /import\s*\{([^}]+)\}\s*from\s*['"]\.\/assets\/([^'"]+)['"]\s*;?/g;
                    match = void 0;
                    while ((match = importRegex.exec(injectContent_1)) !== null) {
                        fullMatch = match[0], imports = match[1], filePath = match[2];
                        importedFile = resolve(distDir, 'assets', filePath);
                        try {
                            importedContent = readFileSync(importedFile, 'utf-8');
                            importNames = imports.split(',').map(function (s) {
                                var parts = s.trim().split(/\s+as\s+/);
                                var alias = parts[parts.length - 1].trim();
                                var original = parts[0].trim();
                                return { original: original, alias: alias };
                            });
                            // Limpiar exports del archivo importado
                            importedContent = importedContent.replace(/export\s+\{[^}]+\}\s*;?\s*$/gm, '');
                            importedContent = importedContent.replace(/export\s+const\s+/g, 'const ');
                            importedContent = importedContent.replace(/export\s+default\s+/g, 'const ');
                            importedContent = importedContent.replace(/export[^;]*;?\s*$/gm, '');
                            // Reemplazar el import con el contenido
                            injectContent_1 = injectContent_1.replace(fullMatch, importedContent);
                            // Reemplazar referencias del alias al nombre correcto
                            importNames.forEach(function (_a) {
                                var original = _a.original, alias = _a.alias;
                                // Mapear alias a nombres correctos en el contenido inline
                                // En constants-Sd0U6y28.js:
                                // - MESSAGE_TYPES está como "_"
                                // - DEFAULT_CONFIG está como "e"
                                // - PROVIDER_INFO está como "I"
                                if (original === 'M' || original === 'MESSAGE_TYPES') {
                                    // Reemplazar alias (puede ser 'd', 'M', etc.) con '_'
                                    var aliasRegex = new RegExp("\\b".concat(alias, "\\b"), 'g');
                                    injectContent_1 = injectContent_1.replace(aliasRegex, '_');
                                }
                                else if (original === 'D' || original === 'DEFAULT_CONFIG') {
                                    // Reemplazar alias (puede ser 'w', 'D', etc.) con el objeto DEFAULT_CONFIG
                                    // PROBLEMA: DEFAULT_CONFIG se llama 'e' en el inline, pero 'e' también es un parámetro
                                    // SOLUCIÓN: Renombrar el objeto DEFAULT_CONFIG a 'cfg' para evitar colisión
                                    if (alias) {
                                        // Primero, renombrar la definición del objeto 'e' (DEFAULT_CONFIG) a 'cfg'
                                        // El objeto está definido como: e={CHAIN_ID:...
                                        injectContent_1 = injectContent_1.replace(/\be\s*=\{CHAIN_ID:/, 'cfg={CHAIN_ID:');
                                        // Luego reemplazar w.REQUEST_TIMEOUT con cfg.REQUEST_TIMEOUT
                                        var aliasWithDot = new RegExp("\\b".concat(alias, "\\."), 'g');
                                        injectContent_1 = injectContent_1.replace(aliasWithDot, 'cfg.');
                                    }
                                }
                                else if (original === 'P' || original === 'PROVIDER_INFO') {
                                    // Reemplazar alias (puede ser 'o', 'P', etc.) con 'I' (PROVIDER_INFO)
                                    var aliasRegex = new RegExp("\\b".concat(alias, "\\s*\\."), 'g');
                                    injectContent_1 = injectContent_1.replace(aliasRegex, 'I.');
                                }
                            });
                        }
                        catch (err) {
                            console.warn("\u26A0\uFE0F No se pudo leer archivo importado para inject.js: ".concat(filePath), err);
                        }
                    }
                    // Eliminar exports restantes
                    injectContent_1 = injectContent_1.replace(/export\s+\{[^}]*\}\s*;?\s*$/gm, '');
                    injectContent_1 = injectContent_1.replace(/export\s+[^;]*;?\s*$/gm, '');
                    writeFileSync(injectScriptPath, injectContent_1);
                    console.log('✅ inject.js limpiado (imports/exports removidos)');
                }
                catch (error) {
                    console.warn('⚠️ No se pudo limpiar inject.js:', error);
                }
                return [2 /*return*/];
            });
        }); }
    };
}
// Plugin para generar manifest.json desde manifest.ts
function manifestPlugin() {
    var _this = this;
    return {
        name: 'manifest-generator',
        closeBundle: function () { return __awaiter(_this, void 0, void 0, function () {
            var manifest;
            return __generator(this, function (_a) {
                manifest = {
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
                };
                writeFileSync('dist/manifest.json', JSON.stringify(manifest, null, 2));
                console.log('✅ manifest.json generado en dist/');
                return [2 /*return*/];
            });
        }); }
    };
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
                entryFileNames: function (chunkInfo) {
                    // Scripts de extensión van a la raíz de dist/
                    if (chunkInfo.name === 'background' ||
                        chunkInfo.name === 'content-script' ||
                        chunkInfo.name === 'inject') {
                        return '[name].js';
                    }
                    // Bundles de React van a assets/
                    return 'assets/[name]-[hash].js';
                },
                chunkFileNames: 'assets/[name]-[hash].js',
                assetFileNames: 'assets/[name]-[hash].[ext]',
                // Para content-script: forzar inline de todas las dependencias
                manualChunks: function (id) {
                    // Si es content-script o sus dependencias directas, no crear chunk separado
                    if (id.includes('content-script.ts') ||
                        id.includes('src/config/constants.ts')) {
                        // Retornar undefined para que todo vaya inline en content-script.js
                        return undefined;
                    }
                    // Para otros archivos, mantener separación normal
                    if (id.includes('node_modules')) {
                        return 'vendor';
                    }
                    return undefined;
                },
                // Inline dynamic imports para evitar chunks separados
                inlineDynamicImports: false,
                // Formato para content-script (debe ser IIFE, no ES modules)
            }
        },
        // Aumentar límite de warnings para bundles grandes
        chunkSizeWarningLimit: 1000
    }
});
