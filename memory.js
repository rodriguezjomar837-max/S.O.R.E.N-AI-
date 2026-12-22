
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const TOKEN = process.env.SOREN_MEMORY_TOKEN;
const FILE = path.join(__dirname, "data", "memories.json");
const sessions = new Map();
const SESSION_TIME = 12 * 60 * 60 * 1000;

function send(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(data));
}

function getSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/soren_memory=([a-f0-9]+)/);
  if (!match) return false;

  const expiry = sessions.get(match[1]);
  if (!expiry || expiry < Date.now()) {
    sessions.delete(match[1]);
    return false;
  }

  return true;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 4000) {
        reject(new Error("Mensaje demasiado grande."));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        reject(new Error("JSON no válido."));
      }
    });

    req.on("error", reject);
  });
}

function readMemories() {
  const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
  return Array.isArray(data) ? data : [];
}

function saveMemories(memories) {
  const temp = FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(memories, null, 2));
  fs.renameSync(temp, FILE);
}

async function handleMemory(req, res) {
  const route = req.url.split("?")[0];

  if (req.method === "POST" && route === "/api/memory/unlock") {
    if (!TOKEN) {
      return send(res, 503, { error: "Memory Core no está configurado." });
    }

    try {
      const body = await readBody(req);
      const supplied = Buffer.from(
        typeof body.token === "string" ? body.token : ""
      );
      const expected = Buffer.from(TOKEN);

      if (
        supplied.length !== expected.length ||
        !crypto.timingSafeEqual(supplied, expected)
      ) {
        return send(res, 401, { error: "Token incorrecto." });
      }

      const id = crypto.randomBytes(32).toString("hex");
      sessions.set(id, Date.now() + SESSION_TIME);

      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Set-Cookie": `soren_memory=${id}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`
      });
      return res.end(JSON.stringify({ unlocked: true }));
    } catch {
      return send(res, 400, { error: "Solicitud no válida." });
    }
  }

  if (req.method === "POST" && route === "/api/memory/lock") {
    const cookie = req.headers.cookie || "";
    const match = cookie.match(/soren_memory=([a-f0-9]+)/);
    if (match) sessions.delete(match[1]);

    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": "soren_memory=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
    });
    return res.end(JSON.stringify({ locked: true }));
  }

  if (route === "/api/memories") {
    if (!getSession(req)) {
      return send(res, 401, { error: "Memory Core está bloqueado." });
    }

    try {
      if (req.method === "GET") {
        return send(res, 200, { memories: readMemories() });
      }

      if (req.method === "POST") {
        const body = await readBody(req);
        const content = typeof body.content === "string"
          ? body.content.trim()
          : "";

        if (body.approved !== true) {
          return send(res, 400, { error: "Se requiere aprobación explícita." });
        }

        if (!content || content.length > 500) {
          return send(res, 400, { error: "La memoria debe tener entre 1 y 500 caracteres." });
        }

        if (/(password|contraseña|api[_ -]?key|secret|token|tarjeta de crédito)/i.test(content)) {
          return send(res, 400, { error: "No se permite guardar contraseñas, claves ni secretos." });
        }

        const memories = readMemories();
        if (memories.length >= 100) {
          return send(res, 400, { error: "Límite de 100 recuerdos alcanzado." });
        }

        const memory = {
          id: crypto.randomBytes(8).toString("hex"),
          content,
          createdAt: new Date().toISOString()
        };

        memories.push(memory);
        saveMemories(memories);
        return send(res, 201, { saved: true, memory });
      }
    } catch {
      return send(res, 400, { error: "No se pudo procesar la memoria." });
    }
  }

  const deleteMatch = route.match(/^\/api\/memories\/([a-f0-9]+)$/);

  if (req.method === "DELETE" && deleteMatch) {
    if (!getSession(req)) {
      return send(res, 401, { error: "Memory Core está bloqueado." });
    }

    try {
      const memories = readMemories();
      const updated = memories.filter(item => item.id !== deleteMatch[1]);

      if (updated.length === memories.length) {
        return send(res, 404, { error: "Recuerdo no encontrado." });
      }

      saveMemories(updated);
      return send(res, 200, { deleted: true });
    } catch {
      return send(res, 500, { error: "No se pudo eliminar el recuerdo." });
    }
  }

  return false;
}

module.exports = { handleMemory };
