import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import http from "node:http";

// Embedded at build time rather than read from disk: Workers have no
// filesystem, and the same generated contract is served by every runtime.
import { OPENAPI_YAML } from "./openapi.generated.js";

function apiError(code, status, message, details = undefined) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  error.details = details;
  return error;
}

function secretMatches(provided, expected) {
  const digest = (value) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(provided), digest(expected));
}

function errorResponse(error) {
  const known = {
    PAYMENT_REPLAY: 409,
    RISK_LIMIT: 409,
    POLICY_AUTHORIZATION_INVALID: 403,
    POLICY_REJECTED: 403,
    NO_LIQUIDITY: 409,
    INSUFFICIENT_LIQUIDITY: 409,
    EXECUTION_UNAVAILABLE: 503,
    EXECUTION_REJECTED: 409,
    QUOTE_EXPIRED: 409,
    NOT_FOUND: 404,
    AUTH_REQUIRED: 401,
    OPERATOR_AUTH_REQUIRED: 401,
    VALIDATION_ERROR: 400,
    RESERVE_REPLAY: 409,
    INVALID_STATE: 409,
    INSTRUMENT_DISABLED: 409,
    INSTRUMENT_HAS_SUPPLY: 409,
    INSUFFICIENT_SETTLED_RESERVE: 409,
    INSUFFICIENT_SUPPLY: 409,
    COVERAGE_LIMIT: 409,
    ORACLE_STALE: 409,
  };
  let code = error?.code ?? "INTERNAL_ERROR";
  let status = error?.status ?? known[code] ?? 500;
  let message = error?.message ?? "request failed";

  if (!error?.code) {
    if (/not found/i.test(message)) {
      code = "NOT_FOUND";
      status = 404;
    } else if (/expired/i.test(message)) {
      code = "QUOTE_EXPIRED";
      status = 409;
    } else if (
      /insufficient eligible liquidity|insufficient executable liquidity/i.test(
        message,
      )
    ) {
      code = "INSUFFICIENT_LIQUIDITY";
      status = 409;
    } else if (/required|invalid|must|mismatch|cannot/i.test(message)) {
      code = "VALIDATION_ERROR";
      status = 400;
    } else {
      code = "INTERNAL_ERROR";
      status = 500;
      message = "internal server error";
    }
  } else if (status >= 500 && !known[code]) {
    message = "internal server error";
  }

  return {
    status,
    body: {
      error: {
        code,
        message,
        ...(status < 500 && error?.details ? { details: error.details } : {}),
      },
    },
  };
}

async function readJson(req, maxBytes = 1_000_000) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes)
      throw apiError("VALIDATION_ERROR", 413, "request body too large");
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw apiError("VALIDATION_ERROR", 400, "invalid JSON");
  }
}

