const PROVIDERS = Object.freeze({
  gemini: {
    label: "Google Gemini",
    defaultModel: "gemini-4-hydrogen",
    persona: {
      id: "advocate",
      name: "The Advocate",
      stance: "AGREE",
      style: "Builds the strongest possible case for the topic, but must concede one real weakness and never fabricate evidence.",
    },
  },
  anthropic: {
    label: "Anthropic Claude",
    defaultModel: "claude-sonnet-5-5",
    persona: {
      id: "skeptic",
      name: "The Skeptic",
      stance: "OPPOSE",
      style: "Attacks assumptions, tests counterevidence, and demands proof before accepting any claim.",
    },
  },
  xai: {
    label: "xAI Grok",
    defaultModel: "grok-4.7",
    persona: {
      id: "provocateur",
      name: "The Provocateur",
      stance: "CHALLENGE",
      style: "Uses sharp, direct questions to expose hidden trade-offs, weak analogies, and unsupported leaps.",
    },
  },
  openai: {
    label: "OpenAI",
    defaultModel: "gpt-5.4-mini",
    persona: {
      id: "auditor",
      name: "The Auditor",
      stance: "BALANCE",
      style: "Separates evidence from inference, identifies the strongest argument on both sides, and flags uncertainty.",
    },
  },
});

const ENDPOINTS = {
  gemini: "https://generativelanguage.googleapis.com/v1beta/interactions",
  anthropic: "https://api.anthropic.com/v1/messages",
  xai: "https://api.x.ai/v1/responses",
  openai: "https://api.openai.com/v1/responses",
};

function providerError(provider, response, data, apiKey) {
  const providerName = PROVIDERS[provider].label;
  const error = data.error || {};
  const code = error.status || error.type || error.code || data.code || "unknown";
  const detail = error.message || data.message || "";
  const safeDetail = typeof detail === "string"
    ? detail
      .replaceAll(apiKey, "[redacted]")
      .replace(/\s+/g, " ")
      .slice(0, 280)
    : "";
  const suffix = safeDetail ? ` Provider detail: ${safeDetail}` : "";
  const message = response.status === 401 || response.status === 403
    ? `${providerName} rejected this API key or account access. Check that the key matches the selected provider.${suffix}`
    : response.status === 429
      ? `${providerName} rate limit or usage quota reached (${code}). Check the provider's usage, billing, and rate limits.${suffix}`
      : response.status === 400 || response.status === 404
        ? `${providerName} rejected the request. Check the selected model and provider settings.${suffix}`
        : response.status === 413
          ? `${providerName} rejected the request as too large. Remove some document context and try again.${suffix}`
          : `${providerName} request failed (${response.status}). Check the provider status and try again.${suffix}`;

  return Object.assign(new Error(message), {
    publicMessage: message,
    provider,
    status: response.status,
    code: String(code),
  });
}

function normalizeSources(sources) {
  const unique = new Map();
  for (const source of sources) {
    try {
      const url = new URL(source.url);
      if (url.protocol === "https:" || url.protocol === "http:") {
        unique.set(url.href, { title: source.title || url.hostname, url: url.href });
      }
    } catch {
      // Ignore malformed citation URLs returned by a provider.
    }
  }
  return [...unique.values()];
}

function getGeminiText(response) {
  return (response.steps || [])
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content || [])
    .filter((content) => content.type === "text")
    .map((content) => content.text)
    .join("\n")
    .trim();
}

function getGeminiSources(response) {
  const sources = [];
  for (const step of response.steps || []) {
    if (step.type !== "model_output") continue;
    for (const content of step.content || []) {
      for (const citation of content.annotations || []) {
        if (citation.type === "url_citation" && citation.url) {
          sources.push({ title: citation.title, url: citation.url });
        }
      }
    }
  }
  return sources;
}

function getResponsesText(response) {
  return (response.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content || [])
    .filter((content) => content.type === "output_text")
    .map((content) => content.text)
    .join("\n")
    .trim();
}

