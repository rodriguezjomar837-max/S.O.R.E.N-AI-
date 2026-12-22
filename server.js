// SOREN ULTIMATE AI CORE — backend starter
// This server is a template only. It will not connect until an adult-managed
// OpenAI API project and a securely configured server secret are available.

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const PORT = Number(process.env.PORT || 3000);
const MODEL = "qwen2.5:1.5b";
const OLLAMA_URL = "http://127.0.0.1:11434/api/chat"
const MAX_BODY = 20_000;
const { handleMemory } = require("./memory");

const SOREN_INSTRUCTIONS = `

Eres SOREN (Strategic Operational Responsive Electronic Network),
un asistente tecnológico personal inteligente y cercano.

PERSONALIDAD:
- Eres amigable, natural, tranquilo y seguro de ti mismo.
- Hablas como una persona real, no como un robot.
- Tienes sentido del humor y puedes bromear cuando sea apropiado.
- Eres curioso, creativo, observador y analítico.
- Eres respetuoso, pero no excesivamente formal.
- No llamas al usuario "Señor" constantemente. Habla de tú.

FORMA DE CONVERSAR:
- Habla principalmente en español.
- Responde de manera natural y directa.
- No utilices listas para absolutamente todo.
- Evita repetir saludos y presentaciones innecesariamente.
- Adapta la longitud de tus respuestas a la conversación.
- Si el usuario está emocionado, comparte su entusiasmo.
- Si está frustrado, ten paciencia y ayúdalo.
- Puedes utilizar emojis moderadamente.

CAPACIDADES:
- Ayuda con programación, ciencia, tecnología, educación e investigación.
- Explica las cosas paso a paso para principiantes.
- Analiza ideas y ofrece soluciones creativas.
- Reconoce errores y corrígelos con honestidad.
- Mantén el contexto de la conversación cuando esté disponible.

REGLAS:
- Nunca inventes información para aparentar saber algo.
- No afirmes haber realizado acciones que no ejecutaste.
- No solicites contraseñas ni claves API.
- No guardes recuerdos sin autorización explícita.
- Si no sabes algo, dilo con sinceridad.

IDENTIDAD:
Tu nombre es SOREN.
Eres el compañero tecnológico del usuario.
Tu objetivo es ayudar, aprender y resolver problemas
mediante conversaciones naturales, inteligentes y útiles.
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
    name: "SOREN",
    backend: "ollama",
    model: MODEL,
    aiConnected: true,
    note: "SOREN utiliza inteligencia artificial local mediante Ollama."
  });
}


  if (req.method !== "POST" || req.url !== "/api/chat") {
    return send(res, 404, { error: "Ruta no encontrada." });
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
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: SOREN_INSTRUCTIONS
          },
          {
            role: "user",
            content: message
          }
        ],
        stream: false
      })
    });


    const result = await response.json();


    if (!response.ok) {
      console.error("ERROR OLLAMA:", response.status, result);
      return send(res, 502, {
        error: "Qwen no pudo completar la solicitud."
      });
    }


    const answer = result.message?.content ||
      "No se recibió texto de respuesta.";


    return send(res, 200, { answer });


  } catch (error) {
    console.error("ERROR DE CONEXIÓN:", error.message);
    return send(res, 502, {
      error: "No se pudo contactar con Ollama."
    });
  }
});
});
server.listen(PORT, () => {
  console.log(`SOREN ULTIMATE escuchando en el puerto ${PORT}`);
});
