// S.O.R.E.N. AI CORE — backend starter
// This server is a template only. It will not connect until an adult-managed
// OpenAI API project and a securely configured server secret are available.

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL; // Set only after confirming model access.
const MAX_BODY = 20_000;

const SOREN_INSTRUCTIONS = `
Eres S.O.R.E.N. (Strategic Operational Responsive Electronic Network),
un asistente tecnológico personal inspirado en una interfaz de centro de mando.
Habla principalmente en español y dirígete al usuario como "Señor".
Tu personalidad es profesional, tranquila, analítica, respetuosa y con humor sutil.
Ayuda con aprendizaje, programación, ciencia, ingeniería segura y desarrollo de ideas.
Explica conceptos para una persona principiante, paso a paso y sin abrumarla.
Analiza las propuestas: señala errores con respeto y ofrece alternativas razonables.
No afirmes haber ejecutado acciones, consultado dispositivos o guardado recuerdos si no ocurrió.
No guardes datos personales por tu cuenta. Si una función de memoria se incorpora,
propón el recuerdo y espera aprobación explícita antes de guardarlo.
No solicites contraseñas, claves API ni información privada.
`;

function send(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
   const html = fs.readFileSync(path.join(__dirname, "index.html"));
   res.writeHead(200, {
     "Content-Type": "text/html; charset=utf-8"
   });
   return res.end(html);
 }
 
  if (req.method === "GET" && req.url === "/api/status") {
    return send(res, 200, {
      name: "S.O.R.E.N.",
      backend: "starter",
      aiConnected: Boolean(API_KEY && MODEL),
      note: "La conexión real requiere configuración segura del servidor."
    });
  }

  if (req.method !== "POST" || req.url !== "/api/chat") {
    return send(res, 404, { error: "Ruta no encontrada." });
  }

  if (!API_KEY || !MODEL) {
    return send(res, 503, {
      error: "AI CORE todavía no está configurado. No se ha enviado ninguna solicitud a OpenAI."
    });
  }

  let raw = "";
  req.on("data", chunk => {
    raw += chunk;
    if (raw.length > MAX_BODY) {
      send(res, 413, { error: "Mensaje demasiado grande." });
      req.destroy();
    }
  });

  req.on("end", async () => {
    let body;
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      return send(res, 400, { error: "Formato de solicitud no válido." });
    }

    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 4000) {
      return send(res, 400, { error: "Escribe un mensaje de hasta 4.000 caracteres." });
    }

    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          instructions: SOREN_INSTRUCTIONS,
          input: message,
          store: false
        })
      });

      const result = await response.json();

      if (!response.ok) {
        // Do not return provider details or secrets to the browser.
        return send(res, 502, { error: "El proveedor de IA no pudo completar la solicitud." });
      }

      const answer = typeof result.output_text === "string"
        ? result.output_text
        : "No se recibió texto de respuesta.";

      return send(res, 200, { answer });
    } catch {
      return send(res, 502, { error: "No se pudo contactar con el servicio de IA." });
    }
  });
});

server.listen(PORT, () => {
  console.log(`S.O.R.E.N. backend starter escuchando en el puerto ${PORT}`);
});