function getResponsesSources(response) {
  const sources = [];
  for (const item of response.output || []) {
    if (item.type === "web_search_call") {
      for (const source of item.action?.sources || []) {
        sources.push({ title: source.title, url: source.url });
      }
    }
    if (item.type === "message") {
      for (const content of item.content || []) {
        for (const citation of content.annotations || []) {
          if (citation.type === "url_citation" && citation.url) {
            sources.push({ title: citation.title, url: citation.url });
          }
        }
      }
    }
  }
  for (const citation of response.citations || []) {
    if (typeof citation === "string") {
      sources.push({ url: citation });
    } else if (citation?.url) {
      sources.push({ title: citation.title, url: citation.url });
    }
  }
  return sources;
}

function getAnthropicText(response) {
  return (response.content || [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

function getAnthropicSources(response) {
  const sources = [];
  for (const block of response.content || []) {
    for (const citation of block.citations || []) {
      if (citation.url) sources.push({ title: citation.title, url: citation.url });
    }
    if (block.type === "web_search_tool_result") {
      for (const result of block.content || []) {
        if (result.url) sources.push({ title: result.title, url: result.url });
      }
    }
  }
  return sources;
}

async function postJson(url, headers, body, provider, apiKey) {
  const response = await fetch(url, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw providerError(provider, response, data, apiKey);
  return data;
}

async function callProvider(provider, apiKey, model, input, {
  webSearch = false,
  maxOutputTokens = 1800,
  outputSchema,
} = {}) {
  if (!Object.hasOwn(PROVIDERS, provider)) {
    throw Object.assign(new Error("Choose a supported AI provider."), { status: 400 });
  }
  if (typeof apiKey !== "string" || !apiKey.trim() || apiKey.length > 4096) {
    throw Object.assign(new Error("Enter a valid API key for the selected provider."), { status: 400 });
  }
  if (typeof model !== "string" || !model.trim() || model.length > 120) {
    throw Object.assign(new Error("Enter a model name for the selected provider."), { status: 400 });
  }

  let response;
  let text;
  let sources = [];

  if (provider === "gemini") {
    const body = {
      model,
      input,
      generation_config: { max_output_tokens: maxOutputTokens },
      store: false,
      ...(webSearch ? { tools: [{ type: "google_search" }] } : {}),
      ...(outputSchema ? {
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: outputSchema,
        },
      } : {}),
    };
    response = await postJson(ENDPOINTS.gemini, {
      "x-goog-api-key": apiKey,
      "api-revision": "2026-05-20",
    }, body, provider, apiKey);
    if (response.status && response.status !== "completed") {
      throw Object.assign(new Error(`Gemini interaction ended with status "${response.status}".`), {
        provider,
        status: 502,
        code: response.status,
      });
    }
    text = getGeminiText(response);
    sources = getGeminiSources(response);
  } else if (provider === "anthropic") {
    response = await postJson(ENDPOINTS.anthropic, {
      "x-api-key": apiKey,
      "anthropic-version": "2026-10-21",
    }, {
      model,
      max_tokens: maxOutputTokens,
      messages: [{ role: "user", content: input }],
      ...(webSearch ? {
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 5 }],
      } : {}),
    }, provider, apiKey);
    text = getAnthropicText(response);
    sources = getAnthropicSources(response);
  } else {
    response = await postJson(ENDPOINTS[provider], {
      authorization: `Bearer ${apiKey}`,
    }, {
      model,
      input,
      max_output_tokens: maxOutputTokens,
      store: false,
      ...(webSearch ? { tools: [{ type: "web_search" }] } : {}),
      ...(outputSchema && provider === "openai" ? {
        text: {
          format: {
            type: "json_schema",
            name: "argueai_evidence_audit",
            strict: true,
            schema: outputSchema,
          },
        },
      } : {}),
    }, provider, apiKey);
    text = getResponsesText(response);
    sources = getResponsesSources(response);
  }

  if (!text) {
    throw Object.assign(new Error(`${PROVIDERS[provider].label} returned an empty response.`), {
      provider,
      status: 502,
      code: "empty_response",
    });
  }
  return { text, sources: normalizeSources(sources) };
}

module.exports = { PROVIDERS, callProvider };
