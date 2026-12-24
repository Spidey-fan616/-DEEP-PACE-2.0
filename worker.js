
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const json = (data, status = 200) =>
      Response.json(data, {
        status,
        headers: { "Cache-Control": "no-store" }
      });

    // Health check
    if (url.pathname === "/api/health") {
      return json({
        name: "DEEP PACE 2.0",
        status: "online",
        aiConfigured: Boolean(env.AI)
      });
    }

    // AI IMAGE GENERATION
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
          prompt.trim().length === 0
        ) {
          return json({ error: "Please describe the image." }, 400);
        }

        if (prompt.length > 2048) {
          return json({
            error: "Your description is too long. Keep it under 2048 characters."
          }, 400);
        }

        const result = await env.AI.run(
          "@cf/black-forest-labs/flux-1-schnell",
          {
            prompt: prompt.trim(),
            steps: 4
          }
        );

        if (!result || typeof result.image !== "string") {
          return json({
            error: "The image model returned no image."
          }, 502);
        }

        return json({
          name: "DEEP PACE 2.0",
          success: true,
          image: "data:image/jpeg;base64," + result.image
        });

      } catch (error) {
        console.error("IMAGE GENERATION ERROR:", error);

        return json({
          error: "Image generation failed. Please try again."
        }, 500);
      }
    }

    // AI TEXT CHAT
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
          return json({
            error: "Please send a valid message."
          }, 400);
        }

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct-fast",
          {
            messages: [
              {
                role: "system",
                content: `
You are DEEP PACE 2.0.

Tagline: Think Deeper. Move Faster.

You are a helpful AI assistant specializing in:
- General knowledge
- Education
- Mathematics and science
- Coding
- Writing and creativity

Explain difficult topics step by step.
Use simple language when appropriate.
Be honest when uncertain.
Never invent facts or sources.
`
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

        return json({
          error: "AI request failed."
        }, 500);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "API endpoint not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
