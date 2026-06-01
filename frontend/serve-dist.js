import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const HOST = "127.0.0.1";
const PORT = 5173;
const DIST_DIR = join(process.cwd(), "dist");
const INDEX_PATH = join(DIST_DIR, "index.html");

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function getFilePath(urlPath) {
  const decodedPath = decodeURIComponent(urlPath.split("?")[0]);
  const requestedPath = decodedPath === "/" ? "/index.html" : decodedPath;
  const sanitizedPath = normalize(requestedPath).replace(/^(\.\.(\/|\\|$))+/, "");
  return join(DIST_DIR, sanitizedPath);
}

function sendFile(res, filePath) {
  const extension = extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
    "Cache-Control": extension === ".html" ? "no-cache" : "public, max-age=31536000, immutable"
  });
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    const filePath = getFilePath(req.url || "/");
    const fileStats = existsSync(filePath) ? await stat(filePath) : null;

    if (fileStats?.isFile()) {
      sendFile(res, filePath);
      return;
    }

    sendFile(res, INDEX_PATH);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`Failed to serve app: ${error.message}`);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Hero Stationary frontend available at http://${HOST}:${PORT}/`);
});
