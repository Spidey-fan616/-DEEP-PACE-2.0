
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const json = (data, status = 200) =>
      Response.json(data, {
        status,
        headers: { "Cache-Control": "no-store" }
      });

    if (url.pathname === "/api/health") {
      return json({
        name: "DEEP PACE 2.0",
        status: "online",
        aiConfigured: Boolean(env.AI),
        codingStudio: true
      });
    }

    if (request.method === "POST" && url.pathname === "/api/code") {
      try {
        if (!env.AI) {
          return json({ error: "AI is not configured." }, 503);
        }

        const body = await request.json();
        const { mode, prompt, language, targetLanguage, code } = body;

        const modes = {
          generate: "Generate working, well-formatted code for the user's request.",
          explain: "Explain the supplied code step by step in simple language.",
          debug: "Find errors in the supplied code, explain them and provide corrected code.",
          convert: "Convert the supplied code into the requested target programming language.",
          learn: "Teach the requested programming topic with a beginner-friendly lesson, examples and a short practice exercise."
        };

        if (!modes[mode]) {
          return json({ error: "Invalid coding tool." }, 400);
        }

        const input = [
          "Tool: " + mode,
          "Programming language: " + (language || "Not specified"),
          "Target language: " + (targetLanguage || "Not specified"),
          "User request: " + (prompt || "No extra instructions"),
          "Code:\n" + (code || "No code supplied")
        ].join("\n\n");

        if (input.length > 12000) {
          return json({ error: "Please keep your request and code shorter." }, 400);
        }

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct-fast",
          {
            messages: [
              {
                role: "system",
                content:
                  "You are DEEP PACE 2.0 Coding Studio, an expert programming tutor and coding assistant. " +
                  modes[mode] +
                  " Use simple explanations, correct code, clear headings and code blocks. " +
                  "Never claim code was tested or executed unless it actually was. " +
                  "If the request is unclear, explain your assumptions."
              },
              { role: "user", content: input }
            ]
          }
        );

        if (!result || typeof result.response !== "string") {
          return json({ error: "The AI returned an empty response." }, 502);
        }

        return json({
          success: true,
          mode,
          result: result.response
        });

      } catch (error) {
        console.error("CODING STUDIO ERROR:", error);
        return json({ error: "Coding Studio request failed. Please try again." }, 500);
      }
    }

    if (
      url.pathname === "/api/generate-image" &&
      request.method === "POST"
    ) {
      try {
        if (!env.AI) {
          return json({ error: "AI binding is not configured." }, 503);
        }

        const body = await request.json();
        const prompt = body.prompt;

        if (
          typeof prompt !== "string" ||
          prompt.trim().length === 0 ||
          prompt.length > 2048
        ) {
          return json({ error: "Enter a valid image description under 2048 characters." }, 400);
        }

        const result = await env.AI.run(
          "@cf/black-forest-labs/flux-1-schnell",
          {
            prompt: prompt.trim(),
            steps: 4
          }
        );

        if (!result || typeof result.image !== "string") {
          return json({ error: "The image model returned no image." }, 502);
        }

        return json({
          success: true,
          image: "data:image/jpeg;base64," + result.image
        });

      } catch (error) {
        console.error("IMAGE GENERATION ERROR:", error);
        return json({ error: "Image generation failed." }, 500);
      }
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.AI) {
          return json({ error: "AI binding is not configured." }, 503);
        }

        const body = await request.json();

        if (!Array.isArray(body.messages)) {
          return json({ error: "Invalid messages." }, 400);
        }

        const messages = body.messages
          .slice(-10)
          .filter(m =>
            m &&
            ["user", "assistant"].includes(m.role) &&
            typeof m.content === "string"
          );

        if (
          !messages.length ||
          messages[messages.length - 1].role !== "user"
        ) {
          return json({ error: "Please send a valid message." }, 400);
        }

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct-fast",
          {
            messages: [
              {
                role: "system",
                content:
                  "You are DEEP PACE 2.0. Think Deeper. Move Faster. " +
                  "Help with education, mathematics, science, coding, writing and general knowledge. " +
                  "Explain difficult topics step by step. Use simple language when appropriate. " +
                  "Be honest when uncertain. Never invent facts or sources."
              },
              ...messages
            ]
          }
        );

        if (!result || typeof result.response !== "string") {
          return json({ error: "Empty AI response." }, 502);
        }

        return json({
          name: "DEEP PACE 2.0",
          reply: result.response
        });

      } catch (error) {
        console.error("AI ERROR:", error);
        return json({ error: "AI request failed." }, 500);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "API endpoint not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};

