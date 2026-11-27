export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method not allowed." }), {
          status: 405,
          headers: { "Content-Type": "application/json" }
        });
      }

      try {
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return new Response(
            JSON.stringify({ error: "Missing GEMINI_API_KEY in Cloudflare settings." }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }

        const { ideaPrompt, priceOrAudience, toneStyle, whatsappNumber } = await request.json();
        if (!ideaPrompt) {
          return new Response(
            JSON.stringify({ error: "Please enter what you want LaunchPad AI to generate." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        const prompt = `You are LaunchPad AI, an instant generator for creators, vendors, and builders.
Prompt / Idea: ${ideaPrompt}
Price / Audience / Extra Info: ${priceOrAudience || "General audience, ready to launch"}
Tone / Style: ${toneStyle || "Bold, clear, and engaging"}

Return ONLY valid JSON with these exact keys:
{
  "headline": "A strong main headline or launch hook",
  "overview": "A clear 2-sentence product or page summary",
  "socialCaption": "A ready-to-post caption with emojis",
  "videoScript": "A short 15-second video script with Hook, Body, and Call to Action"
}`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.8
              }
            })
          }
        );

        const geminiData = await geminiRes.json();
        if (!geminiRes.ok) {
          return new Response(
            JSON.stringify({ error: geminiData?.error?.message || "Gemini API error." }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }

        const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const parsed = JSON.parse(rawText);

        const digits = (whatsappNumber || "").replace(/\D/g, "");
        const shareMsg = encodeURIComponent(`Check out LaunchPad AI: ${ideaPrompt}`);
        const whatsappLink = digits
          ? `https://wa.me/${digits}?text=${shareMsg}`
          : `https://wa.me/?text=${shareMsg}`;

        return new Response(JSON.stringify({ ...parsed, whatsappLink }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message || "Server error." }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
