// vite.config.mjs
import { defineConfig } from "vite";
import path from "path";
import fs from "fs";
import * as sass from "sass";
import { fileURLToPath, pathToFileURL } from "url";
import sharp from "sharp";
import postcss from "postcss";
import pxtorem from "postcss-pxtorem";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---- Configuration Constants ------------------------------------------------
const CONFIG = {
  // Directories
  imageDir: path.resolve(__dirname, "dev/assets/images"),
  entryScss: path.resolve(__dirname, "dev/assets/styles/main.scss"),
  outputCss: path.resolve(__dirname, "dev/assets/styles.css"),

  // Image processing
  webpQuality: 82,
  concurrencyLimit: 4,
  supportedImageExts: [".jpg", ".jpeg", ".png", ".bmp"],

  // Styling
  remRootSize: Number(process.env.REM_ROOT || 16),
  scssDebounceMs: 120,

  // Routes mapping
  routes: ["production", "buy", "install", "support", "contacts", "product"],

  // Path aliases
  aliases: {
    "@": path.resolve(__dirname, "dev"),
    "@components": path.resolve(__dirname, "dev/components"),
  },
};

// ---- Utility Functions ------------------------------------------------------
const normalizeSlashes = (pathStr) => pathStr.replace(/\\/g, "/");

const hasAnyExtension = (fileName, extensions) =>
  extensions.some((ext) => fileName.toLowerCase().endsWith(ext));

const logSuccess = (message, ...args) => console.log(`✅ ${message}`, ...args);
const logError = (message, ...args) => console.warn(`🔴 ${message}`, ...args);

// ---- Image Processing -------------------------------------------------------
class ImageProcessor {
  static async convertToWebp(inputPath, outputPath) {
    try {
      const metadata = await sharp(inputPath).metadata();
      const isPng = /\.png$/i.test(inputPath);
      const hasAlpha = !!metadata.hasAlpha;

      const pipeline = sharp(inputPath);

      if (isPng && hasAlpha) {
        await pipeline.webp({ lossless: true }).toFile(outputPath);
      } else {
        await pipeline.webp({ quality: CONFIG.webpQuality }).toFile(outputPath);
      }

      return true;
    } catch (error) {
      logError("WebP conversion failed:", error.message);
      return false;
    }
  }

  static createConcurrencyLimiter(limit = CONFIG.concurrencyLimit) {
    let activeCount = 0;
    const queue = [];

    const execute = async (fn) => {
      if (activeCount >= limit) {
        await new Promise((resolve) => queue.push(resolve));
      }

      activeCount++;
      try {
        return await fn();
      } finally {
        activeCount--;
        const nextTask = queue.shift();
        if (nextTask) nextTask();
      }
    };

    return (fn) => execute(fn);
  }
}

