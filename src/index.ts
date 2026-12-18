export interface Env {
  HEVY_CLIENT_ID: string;
  HEVY_CLIENT_SECRET: string;
  HEVY_REDIRECT_URI: string;
  HEVY_WEBHOOK_SECRET: string;
}

const html = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex,nofollow" />
    <title>CoachLink for Hevy</title>
    <style>
      :root { color-scheme: dark; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #101713; color: #edf4ee; }
      main { width: min(100%, 560px); padding: 40px; border: 1px solid #34483b; border-radius: 20px; background: #18231c; }
      .mark { display: inline-grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: #b7d5a8; color: #142018; font-weight: 800; }
      h1 { margin: 24px 0 10px; font-size: clamp(2rem, 7vw, 3rem); letter-spacing: -0.05em; }
      p { color: #b7c8bb; line-height: 1.65; }
      small { display: block; margin-top: 28px; color: #829688; }
    </style>
  </head>
  <body>
    <main>
      <span class="mark" aria-hidden="true">CL</span>
      <h1>CoachLink for Hevy</h1>
      <p>Em construção. Estamos preparando uma experiência para conectar coaches e atletas usando o Hevy.</p>
      <small>Infraestrutura inicial ativa.</small>
    </main>
  </body>
</html>`;

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(request: Request, _env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        },
      });
    }

    if (request.method === "GET" && url.pathname === "/oauth/callback") {
      // Placeholder only: implement state validation and code exchange before production OAuth use.
      return json({
        service: "CoachLink for Hevy",
        route: "oauth-callback",
        status: "not_implemented",
        message: "OAuth callback placeholder. Authorization is not processed yet.",
      });
    }

    if (request.method === "POST" && url.pathname === "/hevy-webhook") {
      // Placeholder only: implement signature/secret verification before processing real events.
      return json({
        service: "CoachLink for Hevy",
        route: "hevy-webhook",
        status: "not_implemented",
        message: "Webhook endpoint placeholder. Event was not processed.",
      });
    }

    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<Env>;