function send(res, status, body) {
  const payload = JSON.stringify(body, (_key, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendText(
  res,
  status,
  body,
  contentType = "text/plain; charset=utf-8",
) {
  res.writeHead(status, {
    "content-type": contentType,
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function decodePathPart(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    throw apiError("VALIDATION_ERROR", 400, "the path is not valid");
  }
}

function match(pathname, pattern) {
  const names = [];
  const expression = pattern
    .split("/")
    .map((part) => {
      if (part.startsWith(":")) {
        names.push(part.slice(1));
        return "([^/]+)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  const result = pathname.match(new RegExp(`^${expression}$`));
  if (!result) return null;
  return Object.fromEntries(
    names.map((name, index) => [name, decodePathPart(result[index + 1])]),
  );
}

function isOperatorOperation(method, path) {
  if (method !== "POST") return false;
  if (path === "/v2/fx/fiat/attestations") return true;
  if (/^\/v2\/fx\/fiat\/intents\/[^/]+\/settle$/.test(path)) return true;
  return /^\/v2\/fx\/ops\/quotes\/[^/]+\/(confirmed|failed)$/.test(path);
}

function validatedOrigins(origins) {
  if (
    !Array.isArray(origins) ||
    origins.some((origin) => typeof origin !== "string")
  ) {
    throw new TypeError("corsOrigins must be an array of strings");
  }
  return origins.map((origin) => {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new TypeError(`invalid CORS origin: ${origin}`);
    }
    if (
      !["http:", "https:"].includes(parsed.protocol) ||
      parsed.origin !== origin ||
      parsed.username ||
      parsed.password
    ) {
      throw new TypeError(
        `CORS origin must be an exact HTTP(S) origin: ${origin}`,
      );
    }
    return origin;
  });
}

export function createFxNodeServer({
  market,
  quotes,
  fiat,
  inspector = null,
  trades = null,
  scenario = null,
  monetary = null,
  executionAdapter = null,
  apiKey,
  operatorApiKey = apiKey,
  publicDepth = false,
  corsOrigins = [],
  sourceCommit = "development",
  now = () => Date.now(),
} = {}) {
  if (!market) throw new TypeError("market service required");
  if (!quotes) throw new TypeError("quote coordinator required");
  if (!fiat) throw new TypeError("fiat settlement store required");
  if (inspector !== null && typeof inspector.status !== "function") {
    throw new TypeError("inspector must expose status()");
  }
  if (trades !== null && typeof trades.previewExactInput !== "function") {
    throw new TypeError("trades must expose previewExactInput()");
  }
  if (scenario !== null && typeof scenario.apply !== "function") {
    throw new TypeError("scenario must expose apply()");
  }
  if (
    monetary !== null &&
    (typeof monetary.health !== "function" ||
      typeof monetary.previewRemittance !== "function" ||
      typeof monetary.createReserveDeposit !== "function")
  ) {
    throw new TypeError(
      "monetary must expose the reference monetary engine contract",
    );
  }
  if (typeof apiKey !== "string" || apiKey.length < 8)
    throw new TypeError("apiKey of at least 8 characters required");
  if (typeof operatorApiKey !== "string" || operatorApiKey.length < 8)
    throw new TypeError("operatorApiKey of at least 8 characters required");
  if (typeof sourceCommit !== "string" || !sourceCommit)
    throw new TypeError("sourceCommit must be a non-empty string");

  const allowedOrigins = new Set(validatedOrigins(corsOrigins));

  function applyCors(req, res) {
    const origin = req.headers.origin;
    if (!origin || !allowedOrigins.has(origin)) return false;
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("vary", "origin");
    res.setHeader(
      "access-control-allow-headers",
      "authorization, content-type",
    );
    res.setHeader("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("access-control-max-age", "600");
    return true;
  }

  function authenticateWith(req, secret, code, message) {
    const authorization = req.headers.authorization;
    if (
      typeof authorization !== "string" ||
      !secretMatches(authorization, `Bearer ${secret}`)
    ) {
      throw apiError(code, 401, message);
    }
  }

  const authenticate = (req) =>
    authenticateWith(req, apiKey, "AUTH_REQUIRED", "valid API key required");
  const authenticateOperator = (req) =>
    authenticateWith(
      req,
      operatorApiKey,
      "OPERATOR_AUTH_REQUIRED",
      "valid operator API key required",
    );

  async function submitQuote(quoteId) {
    const privateQuote = quotes.getPrivateQuote(quoteId);
    if (!privateQuote) throw apiError("NOT_FOUND", 404, "quote not found");
    if (privateQuote.row.expires_at <= now())
      throw apiError("QUOTE_EXPIRED", 409, "quote expired");
    if (!executionAdapter || typeof executionAdapter.submit !== "function") {
      throw apiError(
        "EXECUTION_UNAVAILABLE",
        503,
        "execution adapter is not configured",
      );
    }

    const submissionRef = `submit_${randomUUID()}`;
    const committed = await quotes.markSubmitted(quoteId, submissionRef);
    let outcome;
    try {
      outcome = await executionAdapter.submit(privateQuote, { submissionRef });
    } catch (error) {
      console.error(
        "FX execution submission outcome is ambiguous",
        error?.code ?? error?.name ?? "execution_adapter_error",
      );
      return {
        status: 202,
        body: {
          ...committed,
          execution: {
            status: "UNKNOWN",
            submissionRef,
            reason: "execution outcome unknown; reconcile using submissionRef",
          },
        },
      };
    }

    const status = outcome?.status ?? "ACCEPTED";
    if (status === "REJECTED") {
      await quotes.fail(quoteId, {
        eventId: outcome.eventId ?? `reject_${submissionRef}`,
        reason: outcome.reason ?? "EXECUTION_ADAPTER_REJECTED",
      });
      throw apiError(
        "EXECUTION_REJECTED",
        409,
        "execution adapter rejected submission",
      );
    }
    if (status === "UNKNOWN" || status !== "ACCEPTED") {
      return {
        status: 202,
        body: {
          ...committed,
          execution: {
            status: "UNKNOWN",
            submissionRef,
            reason: "execution outcome requires reconciliation",
          },
        },
      };
    }
    return {
      status: 202,
      body: {
        ...committed,
        execution: {
          status: "ACCEPTED",
          submissionRef,
          externalRef: outcome.externalRef ?? null,
        },
      },
    };
  }

  async function handle(req, res) {
    try {
      const url = new URL(req.url, "http://fx-node.local");
      const method = req.method ?? "GET";
      const path = url.pathname;
      const corsAllowed = applyCors(req, res);

      if (method === "OPTIONS") {
        if (req.headers.origin && !corsAllowed) {
          return send(res, 403, {
            error: {
              code: "ORIGIN_NOT_ALLOWED",
              message: "browser origin is not allowed",
            },
          });
        }
        res.writeHead(204);
        return res.end();
      }

      if (method === "GET" && path === "/health") {
        return send(res, 200, {
          status: "ok",
          service: "blueballs-fx-node",
          source_commit: sourceCommit,
          ...(inspector ? { runtime: inspector.status().mode } : {}),
        });
      }

      if (method === "GET" && path === "/openapi.yaml") {
        return sendText(
          res,
          200,
          OPENAPI_YAML,
          "application/yaml; charset=utf-8",
        );
      }

      if (method === "GET" && path === "/v2/fx/depth") {
        if (!publicDepth) authenticate(req);
        const inputAsset = url.searchParams.get("inputAsset");
        const outputAsset = url.searchParams.get("outputAsset");
        if (!inputAsset || !outputAsset)
          throw apiError(
            "VALIDATION_ERROR",
            400,
            "inputAsset and outputAsset required",
          );
        return send(res, 200, {
          object: "depth",
          inputAsset,
          outputAsset,
          levels: market.aggregateDepth({
            inputToken: inputAsset,
            outputToken: outputAsset,
          }),
        });
      }

      // Anonymous access is an exact method/path contract, not a path-prefix
      // bypass. Reads and stateless previews are public. Client mutations use the
      // integration key; authoritative finality/evidence routes use the operator key.
      const publicReferenceOperations = new Set([
        "GET /v2/fx/reference/status",
        "GET /v2/fx/reference/policy",
        "GET /v2/fx/reference/liquidity",
        "GET /v2/fx/reference/settlement-route",
        "GET /v2/fx/reference/market",
        "GET /v2/fx/reference/scenario",
        "POST /v2/fx/reference/trades/preview",
        "GET /v2/fx/reference/monetary/health",
        "GET /v2/fx/reference/monetary/instruments",
        "POST /v2/fx/reference/monetary/remittance/preview",
      ]);
      if (isOperatorOperation(method, path)) authenticateOperator(req);
      else if (!publicReferenceOperations.has(`${method} ${path}`))
        authenticate(req);

      if (inspector && method === "GET" && path === "/v2/fx/reference/status") {
        return send(res, 200, inspector.status());
      }
      if (inspector && method === "GET" && path === "/v2/fx/reference/policy") {
        return send(res, 200, inspector.policy());
      }
      if (
        inspector &&
        method === "GET" &&
        path === "/v2/fx/reference/liquidity"
      ) {
        const inputAsset = url.searchParams.get("inputAsset");
        const outputAsset = url.searchParams.get("outputAsset");
        const exactOutput = url.searchParams.get("exactOutput") ?? undefined;
        if (!inputAsset || !outputAsset) {
          throw apiError(
            "VALIDATION_ERROR",
            400,
            "inputAsset and outputAsset required",
          );
        }
        return send(res, 200, {
          object: "list",
          data: inspector.liquidity({ inputAsset, outputAsset, exactOutput }),
        });
      }
      if (
        inspector &&
        method === "GET" &&
        path === "/v2/fx/reference/settlement-route"
      ) {
        return send(res, 200, inspector.settlementRoute());
      }
      if (
        inspector &&
        typeof inspector.marketState === "function" &&
        method === "GET" &&
        path === "/v2/fx/reference/market"
      ) {
        return send(res, 200, inspector.marketState());
      }

      if (
        scenario &&
        method === "GET" &&
        path === "/v2/fx/reference/scenario"
      ) {
        return send(res, 200, {
          current: scenario.current(),
          available: scenario.list(),
        });
      }
      if (
        scenario &&
        method === "POST" &&
        path === "/v2/fx/reference/scenario"
      ) {
        const body = await readJson(req);
        return send(res, 200, scenario.apply(body.id));
      }

      if (
        monetary &&
        method === "GET" &&
        path === "/v2/fx/reference/monetary/health"
      ) {
        return send(res, 200, monetary.health());
      }
      if (
        monetary &&
        method === "GET" &&
        path === "/v2/fx/reference/monetary/instruments"
      ) {
        return send(res, 200, { object: "list", data: monetary.instruments() });
      }
      if (
        monetary &&
        method === "POST" &&
        path === "/v2/fx/reference/monetary/remittance/preview"
      ) {
        return send(res, 200, monetary.previewRemittance(await readJson(req)));
      }
      if (
        monetary &&
        method === "POST" &&
        path === "/v2/fx/reference/monetary/reserves"
      ) {
        return send(
          res,
          201,
          monetary.createReserveDeposit(await readJson(req)),
        );
      }
      let monetaryParams = match(
        path,
        "/v2/fx/reference/monetary/reserves/:depositId",
      );
      if (monetary && method === "GET" && monetaryParams) {
        const deposit = monetary.getReserveDeposit(monetaryParams.depositId);
        if (!deposit)
          throw apiError("NOT_FOUND", 404, "reserve deposit not found");
        return send(res, 200, deposit);
      }
      monetaryParams = match(
        path,
        "/v2/fx/reference/monetary/reserves/:depositId/settle",
      );
      if (monetary && method === "POST" && monetaryParams) {
        return send(
          res,
          200,
          monetary.settleReserveDeposit(monetaryParams.depositId),
        );
      }
      if (
        monetary &&
        method === "POST" &&
        path === "/v2/fx/reference/monetary/risk-capital"
      ) {
        return send(res, 200, monetary.setRiskCapital(await readJson(req)));
      }
      monetaryParams = match(
        path,
        "/v2/fx/reference/monetary/instruments/:instrumentCode/mint",
      );
      if (monetary && method === "POST" && monetaryParams) {
        return send(
          res,
          201,
          monetary.mint(monetaryParams.instrumentCode, await readJson(req)),
        );
      }
      monetaryParams = match(
        path,
        "/v2/fx/reference/monetary/instruments/:instrumentCode/redeem",
      );
      if (monetary && method === "POST" && monetaryParams) {
        return send(
          res,
          200,
          monetary.redeem(monetaryParams.instrumentCode, await readJson(req)),
        );
      }
      if (
        monetary &&
        method === "POST" &&
        path === "/v2/fx/reference/monetary/receipts"
      ) {
        return send(res, 201, monetary.createReceipt(await readJson(req)));
      }
      monetaryParams = match(
        path,
        "/v2/fx/reference/monetary/receipts/:receiptId",
      );
      if (monetary && method === "GET" && monetaryParams) {
        const receipt = monetary.getReceipt(monetaryParams.receiptId);
        if (!receipt) throw apiError("NOT_FOUND", 404, "receipt not found");
        return send(res, 200, receipt);
      }
      monetaryParams = match(
        path,
        "/v2/fx/reference/monetary/receipts/:receiptId/consume",
      );
      if (monetary && method === "POST" && monetaryParams) {
        return send(
          res,
          200,
          monetary.consumeReceipt(monetaryParams.receiptId),
        );
      }
      if (
        monetary &&
        method === "GET" &&
        path === "/v2/fx/reference/monetary/events"
      ) {
        const rawLimit = url.searchParams.get("limit");
        const limit = rawLimit === null ? 50 : Number(rawLimit);
        return send(res, 200, {
          object: "list",
          data: monetary.events({ limit }),
        });
      }

      if (
        trades &&
        method === "POST" &&
        path === "/v2/fx/reference/trades/preview"
      ) {
        return send(res, 200, trades.previewExactInput(await readJson(req)));
      }
      if (trades && method === "POST" && path === "/v2/fx/reference/trades") {
        return send(
          res,
          201,
          await trades.reserveExactInput(await readJson(req)),
        );
      }
      let params = match(path, "/v2/fx/reference/trades/:tradeId");
      if (trades && method === "GET" && params) {
        const trade = trades.getTrade(params.tradeId);
        if (!trade) throw apiError("NOT_FOUND", 404, "trade not found");
        return send(res, 200, trade);
      }
      if (trades && method === "DELETE" && params) {
        return send(res, 200, await trades.releaseTrade(params.tradeId));
      }
      params = match(path, "/v2/fx/reference/trades/:tradeId/execute");
      if (trades && method === "POST" && params) {
        const trade = trades.getTrade(params.tradeId);
        if (!trade) throw apiError("NOT_FOUND", 404, "trade not found");
        const result = await submitQuote(trade.quoteId);
        return send(res, result.status, {
          trade: trades.getTrade(params.tradeId),
          execution: result.body.execution,
        });
      }

      if (method === "POST" && path === "/v2/fx/orders") {
        return send(res, 201, await market.admitOrder(await readJson(req)));
      }
      if (method === "GET" && path === "/v2/fx/orders") {
        const maker = url.searchParams.get("maker");
        if (!maker) throw apiError("VALIDATION_ERROR", 400, "maker required");
        return send(res, 200, {
          object: "list",
          data: market.listOrdersForMaker(maker),
        });
      }
      params = match(path, "/v2/fx/orders/:orderHash/cancel");
      if (method === "POST" && params) {
        const body = await readJson(req);
        return send(
          res,
          200,
          market.cancelOrderOffchain(params.orderHash, {
            onChainInvalidated: body.onChainInvalidated === true,
          }),
        );
      }

      if (method === "POST" && path === "/v2/fx/quotes") {
        const body = await readJson(req);
        if (!body.inputAsset || !body.outputAsset || body.exactOutput == null) {
          throw apiError(
            "VALIDATION_ERROR",
            400,
            "inputAsset, outputAsset and exactOutput required",
          );
        }
        return send(
          res,
          201,
          await quotes.reserveExactOutput({
            inputAsset: body.inputAsset,
            outputAsset: body.outputAsset,
            exactOutput: String(body.exactOutput),
            expiresInMs: body.expiresInMs ?? 15_000,
            participantId: body.participantId,
            accountRef: body.accountRef,
          }),
        );
      }
      params = match(path, "/v2/fx/quotes/:quoteId");
      if (method === "GET" && params) {
        const quote = quotes.getQuote(params.quoteId);
        if (!quote) throw apiError("NOT_FOUND", 404, "quote not found");
        return send(res, 200, quote);
      }
      params = match(path, "/v2/fx/quotes/:quoteId/execute");
      if (method === "POST" && params) {
        const result = await submitQuote(params.quoteId);
        return send(res, result.status, result.body);
      }

      params = match(path, "/v2/fx/routes/:routeId");
      if (method === "GET" && params) {
        const route =
          typeof quotes.getRoute === "function"
            ? quotes.getRoute(params.routeId)
            : market.getRoute(params.routeId);
        if (!route) throw apiError("NOT_FOUND", 404, "route not found");
        return send(res, 200, route);
      }

      if (method === "POST" && path === "/v2/fx/fiat/intents") {
        return send(res, 201, fiat.createIntent(await readJson(req)));
      }
      params = match(path, "/v2/fx/fiat/intents/:intentId");
      if (method === "GET" && params) {
        const intent = fiat.getIntent(params.intentId);
        if (!intent) throw apiError("NOT_FOUND", 404, "fiat intent not found");
        return send(res, 200, intent);
      }
      params = match(path, "/v2/fx/fiat/intents/:intentId/reserve");
      if (method === "POST" && params)
        return send(res, 200, fiat.reserveIntent(params.intentId));
      params = match(path, "/v2/fx/fiat/intents/:intentId/submit");
      if (method === "POST" && params) {
        const body = await readJson(req);
        return send(
          res,
          202,
          fiat.submitIntent(params.intentId, body.submissionRef),
        );
      }
      if (method === "POST" && path === "/v2/fx/fiat/attestations") {
        return send(res, 200, fiat.acceptAttestation(await readJson(req)));
      }
      params = match(path, "/v2/fx/fiat/intents/:intentId/settle");
      if (method === "POST" && params) {
        const body = await readJson(req);
        return send(
          res,
          200,
          fiat.settleVerifiedIntent(params.intentId, body.eventId),
        );
      }

      params = match(path, "/v2/fx/ops/quotes/:quoteId/confirmed");
      if (method === "POST" && params) {
        const body = await readJson(req);
        return send(
          res,
          200,
          await quotes.confirm(params.quoteId, {
            eventId: body.eventId,
            fills: body.fills,
          }),
        );
      }
      params = match(path, "/v2/fx/ops/quotes/:quoteId/failed");
      if (method === "POST" && params) {
        const body = await readJson(req);
        return send(
          res,
          200,
          await quotes.fail(params.quoteId, {
            eventId: body.eventId ?? null,
            reason: body.reason,
          }),
        );
      }

      throw apiError("NOT_FOUND", 404, "endpoint not found");
    } catch (error) {
      const response = errorResponse(error);
      if (response.status >= 500) {
        console.error(
          "FX node request failed",
          error?.code ?? error?.name ?? "internal_error",
        );
      }
      send(res, response.status, response.body);
    }
  }

  const server = http.createServer((req, res) => {
    void handle(req, res);
  });
  return {
    server,
    listen({ port = 0, host = "127.0.0.1" } = {}) {
      return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.off("error", reject);
          resolve(server.address());
        });
      });
    },
    close() {
      return new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