// ---- SCSS Compilation -------------------------------------------------------
class ScssCompiler {
  static createImporter() {
    const tryResolveCandidates = (baseDir, relativePath) => {
      const noExtension = relativePath.replace(/\.scss$/i, "");
      const baseName = path.basename(noExtension);
      const dirName = path.dirname(noExtension);

      const candidates = [
        noExtension + ".scss",
        path.join(noExtension, "index.scss"),
        path.join(dirName, "_" + baseName + ".scss"),
      ];

      for (const candidate of candidates) {
        const fullPath = path.resolve(baseDir, candidate);
        if (fs.existsSync(fullPath)) return fullPath;
      }
      return null;
    };

    return {
      canonicalize(url, options) {
        // Remove npm prefix
        if (url.startsWith("~")) url = url.slice(1);

        // Handle relative imports
        if (options?.containingUrl?.protocol === "file:") {
          const baseDir = path.dirname(fileURLToPath(options.containingUrl));
          const resolved = tryResolveCandidates(baseDir, url);
          if (resolved) return pathToFileURL(resolved);
        }

        // Handle path aliases
        for (const [alias, basePath] of Object.entries(CONFIG.aliases)) {
          if (url === alias || url.startsWith(alias + "/")) {
            const relativePath =
              url === alias ? "" : url.slice(alias.length + 1);
            const resolved = tryResolveCandidates(basePath, relativePath);
            if (resolved) return pathToFileURL(resolved);
          }
        }

        // Try default locations
        const stylesPaths = [
          path.resolve(__dirname, "dev/assets/styles"),
          path.resolve(__dirname, "dev"),
        ];

        for (const basePath of stylesPaths) {
          const resolved = tryResolveCandidates(basePath, url);
          if (resolved) return pathToFileURL(resolved);
        }

        return null;
      },

      load(url) {
        if (url.protocol !== "file:") return null;

        try {
          const filePath = fileURLToPath(url);
          const source = fs.readFileSync(filePath, "utf8");

          const isUtilsFile =
            /[\\\/]dev[\\\/]assets[\\\/]styles[\\\/]utils[\\\/]/i.test(
              filePath,
            );
          const hasNoUtilsPragma = /@no-utils\b/.test(source);

          if (isUtilsFile || hasNoUtilsPragma) {
            return { contents: source, syntax: "scss" };
          }

          const alreadyImportsUtils =
            /@use\s+["'](?:\.{1,2}\/)*utils\/index["']/.test(source);
          const utilsImport = alreadyImportsUtils
            ? ""
            : '@use "utils/index" as *;\n';

          return { contents: utilsImport + source, syntax: "scss" };
        } catch (error) {
          logError("SCSS file load error:", error.message);
          return null;
        }
      },
    };
  }

  static async compile(outputFile) {
    try {
      const entryContent = fs.readFileSync(CONFIG.entryScss, "utf8");
      const sourceWithUtils = '@use "utils/index" as *;\n' + entryContent;

      const result = sass.compileString(sourceWithUtils, {
        style: "compressed",
        loadPaths: [
          path.resolve(__dirname, "dev/assets/styles"),
          path.resolve(__dirname, "dev"),
        ],
        importers: [ScssCompiler.createImporter()],
      });

      // Convert px to rem
      const processed = await postcss([
        pxtorem({
          rootValue: CONFIG.remRootSize,
          propList: ["*"],
          unitPrecision: 5,
          replace: true,
          minPixelValue: 1,
          exclude: (file) => !!file && /node_modules/i.test(file),
        }),
      ]).process(result.css, {
        from: CONFIG.entryScss,
        to: outputFile,
        map: false,
      });

      fs.mkdirSync(path.dirname(outputFile), { recursive: true });
      fs.writeFileSync(outputFile, processed.css);
      logSuccess("SCSS compiled →", outputFile);

      return true;
    } catch (error) {
      logError("SCSS compilation failed:", error.message);
      return false;
    }
  }
}

// ---- Utility Functions ------------------------------------------------------
function createDebouncer(fn, delay = CONFIG.scssDebounceMs) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

function createRouteMiddleware() {
  const routePattern = new RegExp(`^\\/(${CONFIG.routes.join("|")})\\/?$`, "i");

  return (req, _res, next) => {
    if (!req.url) return next();

    if (req.url === "/" || req.url === "/main") {
      req.url = "/pages/main.html";
      return next();
    }

    const routeMatch = req.url.match(routePattern);
    if (routeMatch) {
      req.url = `/pages/${routeMatch[1]}.html`;
    }

    next();
  };
}

// ---- Plugin Factories ------------------------------------------------------
function createScssDevPlugin() {
  return {
    name: "scss-dev-compiler",
    apply: "serve",
    configureServer(server) {
      const debouncedReload = createDebouncer(() => {
        server.ws.send({ type: "full-reload" });
      });

      // Initial compilation
      ScssCompiler.compile(CONFIG.outputCss).then(() => debouncedReload());

      // Watch for changes
      server.watcher.on("change", (filePath) => {
        if (filePath.endsWith(".scss")) {
          ScssCompiler.compile(CONFIG.outputCss).then(() => debouncedReload());
        }
      });
    },
  };
}

function createWebpDevPlugin() {
  return {
    name: "webp-dev-processor",
    apply: "serve",
    configureServer(server) {
      const imageRoot = normalizeSlashes(CONFIG.imageDir).toLowerCase();
      const limiter = ImageProcessor.createConcurrencyLimiter();

      // Ensure image directory exists
      if (!fs.existsSync(CONFIG.imageDir)) {
        fs.mkdirSync(CONFIG.imageDir, { recursive: true });
      }

      const isInImageDir = (filePath) =>
        filePath &&
        normalizeSlashes(filePath).toLowerCase().startsWith(imageRoot);

      const isConvertibleImage = (filePath) =>
        isInImageDir(filePath) &&
        hasAnyExtension(filePath, CONFIG.supportedImageExts);

      async function processImageToWebp(sourcePath) {
        try {
          const { dir, name } = path.parse(sourcePath);
          const outputPath = path.resolve(dir, `${name}.webp`);

          // Skip if WebP is newer than source
          if (fs.existsSync(outputPath)) {
            const sourceStats = fs.statSync(sourcePath);
            const outputStats = fs.statSync(outputPath);
            if (outputStats.mtimeMs >= sourceStats.mtimeMs) return;
          }

          const success = await limiter(() =>
            ImageProcessor.convertToWebp(sourcePath, outputPath),
          );

          if (success) {
            const relativeSource = normalizeSlashes(sourcePath).replace(
              normalizeSlashes(__dirname) + "/",
              "",
            );
            const relativeOutput = normalizeSlashes(outputPath).replace(
              normalizeSlashes(__dirname) + "/",
              "",
            );
            logSuccess("WebP(dev):", relativeSource, "→", relativeOutput);
          }
        } catch (error) {
          logError("WebP processing error:", sourcePath, error.message);
        }
      }

      // Process existing images
      function walkDirectory(directory) {
        try {
          for (const entry of fs.readdirSync(directory, {
            withFileTypes: true,
          })) {
            const fullPath = path.resolve(directory, entry.name);
            if (entry.isDirectory()) {
              walkDirectory(fullPath);
            } else if (isConvertibleImage(fullPath)) {
              processImageToWebp(fullPath);
            }
          }
        } catch (error) {
          logError("Directory walk failed:", directory, error.message);
        }
      }

      walkDirectory(CONFIG.imageDir);

      // Watch for new/changed images
      server.watcher.on("add", (filePath) => {
        if (isConvertibleImage(filePath)) processImageToWebp(filePath);
      });

      server.watcher.on("change", (filePath) => {
        if (isConvertibleImage(filePath)) processImageToWebp(filePath);
      });

      // Middleware for serving WebP when available
      server.middlewares.use((req, _res, next) => {
        if (!req.url) return next();

        const imageMatch = req.url.match(
          /^\/assets\/images\/(.+)\.(jpg|jpeg|png|bmp)$/i,
        );
        if (!imageMatch) return next();

        const webpPath = path.resolve(CONFIG.imageDir, imageMatch[1] + ".webp");
        if (fs.existsSync(webpPath)) {
          req.url = `/assets/images/${imageMatch[1]}.webp`;
        }

        next();
      });
    },
  };
}

function createWebpBuildPlugin() {
  return {
    name: "webp-build-processor",
    apply: "build",

    async buildStart() {
      if (!fs.existsSync(CONFIG.imageDir)) return;

      const conversionTasks = [];

      function collectImages(directory) {
        try {
          for (const entry of fs.readdirSync(directory, {
            withFileTypes: true,
          })) {
            const fullPath = path.resolve(directory, entry.name);

            if (entry.isDirectory()) {
              collectImages(fullPath);
            } else if (hasAnyExtension(entry.name, CONFIG.supportedImageExts)) {
              const baseName = entry.name.replace(/\.(jpg|jpeg|png|bmp)$/i, "");
              const webpPath = path.resolve(directory, `${baseName}.webp`);

              let needsConversion = true;
              if (fs.existsSync(webpPath)) {
                const sourceStats = fs.statSync(fullPath);
                const webpStats = fs.statSync(webpPath);
                needsConversion = webpStats.mtimeMs < sourceStats.mtimeMs;
              }

              if (needsConversion) {
                conversionTasks.push(
                  ImageProcessor.convertToWebp(fullPath, webpPath)
                    .then((success) => {
                      if (success) {
                        const relativeSource = normalizeSlashes(
                          fullPath,
                        ).replace(normalizeSlashes(__dirname) + "/", "");
                        const relativeOutput = normalizeSlashes(
                          webpPath,
                        ).replace(normalizeSlashes(__dirname) + "/", "");
                        logSuccess(
                          "build:webp:",
                          relativeSource,
                          "→",
                          relativeOutput,
                        );
                      }
                    })
                    .catch((error) =>
                      logError("build:webp error:", fullPath, error.message),
                    ),
                );
              }
            }
          }
        } catch (error) {
          logError("Image collection failed:", directory, error.message);
        }
      }

      collectImages(CONFIG.imageDir);

      if (conversionTasks.length > 0) {
        await Promise.allSettled(conversionTasks);
      }
    },

    generateBundle(_options, bundle) {
      try {
        // Collect available WebP files
        const availableWebpFiles = new Set(
          Object.values(bundle)
            .filter(
              (item) =>
                item.type === "asset" &&
                typeof item.fileName === "string" &&
                item.fileName.toLowerCase().endsWith(".webp"),
            )
            .map((item) => normalizeSlashes(item.fileName).toLowerCase()),
        );

        const getWebpAlternative = (imagePath) => {
          const imageMatch = imagePath.match(
            /^(.*\/assets\/images\/)([^\/]+)\.(jpg|jpeg|png|bmp)(?=(?:[?#][^"')\s]*)?)/i,
          );
          if (!imageMatch) return null;

          const webpCandidate = (
            imageMatch[1] +
            imageMatch[2] +
            ".webp"
          ).toLowerCase();
          return availableWebpFiles.has(webpCandidate)
            ? imageMatch[1] + imageMatch[2] + ".webp"
            : null;
        };

        // Update image references in HTML and CSS files
        const imageUrlPattern =
          /\/assets\/images\/[^"')\s]+\.(jpg|jpeg|png|bmp)(?=(?:[?#][^"')\s]*)?)/gi;

        for (const item of Object.values(bundle)) {
          if (item.type !== "asset") continue;

          const fileName = (item.fileName || "").toLowerCase();
          if (!fileName.endsWith(".html") && !fileName.endsWith(".css"))
            continue;

          const originalContent = item.source.toString();
          const updatedContent = originalContent.replace(
            imageUrlPattern,
            (match) => getWebpAlternative(match) || match,
          );

          if (updatedContent !== originalContent) {
            item.source = updatedContent;
            logSuccess("Updated image refs:", item.fileName);
          }
        }

        // Remove original images that have WebP alternatives
        const itemsToRemove = [];
        for (const [bundleKey, item] of Object.entries(bundle)) {
          if (item.type !== "asset") continue;

          const fileName = normalizeSlashes(item.fileName);
          const lowerFileName = fileName.toLowerCase();

          const matchingExtension = CONFIG.supportedImageExts.find((ext) =>
            lowerFileName.endsWith(ext),
          );

          if (matchingExtension) {
            const webpAlternative =
              fileName.slice(0, -matchingExtension.length) + ".webp";
            if (availableWebpFiles.has(webpAlternative.toLowerCase())) {
              itemsToRemove.push({
                key: bundleKey,
                original: fileName,
                webp: webpAlternative,
              });
            }
          }
        }

        // Remove redundant original images
        for (const { key, original, webp } of itemsToRemove) {
          delete bundle[key];
          logSuccess("Removed original:", original, "→ kept:", webp);
        }
      } catch (error) {
        logError("Bundle generation error:", error.message);
      }
    },
  };
}

// ---- Main Vite Configuration ------------------------------------------------
export default defineConfig({
  appType: "mpa",
  root: path.resolve(__dirname, "dev"),
  base: process.env.GH_PAGES ? "/Cars/" : "/",

  plugins: [
    // Pretty routes
    {
      name: "pretty-routes",
      apply: "serve",
      configureServer(server) {
        server.middlewares.use(createRouteMiddleware());
      },
    },

    // SCSS development compilation
    createScssDevPlugin(),

    // SCSS build compilation
    {
      name: "scss-build-compiler",
      apply: "build",
      async buildStart() {
        await ScssCompiler.compile(CONFIG.outputCss);
      },
    },

    // WebP processing for development
    createWebpDevPlugin(),

    // WebP processing for build
    createWebpBuildPlugin(),
  ],

  build: {
    assetsInlineLimit: 0,
    outDir: path.resolve(__dirname, "src"),
    emptyOutDir: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: {
        index: path.resolve(__dirname, "dev/pages/main.html"),
        ...CONFIG.routes.reduce((acc, route) => {
          acc[route] = path.resolve(__dirname, `dev/pages/${route}.html`);
          return acc;
        }, {}),
      },
      preserveEntrySignatures: false,
      output: {
        entryFileNames: "assets/js/[name].js",
        chunkFileNames: "assets/js/[name].js",
        assetFileNames: (assetInfo) => {
          const extension = assetInfo.name.split(".").pop().toLowerCase();

          const assetPaths = {
            css: "assets/styles/main[extname]",
            png: "assets/images/[name][extname]",
            jpg: "assets/images/[name][extname]",
            jpeg: "assets/images/[name][extname]",
            bmp: "assets/images/[name][extname]",
            webp: "assets/images/[name][extname]",
            gif: "assets/images/[name][extname]",
            svg: "assets/images/[name][extname]",
            woff: "assets/fonts/[name][extname]",
            woff2: "assets/fonts/[name][extname]",
            ttf: "assets/fonts/[name][extname]",
            otf: "assets/fonts/[name][extname]",
            eot: "assets/fonts/[name][extname]",
            mp4: "assets/media/[name][extname]",
            webm: "assets/media/[name][extname]",
            ogg: "assets/media/[name][extname]",
            mp3: "assets/media/[name][extname]",
            wav: "assets/media/[name][extname]",
            ico: "assets/[name][extname]",
            xml: "assets/[name][extname]",
            txt: "assets/[name][extname]",
            json: "assets/[name][extname]",
            map: "assets/[name][extname]",
          };

          return assetPaths[extension] || "assets/other/[name][extname]";
        },
      },
    },
  },

  resolve: {
    alias: CONFIG.aliases,
  },

  css: {
    preprocessorOptions: {
      scss: {
        includePaths: [path.resolve(__dirname, "dev/components")],
      },
    },
  },

  server: {
    host: true,
    port: 5500,
    https: false,
    strictPort: true,
    open: "/pages/main.html",
    fs: { allow: [path.resolve(__dirname, "dev")] },
  },

  hmr: { clientPort: 5500 },
});
